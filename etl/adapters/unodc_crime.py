from __future__ import annotations

import csv
import hashlib
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from etl.extract import (
    extract_excel_table,
    extract_excel_table_with_row_numbers,
    inspect_excel_workbook,
)
from etl.models import EtlRunReport, RejectedRecordSummary, WorkbookInspectionResult
from etl.transform import (
    compute_missing_value_counts,
    count_exact_duplicate_rows,
    normalize_whitespace,
    standardize_column_name,
)
from etl.validate import (
    validate_gbv_indicator_record,
    validate_gbv_metric_value,
    validate_gbv_statistic_record,
    validate_reporting_year,
    validate_verified_source_record,
)

UNODC_SOURCE_URL = "https://dataunodc.un.org/dp-crime-violent-offences"

CANDIDATE_GBV_KEYWORDS = (
    "sexual violence",
    "rape",
    "sexual assault",
    "sexual exploitation",
    "intimate partner",
    "domestic violence",
    "femicide",
    "serious assault",
)

TOTAL_SEX_VALUES = frozenset({"total", "all", "both sexes", "all sexes"})
TOTAL_AGE_VALUES = frozenset({"total", "all ages", "all"})
TOTAL_CATEGORY_MARKERS = frozenset({"total", "all offences", "all categories", "total violent crime"})


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as handle:
        while chunk := handle.read(65536):
            h.update(chunk)
    return h.hexdigest()


def inspect_unodc_workbook(xlsx_path: str | Path) -> WorkbookInspectionResult:
    """
    Inspect UNODC Violent & Sexual Crime workbook without assuming exact sheet names
    or column structure. Identifies sheets, header rows, columns, types, nulls, duplicates.
    """
    inspection = inspect_excel_workbook(xlsx_path)
    inspection.notes.extend([
        "UNODC data reflects police/administrative recorded crime counts and rates, NOT survey-based violence prevalence estimates.",
        "Approval requires all 7 dimensions: Indicator, Dimension, Category, Sex, Age, Unit of measurement, and Source.",
    ])
    return inspection


def stage_unodc_xlsx_to_csv(
    xlsx_path: str | Path,
    staging_csv_path: str | Path,
    *,
    sheet_name: str | None = None,
    header_row_1indexed: int | None = None,
) -> dict[str, Any]:
    """
    Convert a UNODC .xlsx worksheet into a local UTF-8 staging CSV with full provenance:
    - Original workbook filename and SHA-256 checksum
    - Worksheet name and detected/explicit 1-indexed header row
    - Staged CSV filename, SHA-256 checksum, row count, and timestamp
    Never silently relabels .xlsx as .csv.
    """
    src_path = Path(xlsx_path)
    dst_path = Path(staging_csv_path)
    inspection = inspect_unodc_workbook(src_path)
    chosen_sheet = sheet_name or (inspection.sheet_names[0] if inspection.sheet_names else None)
    sheet_profile = next((s for s in inspection.sheets if s.sheet_name == chosen_sheet), None)

    cols, rows, engine = extract_excel_table(
        src_path,
        sheet_name=chosen_sheet,
        header_row_1indexed=header_row_1indexed,
    )
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    with dst_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(cols)
        for row in rows:
            writer.writerow([row.get(col) for col in cols])

    resolved_header_row = (
        header_row_1indexed
        if header_row_1indexed is not None
        else (sheet_profile.detected_header_row if sheet_profile else None)
    )
    return {
        "conversion_performed": True,
        "original_workbook_file": src_path.name,
        "original_workbook_format": "xlsx",
        "original_workbook_sha256": _sha256_file(src_path),
        "worksheet_name": chosen_sheet,
        "header_row_1indexed": resolved_header_row,
        "staged_csv_file": dst_path.name,
        "staged_csv_format": "csv",
        "staged_csv_sha256": _sha256_file(dst_path),
        "staged_row_count": len(rows),
        "extraction_engine": engine,
        "staged_at": datetime.now(timezone.utc).isoformat(),
    }


def _find_first(row: dict[str, Any], candidates: tuple[str, ...]) -> Any:
    for key in candidates:
        if key in row and row[key] is not None:
            return row[key]
    return None


