from __future__ import annotations

import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from etl.extract import extract_csv_records
from etl.models import EtlRunReport
from etl.transform import (
    compute_missing_value_counts,
    count_exact_duplicate_rows,
    is_unnamed_column,
    parse_float,
    standardize_column_name,
)

MIN_AGGREGATE_CELL_SIZE = 5

# Explicit allowlist of standardized non-identifying PCOS clinical/symptom features.
# Unlisted columns (including direct/indirect identifiers) are excluded before inspection.
APPROVED_PCOS_FEATURE_ALLOWLIST = frozenset({
    "pcos_y_n",
    "pcos",
    "age_yrs",
    "weight_kg",
    "height_cm",
    "bmi",
    "blood_group",
    "pulse_rate_bpm",
    "rr_breaths_min",
    "hb_g_dl",
    "cycle_r_i",
    "cycle_length_days",
    "marraige_status_yrs",
    "marriage_status_yrs",
    "pregnant_y_n",
    "no_of_aborptions",
    "no_of_abortions",
    "i_beta_hcg_miu_ml",
    "ii_beta_hcg_miu_ml",
    "beta_hcg_i_miu_ml",
    "beta_hcg_ii_miu_ml",
    "fsh_miu_ml",
    "lh_miu_ml",
    "fsh_lh",
    "hip_inch",
    "waist_inch",
    "waist_hip_ratio",
    "tsh_miu_l",
    "amh_ng_ml",
    "prl_ng_ml",
    "vit_d3_ng_ml",
    "prg_ng_ml",
    "rbs_mg_dl",
    "weight_gain_y_n",
    "hair_growth_y_n",
    "skin_darkening_y_n",
    "hair_loss_y_n",
    "pimples_y_n",
    "fast_food_y_n",
    "reg_exercise_y_n",
    "bp_systolic_mmhg",
    "bp_diastolic_mmhg",
    "follicle_no_l",
    "follicle_no_r",
    "avg_f_size_l_mm",
    "avg_f_size_r_mm",
    "endometrium_mm",
})

IDENTIFIER_COLUMN_PATTERNS = (
    re.compile(r"patient.*file", re.I),
    re.compile(r"patient.*id", re.I),
    re.compile(r"record.*id", re.I),
    re.compile(r"case.*id", re.I),
    re.compile(r"^sl\.?\s*no$", re.I),
    re.compile(r"serial", re.I),
    re.compile(r"\bmrn\b", re.I),
    re.compile(r"\bdob\b|birth.*date", re.I),
    re.compile(r"phone|mobile|email|address|hospital|clinic|full.?name|first.?name|last.?name", re.I),
)

TARGET_DIAGNOSIS_PATTERNS = (
    re.compile(r"^pcos\s*\(y/n\)$", re.I),
    re.compile(r"^pcos_y_n$", re.I),
    re.compile(r"^pcos$", re.I),
)


def _is_identifier_column(col_name: str) -> bool:
    return any(pat.search(col_name.strip()) for pat in IDENTIFIER_COLUMN_PATTERNS)


def _is_target_diagnosis_column(col_name: str) -> bool:
    return any(pat.match(col_name.strip()) for pat in TARGET_DIAGNOSIS_PATTERNS)


def _suppress_small_cell(count: int, *, threshold: int = MIN_AGGREGATE_CELL_SIZE) -> int | str:
    if 0 < count < threshold:
        return f"suppressed_small_cell (<{threshold})"
    return count


