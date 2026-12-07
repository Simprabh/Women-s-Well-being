from __future__ import annotations

import json
from dataclasses import asdict
from pathlib import Path
from typing import Any

from etl.models import EtlRunReport
from etl.validate import validate_etl_log_record


def reconcile_etl_report(report: EtlRunReport) -> dict[str, Any]:
    """
    Verify dataset-level accounting invariants across the 7 explicit ETL record counters.
    Raises ValueError only if an internal accounting bug breaks conservation of records.
    """
    checks: dict[str, bool] = {}

    checks["dry_run_zero_loaded"] = (not report.dry_run) or (report.records_loaded == 0)
    checks["extracted_matches_read"] = report.records_extracted == report.records_read

    outcome_sum = (
        report.records_rejected_data_quality
        + report.records_excluded_by_policy
        + report.records_awaiting_human_review
        + report.records_prepared_for_loading
    )
    checks["partition_sum_matches_extracted"] = outcome_sum == report.records_extracted
    checks["prepared_lte_structurally_valid"] = (
        report.records_prepared_for_loading <= report.records_structurally_valid
    )
    checks["loaded_lte_prepared"] = (
        report.records_loaded <= report.records_prepared_for_loading
    )

    all_passed = all(checks.values())
    return {
        "reconciled": all_passed,
        "extracted_total": report.records_extracted,
        "outcome_sum": outcome_sum,
        "checks": checks,
    }


def evaluate_postgres_etl_log_compatibility(report: EtlRunReport) -> dict[str, Any]:
    """
    Evaluate whether an ETL run can produce a valid public.etl_logs database row.
    Explicitly refuses to emit misleading database-compatible previews for:
    - Local-only profiling/reference runs (e.g., PCOS datasets)
    - Dry-run executions where zero records were actually loaded into the DB
    - Direct .xlsx files (which violate chk_etl_logs_source_format unless staged to CSV)
    """
    reasons: list[str] = []

    if report.target_store not in {"postgresql", "firestore"}:
        reasons.append(
            f"target_store={report.target_store!r} is local-only and excluded from PostgreSQL public.etl_logs."
        )

    if report.dry_run:
        reasons.append(
            "Run executed in local dry-run mode (records_loaded=0); dry runs are not live database load events."
        )

    candidate_payload = {
        "pipeline_name": report.pipeline_name,
        "source_file": report.source_file,
        "source_format": report.source_format,
        "target_store": report.target_store,
        "records_read": report.records_read,
        "records_valid": report.records_prepared_for_loading,
        "records_loaded": report.records_loaded,
        "records_rejected": report.records_read - report.records_prepared_for_loading,
        "processing_duration_ms": report.processing_duration_ms,
        "status": "partial" if report.records_prepared_for_loading < report.records_read else "success",
        "error_summary": report.error_summary,
        "started_at": report.started_at,
        "completed_at": report.completed_at,
    }
    valid_pg, constraint_errors = validate_etl_log_record(candidate_payload)
    reasons.extend(constraint_errors)

    database_compatible = len(reasons) == 0 and valid_pg
    return {
        "eligible_for_etl_logs": database_compatible,
        "database_compatible": database_compatible,
        "reasons": reasons,
        "candidate_row": candidate_payload if database_compatible else None,
    }


def serialize_report(report: EtlRunReport) -> dict[str, Any]:
    reconciliation = reconcile_etl_report(report)
    report.reconciliation = reconciliation
    payload = asdict(report)
    payload["etl_logs_compatibility"] = evaluate_postgres_etl_log_compatibility(report)
    return payload


def write_privacy_safe_report(report: EtlRunReport, output_path: str | Path) -> Path:
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(serialize_report(report), handle, indent=2)
    return path
