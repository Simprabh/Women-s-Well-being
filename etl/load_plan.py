from __future__ import annotations

import math
import re
from datetime import date
from typing import Any

from etl.models import ALLOWED_ETL_FORMATS_IN_POSTGRES
from etl.validate import (
    validate_gbv_indicator_record,
    validate_gbv_statistic_record,
    validate_verified_source_record,
)

MAX_NUMERIC_12_4 = 99_999_999.9999
DATE_YYYY_MM_DD_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _sql_text(value: str) -> str:
    if "\x00" in value:
        raise ValueError("NUL byte not permitted in SQL literal")
    escaped = value.replace("'", "''")
    return f"'{escaped}'"


def _sql_nullable_text(value: str | None) -> str:
    if value is None:
        return "NULL"
    return _sql_text(value)


def _sql_bool(value: bool) -> str:
    return "true" if value else "false"


def _sql_date(value: str) -> str:
    trimmed = value.strip()
    if not DATE_YYYY_MM_DD_RE.match(trimmed):
        raise ValueError(f"Expected ISO YYYY-MM-DD date for verified_sources.last_verified_at, got {value!r}")
    date.fromisoformat(trimmed)
    return f"DATE '{trimmed}'"


def validate_db_payload_integrity(
    db_payload: dict[str, Any],
    *,
    pipeline_name: str,
    source_file: str,
    source_format: str,
) -> tuple[bool, list[str]]:
    """
    Validate an entire controlled-load db_payload against database/schema.sql:
    - verified_sources, gbv_indicators, gbv_statistics exact columns, types, lengths, precision
    - human-verified non-synthetic source enforcement
    - foreign-key resolution consistency (indicator_code -> gbv_indicators, source_url -> verified_sources)
    - unique natural key enforcement on gbv_statistics
    - etl_logs format/pipeline/source constraints
    """
    errors: list[str] = []

    if source_format not in ALLOWED_ETL_FORMATS_IN_POSTGRES:
        errors.append(
            f"source_format={source_format!r} violates chk_etl_logs_source_format; stage .xlsx inputs to audited CSV first."
        )
    if not pipeline_name or len(pipeline_name.strip()) < 2 or len(pipeline_name.strip()) > 100:
        errors.append("invalid_etl_logs_pipeline_name")
    if not source_file or len(source_file.strip()) < 1 or len(source_file.strip()) > 255:
        errors.append("invalid_etl_logs_source_file")

    sources = db_payload.get("verified_sources")
    indicators = db_payload.get("gbv_indicators")
    statistics = db_payload.get("gbv_statistics")

    if not isinstance(sources, list) or len(sources) == 0:
        errors.append("missing_verified_sources")
        sources = []
    if not isinstance(indicators, list) or len(indicators) == 0:
        errors.append("missing_gbv_indicators")
        indicators = []
    if not isinstance(statistics, list) or len(statistics) == 0:
        errors.append("missing_gbv_statistics")
        statistics = []

    source_urls: set[str] = set()
    for src in sources:
        if not isinstance(src, dict):
            errors.append("invalid_verified_source_shape")
            continue
        ok_src, src_errs = validate_verified_source_record(src)
        if not ok_src:
            errors.extend(src_errs)
        if src.get("verification_status") != "verified":
            errors.append("unverified_source_blocked_from_controlled_load")
        if src.get("is_synthetic_placeholder") is not False:
            errors.append("synthetic_placeholder_source_blocked_from_controlled_load")
        last_ver = src.get("last_verified_at")
        if not isinstance(last_ver, str) or not DATE_YYYY_MM_DD_RE.match(last_ver.strip()):
            errors.append("verified_source_requires_iso_date")
        url = src.get("source_url")
        if isinstance(url, str):
            if url in source_urls:
                errors.append(f"duplicate_verified_source_url:{url}")
            source_urls.add(url)

    indicator_units: dict[str, str] = {}
    for ind in indicators:
        if not isinstance(ind, dict):
            errors.append("invalid_gbv_indicator_shape")
            continue
        ok_ind, ind_errs = validate_gbv_indicator_record(ind)
        if not ok_ind:
            errors.extend(ind_errs)
        code = ind.get("indicator_code")
        unit = ind.get("measurement_unit")
        if isinstance(code, str) and isinstance(unit, str):
            if code in indicator_units:
                errors.append(f"duplicate_indicator_code:{code}")
            indicator_units[code] = unit

    seen_natural_keys: set[tuple[Any, ...]] = set()
    for idx, stat in enumerate(statistics):
        if not isinstance(stat, dict):
            errors.append(f"invalid_gbv_statistic_shape_at_{idx}")
            continue
        ind_code = stat.get("indicator_code")
        src_url = stat.get("source_url")

        if ind_code not in indicator_units:
            errors.append(f"unresolved_fk_indicator_code:{ind_code}")
            continue
        if src_url not in source_urls:
            errors.append(f"unresolved_fk_source_url:{src_url}")
            continue

        unit = indicator_units[ind_code]
        ok_stat, stat_errs = validate_gbv_statistic_record(stat, unit)
        if not ok_stat:
            errors.extend(stat_errs)

        if stat.get("is_synthetic_data") is not False:
            errors.append("synthetic_statistics_excluded_from_verified_load")

        raw_val = stat.get("metric_value")
        if not isinstance(raw_val, (int, float)) or isinstance(raw_val, bool) or not math.isfinite(float(raw_val)):
            errors.append("invalid_numeric_12_4")
        elif float(raw_val) < 0 or float(raw_val) > MAX_NUMERIC_12_4:
            errors.append("metric_value_exceeds_numeric_12_4_precision")

        nat_key = (
            ind_code,
            stat.get("region_or_country"),
            stat.get("reporting_year"),
            stat.get("age_group"),
            stat.get("sex_scope"),
            src_url,
            stat.get("is_synthetic_data"),
        )
        if nat_key in seen_natural_keys:
            errors.append(f"duplicate_gbv_statistics_natural_key_at_{idx}")
        seen_natural_keys.add(nat_key)

    return len(errors) == 0, errors


