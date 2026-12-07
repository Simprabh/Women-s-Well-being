from __future__ import annotations

import csv
import json
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

from etl.models import WorkbookInspectionResult, WorkbookSheetProfile

try:
    import pandas as pd  # type: ignore

    HAS_PANDAS = True
except ImportError:
    pd = None  # type: ignore
    HAS_PANDAS = False

try:
    import openpyxl  # type: ignore

    HAS_OPENPYXL = True
except ImportError:
    openpyxl = None  # type: ignore
    HAS_OPENPYXL = False


def active_engine_name() -> str:
    if HAS_PANDAS and HAS_OPENPYXL:
        return f"pandas {pd.__version__} + openpyxl {openpyxl.__version__}"
    if HAS_PANDAS:
        return f"pandas {pd.__version__} + stdlib_xlsx"
    return "python_stdlib_fallback"


def _clean_cell(val: Any) -> Any:
    if val is None:
        return None
    if HAS_PANDAS and pd is not None:
        try:
            if pd.isna(val):
                return None
        except (TypeError, ValueError):
            pass
    if isinstance(val, str):
        stripped = val.strip()
        return stripped if stripped != "" else None
    return val


def extract_csv_records(
    file_path: str | Path,
    encoding: str = "utf-8-sig",
) -> tuple[list[str], list[dict[str, Any]], str]:
    """Extract CSV rows into a normalized list of header names and row dicts."""
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"CSV file not found: {path.name}")

    if HAS_PANDAS and pd is not None:
        df = pd.read_csv(path, dtype=object, keep_default_na=False, encoding=encoding)
        columns = [str(col) for col in df.columns]
        raw_rows = df.to_dict(orient="records")
        rows = [
            {str(k): _clean_cell(v) for k, v in row.items()}
            for row in raw_rows
        ]
        return columns, rows, f"pandas {pd.__version__}"

    with path.open("r", encoding=encoding, newline="") as handle:
        reader = csv.reader(handle)
        try:
            raw_headers = next(reader)
        except StopIteration:
            return [], [], "python_stdlib_csv"

        columns: list[str] = []
        unnamed_idx = 0
        for h in raw_headers:
            if h.strip() == "":
                columns.append(f"Unnamed: {unnamed_idx}")
                unnamed_idx += 1
            else:
                columns.append(h)

        rows: list[dict[str, Any]] = []
        for raw_row in reader:
            # Pad short rows safely
            padded = list(raw_row) + [""] * max(0, len(columns) - len(raw_row))
            row_dict = {
                columns[i]: _clean_cell(padded[i]) for i in range(len(columns))
            }
            rows.append(row_dict)
    return columns, rows, "python_stdlib_csv"


def extract_json_records(file_path: str | Path) -> tuple[Any, str]:
    """Extract JSON payload safely from a local file."""
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"JSON file not found: {path.name}")

    with path.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)

    engine = f"pandas {pd.__version__}" if HAS_PANDAS and pd is not None else "python_stdlib_json"
    return payload, engine


def _col_letters_to_index(cell_ref: str) -> int:
    letters = "".join(ch for ch in cell_ref if ch.isalpha()).upper()
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return max(0, idx - 1)


