from __future__ import annotations

import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from etl.extract import extract_excel_table, inspect_excel_workbook
from etl.models import EtlRunReport


def normalize_header_formatting_tags(raw_col: str) -> str:
    """
    Normalize embedded HTML/Excel line-break and inline styling tags (e.g. <b>, </b>,
    <br>, <br/>, _x000D_, newlines) in column headers ONLY, without altering
    underlying research cell values.
    """
    cleaned = re.sub(r"<br\s*/?>", " ", raw_col, flags=re.IGNORECASE)
    cleaned = re.sub(r"</?[A-Za-z][A-Za-z0-9]*(?:\s[^>]*)?>", "", cleaned)
    cleaned = cleaned.replace("_x000D_", " ").replace("\r\n", " ").replace("\n", " ").replace("\r", " ")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def inspect_pcos_supplementary_workbook(xlsx_path: str | Path) -> EtlRunReport:
    """
    Inspect Dataset D (PCOS_Clinical_Data.xlsx) as a supplementary summary reference only.
    - Normalizes formatting tags in column names only without modifying values or imputing missing p-values.
    - Never combines with individual clinical observations from Dataset C and never auto-imports.
    """
    started_dt = datetime.now(timezone.utc)
    t0 = time.perf_counter()

    path = Path(xlsx_path)
    inspection = inspect_excel_workbook(path)
    total_rows = sum(s.total_rows for s in inspection.sheets)
    total_dups = sum(s.duplicate_row_count for s in inspection.sheets)

    normalized_sheets_info: list[dict[str, Any]] = []
    missing_summary: dict[str, int] = {}
    p_value_missing_cells = 0
    p_value_columns: list[str] = []

    for sheet in inspection.sheets:
        cols_raw, rows_raw, _ = extract_excel_table(
            path,
            sheet_name=sheet.sheet_name,
            header_row_1indexed=sheet.detected_header_row,
        )
        normalized_cols = [normalize_header_formatting_tags(c) for c in sheet.column_names]

        for orig_col, norm_col in zip(sheet.column_names, normalized_cols):
            cnt = sheet.missing_counts.get(orig_col, 0)
            if cnt > 0:
                missing_summary[f"{sheet.sheet_name}.{norm_col}"] = cnt
            if re.search(r"\bp[\s_-]*val", norm_col, flags=re.I):
                p_value_columns.append(f"{sheet.sheet_name}.{norm_col}")
                for r in rows_raw:
                    raw_val = r.get(orig_col)
                    if raw_val is None or str(raw_val).strip() == "":
                        p_value_missing_cells += 1

        normalized_sheets_info.append({
            "sheet_name": sheet.sheet_name,
            "total_rows": sheet.total_rows,
            "total_columns": sheet.total_columns,
            "detected_header_row": sheet.detected_header_row,
            "original_column_names": sheet.column_names,
            "normalized_column_names": normalized_cols,
        })

    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
    completed_dt = datetime.now(timezone.utc)

    return EtlRunReport(
        dataset_name="pcos_supplementary_research",
        pipeline_name="pcos_supplementary_reference_inspector",
        source_file=path.name,
        source_format="xlsx",
        target_store="local_reference_only",
        dry_run=True,
        engine=inspection.engine,
        records_read=total_rows,
        records_extracted=total_rows,
        records_structurally_valid=total_rows,
        records_valid=total_rows,
        records_rejected_data_quality=0,
        records_rejected=total_rows,
        records_awaiting_human_review=0,
        records_excluded_by_policy=total_rows,
        records_prepared_for_loading=0,
        records_loaded=0,
        local_processing_status="success",
        database_loading_status="prohibited_local_reference_only",
        missing_value_counts=missing_summary,
        duplicate_counts={"sheet_row_duplicates": total_dups},
        validation_failure_categories={
            "supplementary_reference_auto_import_prohibited": total_rows
        }
        if total_rows > 0
        else {},
        processing_duration_ms=duration_ms,
        etl_status="partial" if total_rows > 0 else "success",
        verification_status="supplementary_reference_only_not_imported",
        started_at=started_dt.isoformat(),
        completed_at=completed_dt.isoformat(),
        lineage={
            "combined_with_individual_clinical_data": False,
            "cell_values_modified": False,
            "p_value_imputation_performed": False,
            "p_value_columns_detected": p_value_columns,
            "missing_p_value_cells_count": p_value_missing_cells,
            "sheet_names": inspection.sheet_names,
            "sheets": normalized_sheets_info,
        },
        schema_incompatibilities=[
            "Summarized clinical reference workbook is excluded from automatic PostgreSQL/Firestore import and cannot be combined with individual clinical records.",
            "Local reference inspection runs are excluded from PostgreSQL public.etl_logs.",
        ],
        outstanding_human_reviews=[
            "Review provenance, licensing, and unimputed missing p-values before authoring non-clinical educational takeaways for Firestore pcos_resources.",
        ],
        prepared_preview_counts={
            "postgresql_records_prepared": 0,
            "firestore_records_prepared": 0,
        },
    )