def build_controlled_postgres_loading_plan(
    db_payload: dict[str, Any],
    *,
    pipeline_name: str,
    source_file: str,
    source_format: str,
    records_read: int,
    records_rejected: int = 0,
    max_preview_rows: int = 250,
) -> dict[str, Any]:
    """
    Generate a reviewable, transaction-wrapped PostgreSQL loading plan and SQL template
    for a small human-approved db_payload selection.
    - Refuses empty, unverified, synthetic, or .xlsx payloads.
    - Resolves source_id, indicator_id, and etl_log_id within a single BEGIN/COMMIT transaction.
    - Tracks actual inserted row counts into public.etl_logs using ROW_COUNT diagnostics.
    - Never opens DB connections or executes writes.
    """
    valid, errors = validate_db_payload_integrity(
        db_payload,
        pipeline_name=pipeline_name,
        source_file=source_file,
        source_format=source_format,
    )
    if not valid:
        raise ValueError(
            "Controlled loading plan rejected invalid or unverified db_payload: "
            + "; ".join(errors)
        )

    sources: list[dict[str, Any]] = db_payload["verified_sources"]
    indicators: list[dict[str, Any]] = db_payload["gbv_indicators"]
    statistics: list[dict[str, Any]] = db_payload["gbv_statistics"]

    if len(statistics) > max_preview_rows:
        raise ValueError(
            f"Controlled loading template is scoped for small approved selections (<= {max_preview_rows} rows); got {len(statistics)}."
        )
    if records_read < len(statistics) + records_rejected:
        raise ValueError("records_read cannot be less than prepared statistics + records_rejected.")

    sql_lines: list[str] = [
        "-- SafeStride Controlled PostgreSQL Loading Template (Dry-Run Generated; Requires Human Review)",
        "-- Target schema: database/schema.sql (verified_sources -> gbv_indicators -> etl_logs -> gbv_statistics)",
        "BEGIN;",
        "",
        "DO $$",
        "DECLARE",
        "  v_started_at TIMESTAMPTZ := clock_timestamp();",
        "  v_etl_log_id UUID;",
        "  v_source_id UUID;",
        "  v_indicator_id UUID;",
        "  v_row_inserted INTEGER := 0;",
        "  v_total_inserted INTEGER := 0;",
        f"  v_records_read INTEGER := {int(records_read)};",
        f"  v_records_valid INTEGER := {len(statistics)};",
        f"  v_records_rejected INTEGER := {int(records_read - len(statistics))};",
        "  v_duration_ms INTEGER;",
        "BEGIN",
        "  -- 1. Create running ETL audit log entry (satisfies chk_etl_logs_lifecycle)",
        "  INSERT INTO public.etl_logs (",
        "    pipeline_name, source_file, source_format, target_store,",
        "    records_read, records_valid, records_loaded, records_rejected,",
        "    processing_duration_ms, status, error_summary, started_at, completed_at",
        "  ) VALUES (",
        f"    {_sql_text(pipeline_name)}, {_sql_text(source_file)}, {_sql_text(source_format)}, 'postgresql',",
        "    v_records_read, 0, 0, 0,",
        "    NULL, 'running', NULL, v_started_at, NULL",
        "  )",
        "  RETURNING id INTO v_etl_log_id;",
        "",
        "  -- 2. Resolve verified_sources (never overwrites verification status from synthetic payloads)",
    ]

    for idx, src in enumerate(sources):
        sql_lines.extend([
            f"  INSERT INTO public.verified_sources (",
            "    organization_name, publication_title, source_url, domain,",
            "    verification_status, last_verified_at, is_synthetic_placeholder",
            "  ) VALUES (",
            f"    {_sql_text(src['organization_name'])}, {_sql_text(src['publication_title'])}, {_sql_text(src['source_url'])}, {_sql_text(src['domain'])},",
            f"    {_sql_text(src['verification_status'])}, {_sql_date(src['last_verified_at'])}, {_sql_bool(src['is_synthetic_placeholder'])}",
            "  )",
            "  ON CONFLICT (source_url) DO NOTHING;",
            f"  -- Resolve source_id #{idx + 1} strictly after verifying status = 'verified'",
            "  SELECT id INTO v_source_id FROM public.verified_sources",
            f"  WHERE source_url = {_sql_text(src['source_url'])} AND verification_status = 'verified' AND is_synthetic_placeholder = false;",
            "  IF v_source_id IS NULL THEN",
            f"    RAISE EXCEPTION 'Required verified_sources record missing or unverified for URL %', {_sql_text(src['source_url'])};",
            "  END IF;",
            "",
        ])

    sql_lines.append("  -- 3. Resolve gbv_indicators (ON CONFLICT DO NOTHING respects fn_protect_indicator_unit_change)")
    for ind in indicators:
        sql_lines.extend([
            "  INSERT INTO public.gbv_indicators (",
            "    indicator_code, indicator_name, indicator_definition, measurement_unit",
            "  ) VALUES (",
            f"    {_sql_text(ind['indicator_code'])}, {_sql_text(ind['indicator_name'])}, {_sql_text(ind['indicator_definition'])}, {_sql_text(ind['measurement_unit'])}",
            "  )",
            "  ON CONFLICT (indicator_code) DO NOTHING;",
            "",
        ])

    sql_lines.append("  -- 4. Insert gbv_statistics resolving FK IDs and preventing duplicate natural keys")
    for stat in statistics:
        metric_str = f"{float(stat['metric_value']):.4f}"
        sql_lines.extend([
            "  SELECT id INTO v_source_id FROM public.verified_sources",
            f"  WHERE source_url = {_sql_text(stat['source_url'])};",
            "  SELECT id INTO v_indicator_id FROM public.gbv_indicators",
            f"  WHERE indicator_code = {_sql_text(stat['indicator_code'])};",
            "  IF v_source_id IS NULL OR v_indicator_id IS NULL THEN",
            f"    RAISE EXCEPTION 'Foreign-key resolution failed for indicator %', {_sql_text(stat['indicator_code'])};",
            "  END IF;",
            "",
            "  INSERT INTO public.gbv_statistics (",
            "    indicator_id, source_id, etl_log_id, region_or_country,",
            "    reporting_year, age_group, sex_scope, metric_value, is_synthetic_data",
            "  ) VALUES (",
            "    v_indicator_id, v_source_id, v_etl_log_id,",
            f"    {_sql_text(stat['region_or_country'])}, {int(stat['reporting_year'])}::SMALLINT,",
            f"    {_sql_nullable_text(stat.get('age_group'))}, {_sql_nullable_text(stat.get('sex_scope'))},",
            f"    {metric_str}::NUMERIC(12,4), false",
            "  )",
            "  ON CONFLICT ON CONSTRAINT uq_gbv_statistics_natural_key DO NOTHING;",
            "  GET DIAGNOSTICS v_row_inserted = ROW_COUNT;",
            "  v_total_inserted := v_total_inserted + v_row_inserted;",
            "",
        ])

    sql_lines.extend([
        "  -- 5. Finalize public.etl_logs with actual inserted row count (satisfies chk_etl_logs_completion_counts)",
        "  v_duration_ms := GREATEST(1, FLOOR(EXTRACT(EPOCH FROM (clock_timestamp() - v_started_at)) * 1000)::INTEGER);",
        "  UPDATE public.etl_logs",
        "  SET",
        "    records_valid = v_records_valid,",
        "    records_loaded = v_total_inserted,",
        "    records_rejected = v_records_rejected,",
        "    processing_duration_ms = v_duration_ms,",
        "    completed_at = clock_timestamp(),",
        "    status = CASE",
        "      WHEN v_total_inserted = v_records_valid AND v_records_valid + v_records_rejected = v_records_read THEN 'success'",
        "      ELSE 'partial'",
        "    END",
        "  WHERE id = v_etl_log_id;",
        "END $$;",
        "",
        "COMMIT;",
    ])

    return {
        "database_writes_executed": False,
        "executable_only_after_human_review": True,
        "schema_validation_passed": True,
        "pipeline_name": pipeline_name,
        "source_file": source_file,
        "source_format": source_format,
        "loading_sequence": [
            "1. verified_sources (insert/verify human-approved source URL)",
            "2. gbv_indicators (insert/resolve indicator_code without altering existing measurement_unit)",
            "3. etl_logs (insert status='running' audit row and capture etl_log_id)",
            "4. gbv_statistics (insert observations via resolved UUIDs + ON CONFLICT uq_gbv_statistics_natural_key DO NOTHING)",
            "5. etl_logs (update records_loaded = actual ROW_COUNT inserted and finalize status='success'|'partial')",
        ],
        "counts": {
            "verified_sources": len(sources),
            "gbv_indicators": len(indicators),
            "gbv_statistics_candidates": len(statistics),
            "records_read": records_read,
        },
        "sql_template": "\n".join(sql_lines),
    }


