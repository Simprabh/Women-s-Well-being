"""ETL adapter for validating and optionally publishing SafeStride learning content.

Safety & Governance Rules:
  * Defaults to DRY-RUN mode only; never writes to live Cloud Firestore implicitly.
  * Controlled writes require BOTH explicit --apply flag AND environment variable
    SAFESTRIDE_ALLOW_CONTROLLED_FIRESTORE_LOAD=true.
  * Blocks read-only API service account credentials from writing to Firestore.
  * Enforces cross-collection integrity (every lesson references an existing module),
    duplicate ID detection, deterministic document IDs, HTTPS institutional URLs,
    and honest verification metadata.
"""

from __future__ import annotations

import argparse
import json
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple
from urllib.parse import urlparse

DEFAULT_MODULES_PATH = Path(__file__).resolve().parent.parent / "resources" / "learning_modules.json"
DEFAULT_LESSONS_PATH = Path(__file__).resolve().parent.parent / "resources" / "learning_lessons.json"

ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9_-]{1,79}$")
ALLOWED_VERIFICATION_STATUSES = {"verified", "needs_review"}
CONTROLLED_LOAD_ENV_VAR = "SAFESTRIDE_ALLOW_CONTROLLED_FIRESTORE_LOAD"


@dataclass
class LearningValidationReport:
    valid: bool
    module_count: int
    lesson_count: int
    published_module_count: int
    published_lesson_count: int
    needs_review_count: int
    errors: List[str]
    warnings: List[str]
    modules_by_id: Dict[str, Dict[str, Any]]
    lessons_by_id: Dict[str, Dict[str, Any]]

    def to_summary_dict(self) -> Dict[str, Any]:
        return {
            "valid": self.valid,
            "module_count": self.module_count,
            "lesson_count": self.lesson_count,
            "published_module_count": self.published_module_count,
            "published_lesson_count": self.published_lesson_count,
            "needs_review_count": self.needs_review_count,
            "errors": self.errors,
            "warnings": self.warnings,
        }


def _is_valid_https_url(url: Any) -> bool:
    if not isinstance(url, str) or not url.strip():
        return False
    parsed = urlparse(url.strip())
    return parsed.scheme == "https" and bool(parsed.netloc) and "." in parsed.netloc


def _validate_non_empty_str(record: Dict[str, Any], field: str, label: str, errors: List[str]) -> None:
    val = record.get(field)
    if not isinstance(val, str) or not val.strip():
        errors.append(f"{label}: missing or empty string field '{field}'")


def load_json_array(path: Path) -> List[Dict[str, Any]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, list):
        raise ValueError(f"{path}: expected a JSON array at root")
    return raw