def _read_xlsx_with_stdlib(path: Path) -> dict[str, list[list[Any]]]:
    """Minimal pure-stdlib OOXML .xlsx reader used only when openpyxl is unavailable."""
    ns_main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    ns_rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"

    sheets_data: dict[str, list[list[Any]]] = {}
    with zipfile.ZipFile(path, "r") as zf:
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in ss_root.findall(f"{{{ns_main}}}si"):
                parts = [t.text or "" for t in si.iter(f"{{{ns_main}}}t")]
                shared_strings.append("".join(parts))

        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
        rel_map: dict[str, str] = {}
        for rel in rels_root:
            rid = rel.attrib.get("Id")
            target = rel.attrib.get("Target", "")
            if rid:
                normalized_target = target.lstrip("/")
                if not normalized_target.startswith("xl/"):
                    normalized_target = f"xl/{normalized_target}"
                rel_map[rid] = normalized_target

        sheets_el = wb_root.find(f"{{{ns_main}}}sheets")
        if sheets_el is None:
            return sheets_data

        for sheet_el in sheets_el.findall(f"{{{ns_main}}}sheet"):
            name = sheet_el.attrib.get("name", "Sheet")
            rid = sheet_el.attrib.get(f"{{{ns_rel}}}id", "")
            target_path = rel_map.get(rid)
            if not target_path or target_path not in zf.namelist():
                continue

            ws_root = ET.fromstring(zf.read(target_path))
            sheet_data_el = ws_root.find(f"{{{ns_main}}}sheetData")
            rows_out: list[list[Any]] = []
            if sheet_data_el is not None:
                for row_el in sheet_data_el.findall(f"{{{ns_main}}}row"):
                    cells_by_idx: dict[int, Any] = {}
                    max_col = -1
                    next_sequential = 0
                    for c_el in row_el.findall(f"{{{ns_main}}}c"):
                        ref = c_el.attrib.get("r", "")
                        col_idx = _col_letters_to_index(ref) if ref else next_sequential
                        next_sequential = col_idx + 1
                        max_col = max(max_col, col_idx)

                        c_type = c_el.attrib.get("t", "")
                        if c_type == "inlineStr":
                            parts = [t.text or "" for t in c_el.iter(f"{{{ns_main}}}t")]
                            val: Any = "".join(parts)
                        else:
                            v_el = c_el.find(f"{{{ns_main}}}v")
                            raw_v = v_el.text if v_el is not None else None
                            if raw_v is None:
                                val = None
                            elif c_type == "s":
                                val = shared_strings[int(raw_v)]
                            elif c_type == "b":
                                val = raw_v == "1"
                            else:
                                val = raw_v
                        cells_by_idx[col_idx] = _clean_cell(val)

                    row_num_attr = row_el.attrib.get("r")
                    target_idx = (
                        max(0, int(row_num_attr) - 1)
                        if row_num_attr and row_num_attr.isdigit()
                        else len(rows_out)
                    )
                    while len(rows_out) < target_idx:
                        rows_out.append([])

                    if max_col >= 0:
                        rows_out.append([cells_by_idx.get(i) for i in range(max_col + 1)])
                    else:
                        rows_out.append([])
            while rows_out and not any(cell is not None for cell in rows_out[-1]):
                rows_out.pop()
            sheets_data[name] = rows_out

    return sheets_data


def read_excel_sheets(file_path: str | Path) -> tuple[dict[str, list[list[Any]]], str]:
    """Read all worksheets as raw cell matrices using OpenPyXL when available."""
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"Excel file not found: {path.name}")

    if HAS_OPENPYXL and openpyxl is not None:
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        try:
            result: dict[str, list[list[Any]]] = {}
            for name in wb.sheetnames:
                ws = wb[name]
                rows: list[list[Any]] = []
                for row in ws.iter_rows(values_only=True):
                    rows.append([_clean_cell(cell) for cell in row])
                while rows and not any(cell is not None for cell in rows[-1]):
                    rows.pop()
                result[name] = rows
            return result, f"openpyxl {openpyxl.__version__}"
        finally:
            wb.close()

    return _read_xlsx_with_stdlib(path), "python_stdlib_xlsx"


def _infer_header_row_index(raw_rows: list[list[Any]]) -> int | None:
    """Heuristically locate the header row in the top 15 rows without assuming row 0."""
    if not raw_rows:
        return None

    best_idx = 0
    best_score = -1.0
    scan_limit = min(len(raw_rows), 15)
    for idx in range(scan_limit):
        row = raw_rows[idx]
        non_empty = [cell for cell in row if cell is not None]
        if not non_empty:
            continue
        str_like = sum(1 for cell in non_empty if isinstance(cell, str) and not _looks_numeric(cell))
        unique_ratio = len({str(c).lower() for c in non_empty}) / len(non_empty)
        score = len(non_empty) * 2.0 + str_like * 1.5 + unique_ratio
        if score > best_score:
            best_score = score
            best_idx = idx
    return best_idx


def _looks_numeric(value: Any) -> bool:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return True
    if not isinstance(value, str):
        return False
    try:
        float(value.replace(",", ""))
        return True
    except ValueError:
        return False


def _infer_column_type(values: list[Any]) -> str:
    non_null = [v for v in values if v is not None]
    if not non_null:
        return "all_null"
    int_count = 0
    float_count = 0
    for val in non_null:
        if isinstance(val, bool):
            return "boolean_or_mixed"
        if isinstance(val, int):
            int_count += 1
        elif isinstance(val, float):
            float_count += 1
        elif isinstance(val, str):
            cleaned = val.replace(",", "").strip()
            try:
                num = float(cleaned)
                if num.is_integer() and "." not in cleaned:
                    int_count += 1
                else:
                    float_count += 1
            except ValueError:
                pass
    if int_count == len(non_null):
        return "integer_like"
    if int_count + float_count == len(non_null):
        return "numeric_like"
    if int_count + float_count > 0:
        return "mixed_text_and_numeric"
    return "string"