def _norm_combo_part(val: Any) -> str:
    cleaned = normalize_whitespace(val)
    return cleaned.lower() if cleaned else ""


def _normalize_approved_combinations(
    approved_combinations: set[tuple[str | None, ...]] | list[dict[str, Any]] | str | Path | None,
) -> set[tuple[str, str, str, str, str, str, str]]:
    """
    Normalize 7-field UNODC combinations strictly into:
    (indicator, dimension, category, sex, age, unit_of_measurement, source)
    Rejects incomplete 6-field tuples or objects missing explicit source approval.
    """
    if approved_combinations is None:
        return set()

    raw_items: Any = approved_combinations
    if isinstance(approved_combinations, (str, Path)):
        path = Path(approved_combinations)
        if not path.is_file():
            raise FileNotFoundError(f"Approved UNODC combinations file not found: {path.name}")
        raw_items = json.loads(path.read_text(encoding="utf-8"))

    if isinstance(raw_items, dict) and isinstance(raw_items.get("approved_combinations"), list):
        raw_items = raw_items["approved_combinations"]

    normalized: set[tuple[str, str, str, str, str, str, str]] = set()
    for item in raw_items:
        if isinstance(item, dict):
            if "source" not in item or not normalize_whitespace(item.get("source")):
                raise ValueError(
                    "Each approved UNODC combination object must specify a non-empty 'source' field (7-field approval)."
                )
            combo = (
                _norm_combo_part(item.get("indicator")),
                _norm_combo_part(item.get("dimension")),
                _norm_combo_part(item.get("category")),
                _norm_combo_part(item.get("sex")),
                _norm_combo_part(item.get("age")),
                _norm_combo_part(item.get("unit_of_measurement") or item.get("unit")),
                _norm_combo_part(item.get("source")),
            )
            normalized.add(combo)
        elif isinstance(item, (tuple, list)) and len(item) == 7:
            if not normalize_whitespace(item[6]):
                raise ValueError("The 7th UNODC approval dimension (source) must be non-empty.")
            combo = tuple(_norm_combo_part(x) for x in item)  # type: ignore[assignment]
            normalized.add(combo)  # type: ignore[arg-type]
        else:
            raise ValueError(
                "Each approved UNODC combination must provide all 7 dimensions: "
                "(indicator, dimension, category, sex, age, unit_of_measurement, source)."
            )
    return normalized


def _build_collision_safe_indicator_code(
    indicator: str | None,
    dimension: str | None,
    category: str | None,
    mapped_unit: str,
    source_label: str | None,
) -> str:
    raw_label = "|".join([
        indicator or "",
        dimension or "",
        category or "",
        mapped_unit,
        source_label or "",
    ])
    slug_parts = [p for p in (category, dimension) if p]
    slug = re.sub(r"[^A-Z0-9]+", "_", "_".join(slug_parts).upper()).strip("_") or "CRIME"
    digest = hashlib.sha256(raw_label.encode("utf-8")).hexdigest()[:10].upper()
    prefix = f"UNODC_CTS_{slug}_{mapped_unit.upper()}"
    if len(prefix) <= 68:
        return f"{prefix}_{digest}"
    return f"{prefix[:68]}_{digest}"


def _is_candidate_gbv_combination(
    indicator: str | None,
    dimension: str | None,
    category: str | None,
    sex: str | None,
) -> bool:
    combined = " ".join(x.lower() for x in (indicator, dimension, category) if x)
    if any(kw in combined for kw in CANDIDATE_GBV_KEYWORDS):
        return True
    if sex and sex.lower() == "female" and "assault" in combined:
        return True
    return False


def _is_priority_female_victim_candidate(
    indicator: str | None,
    dimension: str | None,
    category: str | None,
    sex: str | None,
) -> bool:
    combined = " ".join(x.lower() for x in (indicator, dimension, category) if x)
    if not sex or sex.lower() != "female":
        return False
    is_victim_or_sexual = ("victim" in combined) or ("sexual violence" in combined)
    is_relevant_crime = (
        "sexual violence" in combined
        or "intimate partner" in combined
        or "family" in combined
        or "serious assault" in combined
    )
    return is_victim_or_sexual and is_relevant_crime