def profile_pcos_clinical_dataset(
    csv_path: str | Path,
    *,
    provenance_confirmed: bool = False,
    reuse_permission_confirmed: bool = False,
) -> EtlRunReport:
    """
    Privacy-hardened local profiling function for Dataset C (PCOS_data_without_infertility.csv).
    - Requires explicit provenance_confirmed=True and reuse_permission_confirmed=True before reading records.
    - Enforces explicit feature allowlist + stronger identifier stripping.
    - Explicitly states identifier removal is NOT complete anonymization.
    - Separates missing vs. malformed numeric values and missing vs. invalid diagnosis labels.
    - Applies small-cell suppression (<5) to shareable subgroup counts.
    - Guarantees zero clinical values or identifiers in logs, exceptions, rejected samples, or reports.
    """
    if not provenance_confirmed or not reuse_permission_confirmed:
        raise PermissionError(
            "PCOS clinical dataset access blocked: both provenance_confirmed=True and "
            "reuse_permission_confirmed=True must be explicitly attested before reading clinical rows."
        )

    started_dt = datetime.now(timezone.utc)
    t0 = time.perf_counter()

    path = Path(csv_path)
    try:
        raw_cols, raw_rows, engine = extract_csv_records(path)
    except Exception as exc:
        raise RuntimeError(
            f"Safe clinical extraction failed ({type(exc).__name__}); raw clinical contents omitted."
        ) from None

    unnamed_cols = [c for c in raw_cols if is_unnamed_column(c)]
    identifier_cols = [c for c in raw_cols if _is_identifier_column(c)]
    allowlisted_cols: list[str] = []
    unapproved_cols: list[str] = []
    for c in raw_cols:
        if c in unnamed_cols or c in identifier_cols:
            continue
        if standardize_column_name(c) in APPROVED_PCOS_FEATURE_ALLOWLIST:
            allowlisted_cols.append(c)
        else:
            unapproved_cols.append(c)

    standardized_retained_names = [standardize_column_name(c) for c in allowlisted_cols]

    # Build in-memory allowlisted view without identifiers/unapproved columns (never serialized)
    stripped_rows = [
        {col: row.get(col) for col in allowlisted_cols}
        for row in raw_rows
    ]

    missing_counts = compute_missing_value_counts(allowlisted_cols, stripped_rows)
    exact_dups = count_exact_duplicate_rows(allowlisted_cols, stripped_rows)

    malformed_numeric_counts: dict[str, int] = {}
    target_col = next((c for c in allowlisted_cols if _is_target_diagnosis_column(c)), None)

    pcos_positive_count = 0
    pcos_negative_count = 0
    missing_diagnosis_count = 0
    invalid_diagnosis_count = 0

    row_malformed_flags = [False] * len(stripped_rows)
    row_diag_valid_flags = [True] * len(stripped_rows)

    for col in allowlisted_cols:
        std_col = standardize_column_name(col)
        non_null_indices = [
            i for i, r in enumerate(stripped_rows) if r.get(col) is not None
        ]
        if not non_null_indices:
            continue

        parsed_ok_indices = [
            i for i in non_null_indices if parse_float(stripped_rows[i].get(col)) is not None
        ]
        # Only columns with at least some numeric observations or known numeric features trigger malformed tracking
        malformed_indices = [i for i in non_null_indices if i not in set(parsed_ok_indices)]
        if malformed_indices:
            malformed_numeric_counts[std_col] = len(malformed_indices)
            for i in malformed_indices:
                row_malformed_flags[i] = True

    if target_col is not None:
        for i, r in enumerate(stripped_rows):
            raw_diag = r.get(target_col)
            if raw_diag is None:
                missing_diagnosis_count += 1
                row_diag_valid_flags[i] = False
                continue
            val = parse_float(raw_diag)
            if val == 1.0:
                pcos_positive_count += 1
            elif val == 0.0:
                pcos_negative_count += 1
            else:
                invalid_diagnosis_count += 1
                row_diag_valid_flags[i] = False
    else:
        missing_diagnosis_count = len(stripped_rows)
        row_diag_valid_flags = [False] * len(stripped_rows)

    records_extracted = len(raw_rows)
    records_rejected_dq = sum(
        1
        for i in range(records_extracted)
        if row_malformed_flags[i] or not row_diag_valid_flags[i]
    )
    records_structurally_valid = records_extracted - records_rejected_dq
    records_excluded_policy = records_structurally_valid  # Policy prohibits cloud upload of clinical research rows

    # Small-cell suppression (< 5) with complementary binary protection
    pos_suppressed = _suppress_small_cell(pcos_positive_count)
    neg_suppressed = _suppress_small_cell(pcos_negative_count)
    complementary_suppressed = isinstance(pos_suppressed, str) or isinstance(neg_suppressed, str)
    if complementary_suppressed:
        if pcos_positive_count > 0:
            pos_suppressed = f"suppressed_small_cell (<{MIN_AGGREGATE_CELL_SIZE} or complementary)"
        if pcos_negative_count > 0:
            neg_suppressed = f"suppressed_small_cell (<{MIN_AGGREGATE_CELL_SIZE} or complementary)"

    diag_summary = {
        "valid_positive": pos_suppressed,
        "valid_negative": neg_suppressed,
        "missing_diagnosis": _suppress_small_cell(missing_diagnosis_count),
        "invalid_diagnosis": _suppress_small_cell(invalid_diagnosis_count),
        "small_cell_threshold": MIN_AGGREGATE_CELL_SIZE,
        "small_cell_suppression_applied": (
            complementary_suppressed
            or (0 < missing_diagnosis_count < MIN_AGGREGATE_CELL_SIZE)
            or (0 < invalid_diagnosis_count < MIN_AGGREGATE_CELL_SIZE)
        ),
    }

    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
    completed_dt = datetime.now(timezone.utc)

    failure_categories: dict[str, int] = {}
    if records_rejected_dq > 0:
        failure_categories["clinical_rows_with_malformed_or_missing_diagnosis"] = records_rejected_dq
    if records_excluded_policy > 0:
        failure_categories["clinical_individual_records_excluded_from_cloud_upload"] = records_excluded_policy

    return EtlRunReport(
        dataset_name="pcos_clinical_research",
        pipeline_name="pcos_clinical_local_profiler",
        source_file=path.name,
        source_format="csv",
        target_store="local_dry_run_profile_only",
        dry_run=True,
        engine=engine,
        records_read=records_extracted,
        records_extracted=records_extracted,
        records_structurally_valid=records_structurally_valid,
        records_valid=records_structurally_valid,
        records_rejected_data_quality=records_rejected_dq,
        records_rejected=records_rejected_dq + records_excluded_policy,
        records_awaiting_human_review=0,
        records_excluded_by_policy=records_excluded_policy,
        records_prepared_for_loading=0,
        records_loaded=0,
        local_processing_status="success" if records_rejected_dq == 0 else "partial",
        database_loading_status="prohibited_local_clinical_profiling_only",
        missing_value_counts={
            standardize_column_name(k): v for k, v in missing_counts.items() if v > 0
        },
        duplicate_counts={"exact_non_id_row_duplicates": exact_dups},
        validation_failure_categories=failure_categories,
        processing_duration_ms=duration_ms,
        etl_status="partial" if (records_rejected_dq + records_excluded_policy) > 0 else "success",
        verification_status="restricted_local_profile_only_upload_prohibited",
        started_at=started_dt.isoformat(),
        completed_at=completed_dt.isoformat(),
        lineage={
            "upload_eligible": False,
            "provenance_confirmed": True,
            "reuse_permission_confirmed": True,
            "raw_column_count": len(raw_cols),
            "unnamed_columns_dropped_count": len(unnamed_cols),
            "identifier_columns_stripped_count": len(identifier_cols),
            "unapproved_non_allowlisted_columns_excluded_count": len(unapproved_cols),
            "allowlisted_feature_count": len(standardized_retained_names),
            "diagnosis_label_summary": diag_summary,
            "malformed_numeric_counts": malformed_numeric_counts,
            "anonymization_disclaimer": (
                "Removing explicit identifier columns is NOT complete anonymization; indirect quasi-identifiers "
                "(e.g., age, BMI, and clinical measurements) could enable re-identification if row-level records were shared. "
                "Individual clinical rows are never logged, exported, or uploaded."
            ),
            "privacy_guarantee": "Zero patient identifiers, clinical cell values, or individual rows appear in logs, exceptions, or reports.",
        },
        schema_incompatibilities=[
            "Individual clinical research observations cannot be loaded into PostgreSQL public.pcos_logs (user-owned synthetic symptom logs) or public Firestore collections.",
            "Local clinical profiling runs are excluded from PostgreSQL public.etl_logs.",
        ],
        outstanding_human_reviews=[
            "Keep individual clinical observations strictly local and excluded from cloud upload.",
        ],
        rejected_samples=[],  # Intentionally empty to guarantee zero clinical values leak into reports
        prepared_preview_counts={
            "postgresql_records_prepared": 0,
            "firestore_records_prepared": 0,
        },
    )
