from __future__ import annotations

import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from etl.extract import extract_json_records
from etl.models import EtlRunReport, FIRESTORE_COLLECTIONS, RejectedRecordSummary
from etl.transform import generate_deterministic_firestore_doc_id, normalize_whitespace
from etl.validate import (
    validate_firestore_candidate_structure,
    validate_firestore_resource_document,
)

POLICY_REJECTION_REASONS = frozenset({
    "excluded_test_document_id",
    "synthetic_record_excluded",
})

REVIEW_REJECTION_REASONS = frozenset({
    "not_published",
    "not_verified",
    "missing_human_verification_attestation",
})


def _derive_resource_identity(collection: str, raw_doc: dict[str, Any]) -> str:
    if collection == "helplines":
        return "|".join([
            normalize_whitespace(raw_doc.get("title")) or "",
            normalize_whitespace(raw_doc.get("country_or_region")) or "",
            normalize_whitespace(raw_doc.get("phone_number")) or "",
        ])
    if collection == "gbv_support_resources":
        return "|".join([
            normalize_whitespace(raw_doc.get("title")) or "",
            normalize_whitespace(raw_doc.get("region")) or "",
        ])
    return normalize_whitespace(raw_doc.get("title")) or ""


def run_firestore_resources_dry_run(
    json_path: str | Path,
    collection: str,
) -> tuple[EtlRunReport, dict[str, dict[str, Any]]]:
    """
    JSON-based validation and dry-run preparation pipeline for SafeStride's
    five Firestore collections.
    - Runs Stage 1 technical schema/URL/phone/disclaimer checks on every candidate item.
    - Enforces Stage 2/3 human verification + publication gate before populating prepared_docs.
    - Generates collision-resistant deterministic document IDs even for Stage-1-valid candidates
      awaiting human review so reviewers can inspect exact target document paths.
    - Preserves demo_awareness_001 and never writes to Firestore in dry-run mode.
    """
    if collection not in FIRESTORE_COLLECTIONS:
        raise ValueError(
            f"Unsupported Firestore collection {collection!r}. Must be one of: {sorted(FIRESTORE_COLLECTIONS)}"
        )

    started_dt = datetime.now(timezone.utc)
    t0 = time.perf_counter()

    path = Path(json_path)
    payload, engine = extract_json_records(path)

    if isinstance(payload, dict) and isinstance(payload.get("items"), list):
        raw_items = payload["items"]
    elif isinstance(payload, list):
        raw_items = payload
    else:
        raise ValueError("Firestore resource JSON must be an array or an object containing an 'items' array.")

    failure_categories: dict[str, int] = {}
    rejected_samples: list[RejectedRecordSummary] = []
    prepared_docs: dict[str, dict[str, Any]] = {}
    stage1_candidate_ids: list[dict[str, str]] = []
    seen_stage1_ids: set[str] = set()
    duplicate_doc_ids = 0
    stage1_structurally_valid = 0
    records_rejected_dq = 0
    records_excluded_policy = 0
    records_awaiting_review = 0

    for idx, raw_item in enumerate(raw_items):
        explicit_id = raw_item.get("id") if isinstance(raw_item, dict) else None
        doc_id_hint = explicit_id.strip() if isinstance(explicit_id, str) and explicit_id.strip() else None

        stage1_ok, stage1_reason = validate_firestore_candidate_structure(
            collection=collection,
            doc_id=doc_id_hint,
            raw_doc=raw_item,
            now_utc=started_dt,
        )
        if not stage1_ok:
            err_key = stage1_reason or "validation_failed"
            if err_key in POLICY_REJECTION_REASONS:
                records_excluded_policy += 1
            else:
                records_rejected_dq += 1
            failure_categories[err_key] = failure_categories.get(err_key, 0) + 1
            if len(rejected_samples) < 25:
                rejected_samples.append(
                    RejectedRecordSummary(
                        reason=err_key,
                        row_reference=f"item_{idx}",
                        details=f"Collection={collection}",
                    )
                )
            continue

        assert isinstance(raw_item, dict)
        doc_id = (
            doc_id_hint
            if doc_id_hint is not None
            else generate_deterministic_firestore_doc_id(
                source_name=str(raw_item["source_name"]),
                category=str(raw_item["category"]),
                language=str(raw_item["language"]),
                source_url=str(raw_item["source_url"]),
                resource_identity=_derive_resource_identity(collection, raw_item),
            )
        )

        if doc_id in seen_stage1_ids:
            duplicate_doc_ids += 1
            records_rejected_dq += 1
            failure_categories["duplicate_deterministic_doc_id"] = (
                failure_categories.get("duplicate_deterministic_doc_id", 0) + 1
            )
            continue
        seen_stage1_ids.add(doc_id)

        stage1_structurally_valid += 1
        stage1_candidate_ids.append({
            "collection": collection,
            "deterministic_doc_id": doc_id,
            "title": str(raw_item["title"]),
            "source_url": str(raw_item["source_url"]),
        })

        full_ok, full_reason = validate_firestore_resource_document(
            collection=collection,
            doc_id=doc_id,
            raw_doc=raw_item,
            now_utc=started_dt,
        )
        if not full_ok:
            err_key = full_reason or "validation_failed"
            if err_key in REVIEW_REJECTION_REASONS:
                records_awaiting_review += 1
            elif err_key in POLICY_REJECTION_REASONS:
                records_excluded_policy += 1
            else:
                records_rejected_dq += 1

            failure_categories[err_key] = failure_categories.get(err_key, 0) + 1
            if len(rejected_samples) < 25:
                rejected_samples.append(
                    RejectedRecordSummary(
                        reason=err_key,
                        row_reference=f"item_{idx}",
                        details=f"Collection={collection}, candidate_doc_id={doc_id}",
                    )
                )
            continue

        clean_doc = {k: v for k, v in raw_item.items() if k not in {"id", "human_verified"}}
        prepared_docs[doc_id] = clean_doc

    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
    completed_dt = datetime.now(timezone.utc)

    outstanding_reviews = [
        "Confirm human source authenticity verification and licensing before setting verification_status='verified', is_published=true, human_verified=true, and last_verified_at.",
        "Ensure awareness_articles/demo_awareness_001 remains unmodified and unpublished.",
        "Keep Firestore production security rules unchanged and do not grant write permissions to the API reader service account.",
    ]
    if records_awaiting_review > 0:
        outstanding_reviews.append(
            f"{records_awaiting_review} Stage-1-valid candidate document(s) passed technical validation and are awaiting human publication approval."
        )

    records_extracted = len(raw_items)
    total_rejected = records_rejected_dq + records_excluded_policy + records_awaiting_review
    local_status = "success" if total_rejected == 0 else "partial"

    report = EtlRunReport(
        dataset_name=f"firestore_{collection}",
        pipeline_name="firestore_resource_json_dry_run",
        source_file=path.name,
        source_format="json",
        target_store="firestore",
        dry_run=True,
        engine=engine,
        records_read=records_extracted,
        records_extracted=records_extracted,
        records_structurally_valid=stage1_structurally_valid,
        records_valid=stage1_structurally_valid,
        records_rejected_data_quality=records_rejected_dq,
        records_rejected=total_rejected,
        records_awaiting_human_review=records_awaiting_review,
        records_excluded_by_policy=records_excluded_policy,
        records_prepared_for_loading=len(prepared_docs),
        records_loaded=0,
        local_processing_status=local_status,
        database_loading_status="not_executed_dry_run",
        missing_value_counts={},
        duplicate_counts={"duplicate_deterministic_doc_ids": duplicate_doc_ids},
        validation_failure_categories=failure_categories,
        processing_duration_ms=duration_ms,
        etl_status=local_status,
        verification_status=(
            "human_verified_ready_for_future_approved_load"
            if len(prepared_docs) > 0 and total_rejected == 0
            else "stage1_valid_awaiting_human_verification"
            if stage1_structurally_valid > 0 and len(prepared_docs) == 0
            else "partial_or_awaiting_human_verification"
        ),
        started_at=started_dt.isoformat(),
        completed_at=completed_dt.isoformat(),
        lineage={
            "target_collection": collection,
            "deterministic_id_strategy": "source_slug_category_lang_sha256_16",
            "demo_awareness_001_protected": True,
            "stage1_structurally_valid_count": stage1_structurally_valid,
            "stage1_candidate_ids": stage1_candidate_ids,
        },
        outstanding_human_reviews=outstanding_reviews,
        rejected_samples=rejected_samples,
        prepared_preview_counts={collection: len(prepared_docs)},
    )
    return report, prepared_docs