def validate_learning_catalog(
    modules: List[Dict[str, Any]],
    lessons: List[Dict[str, Any]],
) -> LearningValidationReport:
    errors: List[str] = []
    warnings: List[str] = []
    modules_by_id: Dict[str, Dict[str, Any]] = {}
    lessons_by_id: Dict[str, Dict[str, Any]] = {}
    lessons_per_module: Dict[str, int] = {}

    published_modules = 0
    published_lessons = 0
    needs_review_count = 0

    for idx, mod in enumerate(modules):
        label = f"module[{idx}]"
        if not isinstance(mod, dict):
            errors.append(f"{label}: record must be an object")
            continue

        mod_id = mod.get("id")
        if not isinstance(mod_id, str) or not ID_PATTERN.match(mod_id):
            errors.append(f"{label}: invalid module id '{mod_id}'")
            continue
        label = f"module[{mod_id}]"

        if mod_id in modules_by_id:
            errors.append(f"{label}: duplicate module id '{mod_id}'")
            continue

        for field in ("slug", "title", "summary", "category", "language", "disclaimer", "last_updated_at"):
            _validate_non_empty_str(mod, field, label, errors)

        if not isinstance(mod.get("order_index"), int) or mod["order_index"] < 1:
            errors.append(f"{label}: order_index must be a positive integer")
        if not isinstance(mod.get("estimated_minutes"), int) or mod["estimated_minutes"] < 1:
            errors.append(f"{label}: estimated_minutes must be a positive integer")
        if mod.get("is_synthetic") is not False:
            errors.append(f"{label}: is_synthetic must be false")

        ver_status = mod.get("verification_status")
        if ver_status not in ALLOWED_VERIFICATION_STATUSES:
            errors.append(f"{label}: invalid verification_status '{ver_status}'")
        if ver_status == "needs_review":
            needs_review_count += 1
            if mod.get("is_published") is True:
                errors.append(f"{label}: cannot publish module while verification_status is 'needs_review'")
            if mod.get("human_verified") is True:
                errors.append(f"{label}: human_verified cannot be true while verification_status is 'needs_review'")

        if mod.get("is_published") is True:
            published_modules += 1

        modules_by_id[mod_id] = mod
        lessons_per_module[mod_id] = 0

    for idx, lesson in enumerate(lessons):
        label = f"lesson[{idx}]"
        if not isinstance(lesson, dict):
            errors.append(f"{label}: record must be an object")
            continue

        lesson_id = lesson.get("id")
        if not isinstance(lesson_id, str) or not ID_PATTERN.match(lesson_id):
            errors.append(f"{label}: invalid lesson id '{lesson_id}'")
            continue
        label = f"lesson[{lesson_id}]"

        if lesson_id in lessons_by_id:
            errors.append(f"{label}: duplicate lesson id '{lesson_id}'")
            continue

        mod_id = lesson.get("module_id")
        if not isinstance(mod_id, str) or mod_id not in modules_by_id:
            errors.append(f"{label}: references unknown module_id '{mod_id}'")
        else:
            lessons_per_module[mod_id] = lessons_per_module.get(mod_id, 0) + 1

        for field in ("slug", "title", "summary", "disclaimer", "last_updated_at"):
            _validate_non_empty_str(lesson, field, label, errors)

        if not isinstance(lesson.get("order_index"), int) or lesson["order_index"] < 1:
            errors.append(f"{label}: order_index must be a positive integer")
        if not isinstance(lesson.get("estimated_reading_minutes"), int) or lesson["estimated_reading_minutes"] < 1:
            errors.append(f"{label}: estimated_reading_minutes must be a positive integer")
        if lesson.get("is_synthetic") is not False:
            errors.append(f"{label}: is_synthetic must be false")

        for list_field in ("learning_objectives", "practical_guidance", "key_takeaways"):
            items = lesson.get(list_field)
            if not isinstance(items, list) or len(items) == 0 or not all(isinstance(x, str) and x.strip() for x in items):
                errors.append(f"{label}: '{list_field}' must be a non-empty list of strings")

        sections = lesson.get("content_sections")
        if not isinstance(sections, list) or len(sections) == 0:
            errors.append(f"{label}: 'content_sections' must be a non-empty list")
        else:
            for s_idx, sec in enumerate(sections):
                if not isinstance(sec, dict) or not str(sec.get("heading", "")).strip() or not str(sec.get("body", "")).strip():
                    errors.append(f"{label}: content_sections[{s_idx}] must have non-empty heading and body")

        refs = lesson.get("references")
        if not isinstance(refs, list) or len(refs) == 0:
            errors.append(f"{label}: 'references' must be a non-empty list")
        else:
            for r_idx, ref in enumerate(refs):
                if not isinstance(ref, dict):
                    errors.append(f"{label}: references[{r_idx}] must be an object")
                    continue
                if not str(ref.get("organization", "")).strip() or not str(ref.get("title", "")).strip():
                    errors.append(f"{label}: references[{r_idx}] missing organization or title")
                if not _is_valid_https_url(ref.get("url")):
                    errors.append(f"{label}: references[{r_idx}] has invalid HTTPS url '{ref.get('url')}'")

        ver_status = lesson.get("verification_status")
        if ver_status not in ALLOWED_VERIFICATION_STATUSES:
            errors.append(f"{label}: invalid verification_status '{ver_status}'")
        if ver_status == "needs_review":
            needs_review_count += 1
            if lesson.get("is_published") is True:
                errors.append(f"{label}: cannot publish lesson while verification_status is 'needs_review'")
            if lesson.get("human_verified") is True:
                errors.append(f"{label}: human_verified cannot be true while verification_status is 'needs_review'")

        if lesson.get("is_published") is True:
            published_lessons += 1

        lessons_by_id[lesson_id] = lesson

    for mod_id, count in lessons_per_module.items():
        if count == 0:
            warnings.append(f"module[{mod_id}]: contains 0 lessons")
        declared = modules_by_id[mod_id].get("lesson_count")
        if isinstance(declared, int) and declared != count:
            errors.append(f"module[{mod_id}]: declared lesson_count={declared} does not match actual={count}")

    return LearningValidationReport(
        valid=len(errors) == 0,
        module_count=len(modules_by_id),
        lesson_count=len(lessons_by_id),
        published_module_count=published_modules,
        published_lesson_count=published_lessons,
        needs_review_count=needs_review_count,
        errors=errors,
        warnings=warnings,
        modules_by_id=modules_by_id,
        lessons_by_id=lessons_by_id,
    )