def run_unodc_crime_dry_run(
    xlsx_path: str | Path,
    *,
    sheet_name: str | None = None,
    header_row_1indexed: int | None = None,
    approved_combinations: set[tuple[str | None, ...]] | list[dict[str, Any]] | str | Path | None = None,
    staging_csv_out: str | Path | None = None,
    human_source_verified: bool = False,
    license_verified: bool = False,
    verification_date_iso: str | None = None,
) -> tuple[EtlRunReport, dict[str, Any]]:
    """
    Finalized dry-run inspection + conservative source-specific mapping for Dataset B (UNODC).
    - Produces 7-field aggregate classification report across Indicator, Dimension, Category,
      Sex, Age, Unit of measurement, and Source.
    - Enforces 7-field human approval (never approves records from a different Source).
    - Preserves recorded offences vs. recorded victims distinction and all-sex vs. female scope.
    - Blocks double counting across overlapping Category, Sex, Age, and Source slices.
    - Reports actual 1-indexed Excel worksheet row numbers in rejected_samples.
    """
    started_dt = datetime.now(timezone.utc)
    t0 = time.perf_counter()

    path = Path(xlsx_path)
    workbook_sha256 = _sha256_file(path)
    inspection = inspect_unodc_workbook(path)
    chosen_sheet = sheet_name or (inspection.sheet_names[0] if inspection.sheet_names else None)
    cols, numbered_rows, engine = extract_excel_table_with_row_numbers(
        path,
        sheet_name=chosen_sheet,
        header_row_1indexed=header_row_1indexed,
    )
    raw_rows = [row for _, row in numbered_rows]
    std_map = {c: standardize_column_name(c) for c in cols}

    staging_lineage: dict[str, Any] | None = None
    if staging_csv_out is not None:
        staging_lineage = stage_unodc_xlsx_to_csv(
            path,
            staging_csv_out,
            sheet_name=chosen_sheet,
            header_row_1indexed=header_row_1indexed,
        )

    approved_set = _normalize_approved_combinations(approved_combinations)
    missing_counts = compute_missing_value_counts(cols, raw_rows)
    exact_dups = count_exact_duplicate_rows(cols, raw_rows)

    failure_categories: dict[str, int] = {}
    rejected_samples: list[RejectedRecordSummary] = []

    def record_issue(reason: str, excel_row_num: int, detail: str) -> None:
        failure_categories[reason] = failure_categories.get(reason, 0) + 1
        if len(rejected_samples) < 25:
            rejected_samples.append(
                RejectedRecordSummary(
                    reason=reason,
                    row_reference=f"excel_row_{excel_row_num}",
                    details=detail,
                )
            )

    verified_source = {
        "organization_name": "United Nations Office on Drugs and Crime (UNODC)",
        "publication_title": "UNODC Violent and Sexual Crime Dataset (Administrative Crime Statistics)",
        "source_url": UNODC_SOURCE_URL,
        "domain": "gbv_statistics",
        "verification_status": "verified" if (human_source_verified and license_verified) else "unverified",
        "last_verified_at": verification_date_iso if (human_source_verified and license_verified) else None,
        "is_synthetic_placeholder": False,
    }
    source_valid, _ = validate_verified_source_record(verified_source)
    source_gate_passed = source_valid and verified_source["verification_status"] == "verified"

    classification_counts: dict[tuple[str, str, str, str, str, str, str], int] = {}
    candidate_records: list[dict[str, Any]] = []

    records_extracted = len(numbered_rows)
    records_structurally_valid = 0
    records_rejected_dq = 0
    records_excluded_policy = 0
    records_awaiting_review = 0

    for excel_row_num, raw_row in numbered_rows:
        row = {std_map[k]: v for k, v in raw_row.items()}

        region = normalize_whitespace(
            _find_first(row, ("country", "country_name", "country_or_area", "territory", "region"))
        )
        indicator_col = normalize_whitespace(_find_first(row, ("indicator", "indicator_name")))
        category = normalize_whitespace(
            _find_first(row, ("category", "crime_category", "offence"))
        )
        dimension = normalize_whitespace(
            _find_first(row, ("dimension", "sub_category", "measure"))
        )
        sex_scope = normalize_whitespace(
            _find_first(row, ("sex", "sex_scope", "gender"))
        )
        age_group = normalize_whitespace(
            _find_first(row, ("age", "age_group"))
        )
        raw_unit = normalize_whitespace(
            _find_first(row, ("unit_of_measurement", "unit", "measurement_unit"))
        )
        raw_source = normalize_whitespace(_find_first(row, ("source", "source_name")))
        raw_year = _find_first(row, ("year", "reporting_year"))
        raw_value = _find_first(row, ("value", "metric_value", "count", "rate"))

        cls_key = (
            indicator_col or "(missing)",
            dimension or "(missing)",
            category or "(missing)",
            sex_scope or "(missing)",
            age_group or "(missing)",
            raw_unit or "(missing)",
            raw_source or "(missing)",
        )
        classification_counts[cls_key] = classification_counts.get(cls_key, 0) + 1

        if not region or len(region) < 2 or not (category or indicator_col):
            records_rejected_dq += 1
            record_issue("missing_region_or_crime_category", excel_row_num, "Missing country/region or category/indicator")
            continue

        # 7-field human classification gate (Indicator, Dimension, Category, Sex, Age, Unit, Source)
        combo_key = (
            _norm_combo_part(indicator_col),
            _norm_combo_part(dimension),
            _norm_combo_part(category),
            _norm_combo_part(sex_scope),
            _norm_combo_part(age_group),
            _norm_combo_part(raw_unit),
            _norm_combo_part(raw_source),
        )
        if combo_key not in approved_set:
            records_awaiting_review += 1
            record_issue(
                "unclassified_crime_combination_requires_gbv_review",
                excel_row_num,
                f"7-field combination (category={category!r}, sex={sex_scope!r}, age={age_group!r}, unit={raw_unit!r}, source={raw_source!r}) awaits human approval",
            )
            continue

        year_ok, year_val, year_err = validate_reporting_year(raw_year)
        if not year_ok or year_val is None:
            records_rejected_dq += 1
            record_issue(year_err or "invalid_reporting_year", excel_row_num, f"Year={raw_year!r}")
            continue

        # Administrative crime records resolve strictly to count or rate_per_100k (never percentage prevalence)
        mapped_unit: str | None = None
        if raw_unit:
            u_low = raw_unit.lower()
            if "count" in u_low or "number" in u_low:
                mapped_unit = "count"
            elif "100,000" in u_low or "100k" in u_low or "rate" in u_low:
                mapped_unit = "rate_per_100k"
        if mapped_unit is None:
            records_rejected_dq += 1
            record_issue(
                "missing_or_non_administrative_unit",
                excel_row_num,
                f"UNODC row unit {raw_unit!r} is missing or not count/rate_per_100k",
            )
            continue

        val_ok, metric_val, val_err = validate_gbv_metric_value(raw_value, mapped_unit)
        if not val_ok or metric_val is None:
            records_rejected_dq += 1
            record_issue(val_err or "invalid_metric_value", excel_row_num, f"Value={raw_value!r}")
            continue

        offence_label = category or indicator_col or "Unspecified Offence"
        ind_code = _build_collision_safe_indicator_code(
            indicator_col, dimension, offence_label, mapped_unit, raw_source
        )
        dim_prefix = dimension or "Recorded crime"
        src_suffix = f" [Source: {raw_source}]" if raw_source else ""
        ind_name = f"UNODC {dim_prefix}: {offence_label}{src_suffix}"
        ind_def = (
            f"Administrative {dim_prefix.lower()} statistic from UNODC for {offence_label}"
            f"{src_suffix}; distinct from survey-based prevalence estimates."
        )

        indicator_row = {
            "indicator_code": ind_code,
            "indicator_name": ind_name,
            "indicator_definition": ind_def,
            "measurement_unit": mapped_unit,
        }
        ind_ok, ind_errs = validate_gbv_indicator_record(indicator_row)
        if not ind_ok:
            records_rejected_dq += 1
            record_issue(ind_errs[0], excel_row_num, f"Indicator schema validation failed: {', '.join(ind_errs)}")
            continue

        # Never relabel all-sex statistics as women-specific
        stat_row = {
            "indicator_code": ind_code,
            "source_url": UNODC_SOURCE_URL,
            "region_or_country": region,
            "reporting_year": year_val,
            "age_group": age_group,
            "sex_scope": sex_scope,
            "metric_value": metric_val,
            "is_synthetic_data": False,
        }
        stat_ok, stat_errs = validate_gbv_statistic_record(stat_row, mapped_unit)
        if not stat_ok:
            records_rejected_dq += 1
            record_issue(stat_errs[0], excel_row_num, f"Statistic schema validation failed: {', '.join(stat_errs)}")
            continue

        candidate_records.append({
            "excel_row_num": excel_row_num,
            "indicator_row": indicator_row,
            "stat_row": stat_row,
            "region": region,
            "year": year_val,
            "mapped_unit": mapped_unit,
            "indicator_col": _norm_combo_part(indicator_col),
            "dimension": _norm_combo_part(dimension),
            "category": _norm_combo_part(category),
            "sex": _norm_combo_part(sex_scope),
            "age": _norm_combo_part(age_group),
            "source_norm": _norm_combo_part(raw_source),
            "raw_source": raw_source,
        })

    # Second pass: natural key duplicate detection + overlapping total/subcategory/source blocking
    seen_natural_keys: set[tuple[Any, ...]] = set()
    natural_key_dups = 0

    sex_slices: dict[tuple[str, int, str, str, str, str, str], set[str]] = {}
    age_slices: dict[tuple[str, int, str, str, str, str, str], set[str]] = {}
    cat_slices: dict[tuple[str, int, str, str, str, str, str], set[str]] = {}
    source_slices: dict[tuple[str, int, str, str, str, str, str, str], list[str]] = {}

    for rec in candidate_records:
        s_key = (rec["region"], rec["year"], rec["mapped_unit"], rec["indicator_col"], rec["dimension"], rec["category"], rec["source_norm"])
        sex_slices.setdefault(s_key, set()).add(rec["sex"] or "total")

        a_key = (rec["region"], rec["year"], rec["mapped_unit"], rec["indicator_col"], rec["dimension"], rec["category"], rec["source_norm"])
        age_slices.setdefault(a_key, set()).add(rec["age"] or "total")

        c_key = (rec["region"], rec["year"], rec["mapped_unit"], rec["indicator_col"], rec["dimension"], rec["sex"], rec["source_norm"])
        cat_slices.setdefault(c_key, set()).add(rec["category"])

        src_key = (rec["region"], rec["year"], rec["mapped_unit"], rec["indicator_col"], rec["dimension"], rec["category"], rec["sex"], rec["age"])
        if rec["source_norm"] not in source_slices.get(src_key, []):
            source_slices.setdefault(src_key, []).append(rec["source_norm"])

    structural_indicators: dict[str, dict[str, Any]] = {}
    structural_statistics: list[dict[str, Any]] = []
    staging_rows: list[dict[str, Any]] = []

    for rec in candidate_records:
        excel_row_num = rec["excel_row_num"]
        stat_row = rec["stat_row"]
        ind_row = rec["indicator_row"]

        natural_key = (
            ind_row["indicator_code"],
            stat_row["region_or_country"],
            stat_row["reporting_year"],
            stat_row["age_group"],
            stat_row["sex_scope"],
            UNODC_SOURCE_URL,
            False,
        )
        if natural_key in seen_natural_keys:
            natural_key_dups += 1
            records_rejected_dq += 1
            record_issue(
                "duplicate_observation",
                excel_row_num,
                f"Duplicate {ind_row['indicator_code']}/{stat_row['region_or_country']}/{stat_row['reporting_year']}",
            )
            continue
        seen_natural_keys.add(natural_key)

        s_key = (rec["region"], rec["year"], rec["mapped_unit"], rec["indicator_col"], rec["dimension"], rec["category"], rec["source_norm"])
        disagg_sex = {s for s in sex_slices.get(s_key, set()) if s not in TOTAL_SEX_VALUES}
        if (rec["sex"] in TOTAL_SEX_VALUES or rec["sex"] == "") and len(disagg_sex) > 0:
            records_excluded_policy += 1
            record_issue(
                "overlapping_sex_total_double_count_blocked",
                excel_row_num,
                f"Blocked aggregate sex={rec['sex'] or 'NULL'!r} because disaggregated sex slices {sorted(disagg_sex)} also exist",
            )
            continue

        a_key = (rec["region"], rec["year"], rec["mapped_unit"], rec["indicator_col"], rec["dimension"], rec["category"], rec["source_norm"])
        disagg_age = {a for a in age_slices.get(a_key, set()) if a not in TOTAL_AGE_VALUES}
        if (rec["age"] in TOTAL_AGE_VALUES or rec["age"] == "") and len(disagg_age) > 0:
            records_excluded_policy += 1
            record_issue(
                "overlapping_age_total_double_count_blocked",
                excel_row_num,
                f"Blocked aggregate age={rec['age'] or 'NULL'!r} because disaggregated age slices {sorted(disagg_age)} also exist",
            )
            continue

        c_key = (rec["region"], rec["year"], rec["mapped_unit"], rec["indicator_col"], rec["dimension"], rec["sex"], rec["source_norm"])
        disagg_cats = {c for c in cat_slices.get(c_key, set()) if c not in TOTAL_CATEGORY_MARKERS}
        if rec["category"] in TOTAL_CATEGORY_MARKERS and len(disagg_cats) > 0:
            records_excluded_policy += 1
            record_issue(
                "overlapping_category_total_double_count_blocked",
                excel_row_num,
                f"Blocked aggregate category={rec['category']!r} because component categories {sorted(disagg_cats)} also exist",
            )
            continue

        src_key = (rec["region"], rec["year"], rec["mapped_unit"], rec["indicator_col"], rec["dimension"], rec["category"], rec["sex"], rec["age"])
        approved_sources_for_slice = source_slices.get(src_key, [])
        if len(approved_sources_for_slice) > 1 and rec["source_norm"] != approved_sources_for_slice[0]:
            records_excluded_policy += 1
            record_issue(
                "overlapping_multiple_sources_double_count_blocked",
                excel_row_num,
                f"Blocked overlapping secondary source {rec['raw_source']!r} for exact same slice",
            )
            continue

        records_structurally_valid += 1
        if not source_gate_passed:
            records_awaiting_review += 1
            record_issue(
                "awaiting_source_or_license_verification",
                excel_row_num,
                f"Observation for {rec['category']} is awaiting UNODC source/license verification",
            )
            continue

        if ind_row["indicator_code"] not in structural_indicators:
            structural_indicators[ind_row["indicator_code"]] = ind_row
        structural_statistics.append(stat_row)
        staging_rows.append({
            "indicator_code": ind_row["indicator_code"],
            "original_source_label": rec["raw_source"],
            "dimension": rec["dimension"],
            "source_methodology": "administrative_recorded_crime",
        })

    records_prepared = len(structural_statistics)
    bundle_gate_passed = source_gate_passed and records_prepared > 0

    classification_report = [
        {
            "indicator": k[0],
            "dimension": k[1],
            "category": k[2],
            "sex": k[3],
            "age": k[4],
            "unit_of_measurement": k[5],
            "source": k[6],
            "observation_count": count,
            "candidate_gbv_for_human_review": _is_candidate_gbv_combination(
                None if k[0] == "(missing)" else k[0],
                None if k[1] == "(missing)" else k[1],
                None if k[2] == "(missing)" else k[2],
                None if k[3] == "(missing)" else k[3],
            ),
            "priority_female_victim_candidate": _is_priority_female_victim_candidate(
                None if k[0] == "(missing)" else k[0],
                None if k[1] == "(missing)" else k[1],
                None if k[2] == "(missing)" else k[2],
                None if k[3] == "(missing)" else k[3],
            ),
        }
        for k, count in sorted(classification_counts.items(), key=lambda item: (-item[1], item[0][2]))
    ]

    db_payload = {
        "verified_sources": [verified_source] if bundle_gate_passed else [],
        "gbv_indicators": list(structural_indicators.values()) if bundle_gate_passed else [],
        "gbv_statistics": structural_statistics if bundle_gate_passed else [],
    }
    staging_metadata = {
        "source_methodology": "administrative_recorded_crime",
        "workbook_sha256": workbook_sha256,
        "excel_to_csv_staging": staging_lineage,
        "classification_report": classification_report,
        "row_staging_attributes": staging_rows,
    }

    schema_incompatibilities = [
        "database/schema.sql constraint chk_etl_logs_source_format restricts source_format to ('csv', 'json'); original UNODC .xlsx runs require audited Excel-to-CSV staging before any PostgreSQL etl_logs row is recorded.",
        "UNODC administrative crime indicators (count/rate_per_100k) must remain separate from World Bank survey prevalence (%) indicators.",
    ]
    if not bundle_gate_passed:
        schema_incompatibilities.append(
            "fn_validate_gbv_statistics blocks inserting gbv_statistics until UNODC verified_sources row is human-verified."
        )

    outstanding_reviews = [
        "Inspect the 7-field UNODC classification_report and explicitly approve combinations across all 7 dimensions: (Indicator, Dimension, Category, Sex, Age, Unit of measurement, Source).",
        "Confirm UNODC licensing, recorded-offence vs. victim distinction, and prevention of overlapping Category/Sex/Age/Source totals.",
    ]

    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
    completed_dt = datetime.now(timezone.utc)

    total_not_prepared = records_rejected_dq + records_excluded_policy + records_awaiting_review
    local_status = "success" if total_not_prepared == 0 else "partial"

    report = EtlRunReport(
        dataset_name="unodc_violent_and_sexual_crime",
        pipeline_name="unodc_crime_dry_run",
        source_file=path.name,
        source_format="xlsx",
        target_store="postgresql",
        dry_run=True,
        engine=engine,
        records_read=records_extracted,
        records_extracted=records_extracted,
        records_structurally_valid=records_structurally_valid,
        records_valid=records_structurally_valid,
        records_rejected_data_quality=records_rejected_dq,
        records_rejected=records_rejected_dq + records_excluded_policy + records_awaiting_review,
        records_awaiting_human_review=records_awaiting_review,
        records_excluded_by_policy=records_excluded_policy,
        records_prepared_for_loading=records_prepared,
        records_loaded=0,
        local_processing_status=local_status,
        database_loading_status="not_executed_dry_run",
        missing_value_counts=missing_counts,
        duplicate_counts={
            "exact_row_duplicates": exact_dups,
            "natural_key_duplicates": natural_key_dups,
        },
        validation_failure_categories=failure_categories,
        processing_duration_ms=duration_ms,
        etl_status=local_status,
        verification_status="verified" if bundle_gate_passed else "awaiting_human_verification",
        started_at=started_dt.isoformat(),
        completed_at=completed_dt.isoformat(),
        lineage={
            "workbook_sha256": workbook_sha256,
            "workbook_sheets": inspection.sheet_names,
            "inspected_sheet": chosen_sheet,
            "sheet_profiles": [
                {
                    "sheet_name": s.sheet_name,
                    "total_rows": s.total_rows,
                    "total_columns": s.total_columns,
                    "detected_header_row": s.detected_header_row,
                    "column_names": s.column_names,
                    "inferred_types": s.inferred_types,
                    "duplicate_row_count": s.duplicate_row_count,
                }
                for s in inspection.sheets
            ],
            "excel_to_csv_staging": staging_lineage,
            "classification_report": classification_report,
            "source_methodology": "administrative_recorded_crime",
        },
        schema_incompatibilities=schema_incompatibilities,
        outstanding_human_reviews=outstanding_reviews,
        rejected_samples=rejected_samples,
        prepared_preview_counts={
            "verified_sources": len(db_payload["verified_sources"]),
            "gbv_indicators": len(db_payload["gbv_indicators"]),
            "gbv_statistics": len(db_payload["gbv_statistics"]),
        },
    )

    prepared_bundle = {
        "workbook_inspection": inspection,
        "db_payload": db_payload,
        "staging_metadata": staging_metadata,
        "verified_sources": db_payload["verified_sources"],
        "gbv_indicators": db_payload["gbv_indicators"],
        "gbv_statistics": db_payload["gbv_statistics"],
    }
    return report, prepared_bundle
