"""Unit tests for SafeStride educational learning content ETL adapter."""

from __future__ import annotations

import copy
import unittest

from etl.adapters.learning_content import (
    CONTROLLED_LOAD_ENV_VAR,
    DEFAULT_LESSONS_PATH,
    DEFAULT_MODULES_PATH,
    build_firestore_write_plan,
    execute_controlled_firestore_load,
    load_json_array,
    validate_learning_catalog,
)


class TestLearningContentEtl(unittest.TestCase):
    def setUp(self) -> None:
        self.modules = load_json_array(DEFAULT_MODULES_PATH)
        self.lessons = load_json_array(DEFAULT_LESSONS_PATH)

    def test_seed_catalog_is_valid_with_4_modules_and_16_draft_lessons(self) -> None:
        report = validate_learning_catalog(self.modules, self.lessons)
        self.assertTrue(report.valid, msg=f"Unexpected errors: {report.errors}")
        self.assertEqual(report.module_count, 4)
        self.assertEqual(report.lesson_count, 16)
        self.assertEqual(report.published_module_count, 0)
        self.assertEqual(report.published_lesson_count, 0)
        self.assertEqual(report.needs_review_count, 20)

    def test_rejects_orphan_lesson_and_duplicate_id(self) -> None:
        bad_lessons = copy.deepcopy(self.lessons)
        bad_lessons.append(bad_lessons[0])  # duplicate ID
        bad_lessons[0]["module_id"] = "non-existent-module"
        report = validate_learning_catalog(self.modules, bad_lessons)
        self.assertFalse(report.valid)
        self.assertTrue(any("unknown module_id" in e for e in report.errors))
        self.assertTrue(any("duplicate lesson id" in e for e in report.errors))

    def test_rejects_publishing_unreviewed_content(self) -> None:
        bad_modules = copy.deepcopy(self.modules)
        bad_modules[0]["is_published"] = True
        report = validate_learning_catalog(bad_modules, self.lessons)
        self.assertFalse(report.valid)
        self.assertTrue(any("cannot publish module" in e for e in report.errors))

    def test_rejects_non_https_reference_url(self) -> None:
        bad_lessons = copy.deepcopy(self.lessons)
        bad_lessons[0]["references"][0]["url"] = "http://insecure.example.com"
        report = validate_learning_catalog(self.modules, bad_lessons)
        self.assertFalse(report.valid)
        self.assertTrue(any("invalid HTTPS url" in e for e in report.errors))

    def test_dry_run_is_idempotent_and_writes_zero_documents(self) -> None:
        report = validate_learning_catalog(self.modules, self.lessons)
        plan1 = build_firestore_write_plan(report)
        plan2 = build_firestore_write_plan(report)
        self.assertEqual([(c, d) for c, d, _ in plan1], [(c, d) for c, d, _ in plan2])
        result = execute_controlled_firestore_load(report, apply_writes=False)
        self.assertEqual(result["mode"], "dry_run")
        self.assertEqual(result["written_count"], 0)
        self.assertEqual(result["planned_count"], 20)

    def test_controlled_apply_requires_env_opt_in_and_blocks_readonly_accounts(self) -> None:
        report = validate_learning_catalog(self.modules, self.lessons)
        with self.assertRaises(PermissionError):
            execute_controlled_firestore_load(report, apply_writes=True, env={})

        with self.assertRaises(PermissionError):
            execute_controlled_firestore_load(
                report,
                apply_writes=True,
                env={
                    CONTROLLED_LOAD_ENV_VAR: "true",
                    "FIREBASE_CLIENT_EMAIL": "safestride-api-reader@example.iam.gserviceaccount.com",
                },
            )

        recorded = []
        res = execute_controlled_firestore_load(
            report,
            apply_writes=True,
            env={
                CONTROLLED_LOAD_ENV_VAR: "true",
                "FIREBASE_CLIENT_EMAIL": "safestride-etl-publisher@example.iam.gserviceaccount.com",
            },
            writer_fn=lambda col, doc_id, _payload: recorded.append((col, doc_id)),
        )
        self.assertEqual(res["mode"], "controlled_apply")
        self.assertEqual(res["written_count"], 20)
        self.assertEqual(len(recorded), 20)


if __name__ == "__main__":
    unittest.main()