def inspect_excel_workbook(file_path: str | Path) -> WorkbookInspectionResult:
    """Profile an Excel workbook: sheets, header locations, columns, types, nulls, and duplicates."""
    path = Path(file_path)
    sheets_raw, engine = read_excel_sheets(path)
    sheet_profiles: list[WorkbookSheetProfile] = []

    for sheet_name, rows in sheets_raw.items():
        if not rows:
            sheet_profiles.append(
                WorkbookSheetProfile(
                    sheet_name=sheet_name,
                    total_rows=0,
                    total_columns=0,
                    detected_header_row=None,
                    column_names=[],
                    inferred_types={},
                    missing_counts={},
                    duplicate_row_count=0,
                )
            )
            continue

        header_idx = _infer_header_row_index(rows)
        if header_idx is None:
            continue

        header_row = rows[header_idx]
        col_names: list[str] = []
        for c_idx, cell in enumerate(header_row):
            col_names.append(str(cell).strip() if cell is not None else f"Unnamed: {c_idx}")

        data_rows = [
            r for r in rows[header_idx + 1 :] if any(cell is not None for cell in r)
        ]
        col_values: dict[str, list[Any]] = {name: [] for name in col_names}
        missing_counts: dict[str, int] = {name: 0 for name in col_names}
        seen_tuples: set[tuple[Any, ...]] = set()
        duplicate_count = 0

        for r in data_rows:
            padded = list(r) + [None] * max(0, len(col_names) - len(r))
            row_tuple = tuple(padded[: len(col_names)])
            if row_tuple in seen_tuples:
                duplicate_count += 1
            else:
                seen_tuples.add(row_tuple)

            for i, col in enumerate(col_names):
                val = padded[i]
                col_values[col].append(val)
                if val is None:
                    missing_counts[col] += 1

        inferred_types = {
            col: _infer_column_type(col_values[col]) for col in col_names
        }

        sheet_profiles.append(
            WorkbookSheetProfile(
                sheet_name=sheet_name,
                total_rows=len(data_rows),
                total_columns=len(col_names),
                detected_header_row=header_idx + 1,  # 1-indexed for spreadsheet clarity
                column_names=col_names,
                inferred_types=inferred_types,
                missing_counts=missing_counts,
                duplicate_row_count=duplicate_count,
            )
        )

    return WorkbookInspectionResult(
        source_file=path.name,
        engine=engine,
        sheet_names=list(sheets_raw.keys()),
        sheets=sheet_profiles,
        notes=[
            "Workbook inspected locally in read-only mode without hardcoded schema assumptions."
        ],
    )


def extract_excel_table_with_row_numbers(
    file_path: str | Path,
    sheet_name: str | None = None,
    header_row_1indexed: int | None = None,
) -> tuple[list[str], list[tuple[int, dict[str, Any]]], str]:
    """Extract a structured sheet into headers and (1-indexed Excel row number, row dict) pairs."""
    path = Path(file_path)
    sheets_raw, engine = read_excel_sheets(path)
    if not sheets_raw:
        return [], [], engine

    chosen_sheet = sheet_name if sheet_name and sheet_name in sheets_raw else next(iter(sheets_raw))
    rows = sheets_raw[chosen_sheet]
    if not rows:
        return [], [], engine

    header_idx = (
        max(0, header_row_1indexed - 1)
        if header_row_1indexed is not None
        else (_infer_header_row_index(rows) or 0)
    )
    if header_idx >= len(rows):
        return [], [], engine

    raw_headers = rows[header_idx]
    columns = [
        str(c).strip() if c is not None else f"Unnamed: {i}"
        for i, c in enumerate(raw_headers)
    ]

    records: list[tuple[int, dict[str, Any]]] = []
    for offset, raw_row in enumerate(rows[header_idx + 1 :], start=header_idx + 2):
        if not any(cell is not None for cell in raw_row):
            continue
        padded = list(raw_row) + [None] * max(0, len(columns) - len(raw_row))
        records.append((offset, {columns[i]: padded[i] for i in range(len(columns))}))

    return columns, records, engine


def extract_excel_table(
    file_path: str | Path,
    sheet_name: str | None = None,
    header_row_1indexed: int | None = None,
) -> tuple[list[str], list[dict[str, Any]], str]:
    """Extract a structured sheet from an Excel workbook into headers and row dicts."""
    columns, numbered_records, engine = extract_excel_table_with_row_numbers(
        file_path,
        sheet_name=sheet_name,
        header_row_1indexed=header_row_1indexed,
    )
    return columns, [row for _, row in numbered_records], engine