def build_controlled_firestore_loading_plan(
    collection: str,
    prepared_docs: dict[str, dict[str, Any]],
    *,
    pipeline_name: str,
    source_file: str,
    records_read: int,
    records_rejected: int = 0,
) -> dict[str, Any]:
    """
    Generate a reviewable controlled loading plan for human-approved Firestore
    educational/helpline documents without executing any live Firestore writes.
    - Blocks empty, unverified, unpublished, synthetic, or demo_awareness_001 docs.
    - Preserves deterministic document IDs and duplicate detection.
    - Explicitly preserves read-only API reader IAM isolation and production client rules.
    - Emits matching PostgreSQL public.etl_logs audit lifecycle SQL (target_store='firestore').
    """
    from etl.models import EXCLUDED_FIRESTORE_DOC_IDS, FIRESTORE_COLLECTIONS
    from etl.validate import validate_firestore_candidate_structure, parse_iso_timestamp

    if collection not in FIRESTORE_COLLECTIONS:
        raise ValueError(f"Unsupported Firestore collection {collection!r}")
    if not isinstance(prepared_docs, dict) or len(prepared_docs) == 0:
        raise ValueError(
            "Controlled Firestore loading plan requires at least one human-verified, published document "
            "(verification_status='verified', is_published=true, human_verified=true, last_verified_at non-null)."
        )

    validated_entries: list[dict[str, Any]] = []
    for doc_id, doc in prepared_docs.items():
        if not doc_id or doc_id in EXCLUDED_FIRESTORE_DOC_IDS:
            raise ValueError(f"Forbidden Firestore document ID in load plan: {doc_id!r}")
        stage1_ok, stage1_err = validate_firestore_candidate_structure(collection, doc_id, doc)
        if not stage1_ok:
            raise ValueError(f"Document {doc_id!r} failed Stage 1 schema validation: {stage1_err}")
        if (
            doc.get("is_published") is not True
            or doc.get("verification_status") != "verified"
            or doc.get("is_synthetic") is not False
            or parse_iso_timestamp(doc.get("last_verified_at")) is None
        ):
            raise ValueError(
                f"Document {doc_id!r} is not approved for publication "
                "(requires verification_status='verified', is_published=true, is_synthetic=false, and valid last_verified_at)."
            )
        validated_entries.append({
            "collection": collection,
            "document_id": doc_id,
            "duplicate_prevention": "Deterministic ID check: abort or skip if document_id already exists unless explicit idempotent update approved.",
            "document_payload": doc,
        })

    audit_sql_lines = [
        "-- SafeStride Firestore Load Audit Lifecycle SQL (target_store='firestore')",
        "-- Step A: Execute BEFORE batch writing approved documents to Firestore:",
        "INSERT INTO public.etl_logs (",
        "  pipeline_name, source_file, source_format, target_store,",
        "  records_read, records_valid, records_loaded, records_rejected,",
        "  processing_duration_ms, status, error_summary, started_at, completed_at",
        ") VALUES (",
        f"  {_sql_text(pipeline_name)}, {_sql_text(source_file)}, 'json', 'firestore',",
        f"  {int(records_read)}, {len(validated_entries)}, 0, {int(records_rejected)},",
        "  NULL, 'running', NULL, clock_timestamp(), NULL",
        ") RETURNING id;",
        "",
        "-- Step B: Update after controlled Firestore batch write using actual written count (:actual_loaded):",
        "UPDATE public.etl_logs",
        "SET",
        "  records_loaded = :actual_loaded,",
        "  completed_at = clock_timestamp(),",
        "  processing_duration_ms = :duration_ms,",
        f"  status = CASE WHEN :actual_loaded = {len(validated_entries)} AND {len(validated_entries) + int(records_rejected)} = {int(records_read)} THEN 'success' ELSE 'partial' END",
        "WHERE id = :etl_log_id;",
    ]

    return {
        "database_writes_executed": False,
        "executable_only_after_human_review": True,
        "schema_validation_passed": True,
        "target_store": "firestore",
        "collection": collection,
        "source_file": source_file,
        "security_constraints": {
            "firestore_client_rules_unchanged": True,
            "api_reader_service_account_remains_read_only": True,
            "demo_awareness_001_preserved": True,
        },
        "loading_sequence": [
            "1. Confirm Stage 2/3 human approval on source_url, content, disclaimers, and phone numbers.",
            "2. Insert 'running' audit row into PostgreSQL public.etl_logs (target_store='firestore').",
            "3. Pre-check existing Firestore document IDs (batch get) and preserve awareness_articles/demo_awareness_001.",
            "4. Write approved documents using deterministic IDs via a separate human-authorized writer identity (never safestride-api-reader).",
            "5. Finalize public.etl_logs with actual written document count and completion status.",
        ],
        "documents": validated_entries,
        "etl_logs_audit_sql_template": "\n".join(audit_sql_lines),
    }