def build_firestore_write_plan(report: LearningValidationReport) -> List[Tuple[str, str, Dict[str, Any]]]:
    """Build deterministic (collection, document_id, payload) tuples for idempotent writes."""
    if not report.valid:
        raise ValueError(f"Cannot build write plan for invalid catalog: {report.errors}")
    plan: List[Tuple[str, str, Dict[str, Any]]] = []
    for mod_id in sorted(report.modules_by_id.keys()):
        plan.append(("learning_modules", mod_id, report.modules_by_id[mod_id]))
    for lesson_id in sorted(report.lessons_by_id.keys()):
        plan.append(("learning_lessons", lesson_id, report.lessons_by_id[lesson_id]))
    return plan


def execute_controlled_firestore_load(
    report: LearningValidationReport,
    *,
    apply_writes: bool = False,
    env: Optional[Dict[str, str]] = None,
    writer_fn: Optional[Callable[[str, str, Dict[str, Any]], None]] = None,
) -> Dict[str, Any]:
    """Dry-run by default. Live writes require explicit flag + opt-in env var."""
    plan = build_firestore_write_plan(report)
    env_map = env if env is not None else dict(os.environ)

    if not apply_writes:
        return {
            "mode": "dry_run",
            "written_count": 0,
            "planned_count": len(plan),
            "planned_collections": {
                "learning_modules": report.module_count,
                "learning_lessons": report.lesson_count,
            },
            "message": "Dry-run complete. No documents written to Cloud Firestore.",
        }

    if env_map.get(CONTROLLED_LOAD_ENV_VAR, "").strip().lower() != "true":
        raise PermissionError(
            f"Controlled Firestore write blocked: set {CONTROLLED_LOAD_ENV_VAR}=true explicitly."
        )

    sa_email = env_map.get("FIREBASE_CLIENT_EMAIL", "").lower()
    if "readonly" in sa_email or "reader" in sa_email or "api-reader" in sa_email:
        raise PermissionError(
            "Controlled Firestore write blocked: read-only API service accounts may not publish content."
        )

    if writer_fn is None:
        raise RuntimeError(
            "No Firestore writer supplied. Provide an admin Firestore client callback or run in dry-run mode."
        )

    written = 0
    for collection, doc_id, payload in plan:
        writer_fn(collection, doc_id, payload)
        written += 1

    return {
        "mode": "controlled_apply",
        "written_count": written,
        "planned_count": len(plan),
        "message": f"Idempotently wrote {written} learning documents via explicit controlled loader.",
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Validate and plan SafeStride learning content ETL load.")
    parser.add_argument("--modules", type=Path, default=DEFAULT_MODULES_PATH)
    parser.add_argument("--lessons", type=Path, default=DEFAULT_LESSONS_PATH)
    parser.add_argument("--apply", action="store_true", help="Request controlled write (requires env opt-in).")
    args = parser.parse_args(argv)

    modules = load_json_array(args.modules)
    lessons = load_json_array(args.lessons)
    report = validate_learning_catalog(modules, lessons)
    result: Dict[str, Any] = {"validation": report.to_summary_dict()}

    if report.valid:
        result["load"] = execute_controlled_firestore_load(report, apply_writes=args.apply)
        print(json.dumps(result, indent=2))
        return 0

    print(json.dumps(result, indent=2))
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
