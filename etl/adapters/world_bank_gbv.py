from __future__ import annotations

import csv
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from etl.extract import extract_csv_records
from etl.models import EtlRunReport, RejectedRecordSummary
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
    validate_measurement_unit,
    validate_reporting_year,
    validate_verified_source_record,
)

WORLD_BANK_SOURCE_URL = "https://genderdata.worldbank.org/"

# Prioritized confirmed World Bank GBV indicator codes for controlled loading demonstration
DEFAULT_PRIORITY_GBV_INDICATOR_CODES = frozenset({
    "SG.VAW.1549.ME.ZS",
    "SG.VAW.1549.LT.ME.ZS",
})

# Default World Bank aggregate codes (regional, income, lending, demographic groupings).
# Configurable/overridable via external country_classification CSV/JSON/dict.
DEFAULT_WORLD_BANK_AGGREGATE_CODES = frozenset({
    "AFE", "AFW", "ARB", "CEB", "CSS", "EAP", "EAR", "EAS", "ECA", "ECS",
    "EMU", "EUU", "FCS", "HIC", "HPC", "IBD", "IBT", "IDA", "IDB", "IDX",
    "INX", "LAC", "LCN", "LDC", "LIC", "LMC", "LMY", "LTE", "MEA", "MIC",
    "MNA", "NAC", "OED", "OSS", "PRE", "PSS", "PST", "SAS", "SSA", "SSF",
    "SST", "TEA", "TEC", "TLA", "TMN", "TSA", "TSS", "UMC", "WLD",
})

# Standard ISO-3166-1 alpha-3 codes (+ World Bank Kosovo XKX / Channel Islands CHI)
DEFAULT_ISO3_COUNTRY_CODES = frozenset({
    "ABW", "AFG", "AGO", "AIA", "ALA", "ALB", "AND", "ARE", "ARG", "ARM",
    "ASM", "ATA", "ATF", "ATG", "AUS", "AUT", "AZE", "BDI", "BEL", "BEN",
    "BES", "BFA", "BGD", "BGR", "BHR", "BHS", "BIH", "BLM", "BLR", "BLZ",
    "BMU", "BOL", "BRA", "BRB", "BRN", "BTN", "BVT", "BWA", "CAF", "CAN",
    "CCK", "CHE", "CHI", "CHL", "CHN", "CIV", "CMR", "COD", "COG", "COK",
    "COL", "COM", "CPV", "CRI", "CUB", "CUW", "CXR", "CYM", "CYP", "CZE",
    "DEU", "DJI", "DMA", "DNK", "DOM", "DZA", "ECU", "EGY", "ERI", "ESH",
    "ESP", "EST", "ETH", "FIN", "FJI", "FLK", "FRA", "FRO", "FSM", "GAB",
    "GBR", "GEO", "GGY", "GHA", "GIB", "GIN", "GLP", "GMB", "GNB", "GNQ",
    "GRC", "GRD", "GRL", "GTM", "GUF", "GUM", "GUY", "HKG", "HMD", "HND",
    "HRV", "HTI", "HUN", "IDN", "IMN", "IND", "IOT", "IRL", "IRN", "IRQ",
    "ISL", "ISR", "ITA", "JAM", "JEY", "JOR", "JPN", "KAZ", "KEN", "KGZ",
    "KHM", "KIR", "KNA", "KOR", "KWT", "LAO", "LBN", "LBR", "LBY", "LCA",
    "LIE", "LKA", "LSO", "LTU", "LUX", "LVA", "MAC", "MAF", "MAR", "MCO",
    "MDA", "MDG", "MDV", "MEX", "MHL", "MKD", "MLI", "MLT", "MMR", "MNE",
    "MNG", "MNP", "MOZ", "MRT", "MSR", "MTQ", "MUS", "MWI", "MYS", "MYT",
    "NAM", "NCL", "NER", "NFK", "NGA", "NIC", "NIU", "NLD", "NOR", "NPL",
    "NRU", "NZL", "OMN", "PAK", "PAN", "PCN", "PER", "PHL", "PLW", "PNG",
    "POL", "PRI", "PRK", "PRT", "PRY", "PSE", "PYF", "QAT", "REU", "ROU",
    "RUS", "RWA", "SAU", "SDN", "SEN", "SGP", "SGS", "SHN", "SJM", "SLB",
    "SLE", "SLV", "SMR", "SOM", "SPM", "SRB", "SSD", "STP", "SUR", "SVK",
    "SVN", "SWE", "SWZ", "SXM", "SYC", "SYR", "TCA", "TCD", "TGO", "THA",
    "TJK", "TKL", "TKM", "TLS", "TON", "TTO", "TUN", "TUR", "TUV", "TWN",
    "TZA", "UGA", "UKR", "UMI", "URY", "USA", "UZB", "VAT", "VCT", "VEN",
    "VGB", "VIR", "VNM", "VUT", "WLF", "WSM", "XKX", "YEM", "ZAF", "ZMB",
    "ZWE",
})

UNAMBIGUOUS_EXPLICIT_UNIT_MAP = {
    "%": "percentage",
    "percent": "percentage",
    "percentage": "percentage",
    "rate_per_100k": "rate_per_100k",
    "per 100,000": "rate_per_100k",
    "per 100,000 population": "rate_per_100k",
    "rate per 100,000 population": "rate_per_100k",
    "rate per 100,000": "rate_per_100k",
    "per 100k": "rate_per_100k",
    "per 100,000 female population": "rate_per_100k",
    "per 100,000 male population": "rate_per_100k",
    "per 100,000 women": "rate_per_100k",
    "per 100,000 men": "rate_per_100k",
    "count": "count",
    "number": "count",
    "cases": "count",
    "number of cases": "count",
    "index": "index_score",
    "index_score": "index_score",
    "score": "index_score",
}

RATE_100K_EXPLICIT_RE = re.compile(
    r"^(?:rate\s+)?per\s+100(?:,000|k)"
    r"(?:\s+(?:(?:women\s+and\s+men|men\s+and\s+women|girls\s+and\s+boys|both\s+sexes|all\s+sexes|female|male|women|men|girls|boys|adult|total|all)\s*)*"
    r"(?:population|women|men|girls|boys|persons|people|residents|sexes)?"
    r"(?:\s+(?:ages?|aged)\s*(?:\d{1,2}\s*-\s*\d{1,2}|\d{1,2}\s*\+))?)?$",
    re.IGNORECASE,
)
PERCENT_OF_DEMO_RE = re.compile(
    r"^(?:%|percent(?:age)?)\s+of\s+"
    r"(?:(?:ever[- ]partnered|currently[- ]partnered|ever[- ]married|never[- ]married|adolescent|total|all)\s+)*"
    r"(women\s+and\s+men|men\s+and\s+women|girls\s+and\s+boys|boys\s+and\s+girls|females?\s+and\s+males?|males?\s+and\s+females?|both\s+sexes|all\s+sexes|women|female|females|men|male|males|girls|boys|population|respondents|adults|youth)"
    r"(.*)$",
    re.IGNORECASE,
)
AGE_RANGE_RE = re.compile(
    r"(?:\bages?|\baged)\s*(\d{1,2}\s*-\s*\d{1,2}|\d{1,2}\s*\+)(?=$|[\s,;)\].:])",
    re.IGNORECASE,
)
AGE_PAREN_RE = re.compile(r"\(\s*(\d{1,2}\s*-\s*\d{1,2}|\d{1,2}\s*\+)\s*\)")
AGE_YEARS_OLDER_RE = re.compile(
    r"(?:\b(?:ages?|aged)\s+|\b)(\d{1,2})\s+years?\s+(?:of\s+age\s+)?(?:and\s+)?(?:older|over|above)(?=$|[\s,;)\].:])",
    re.IGNORECASE,
)
AGE_PREFIX_OLDER_RE = re.compile(
    r"\b(?:ages?|aged)\s*(\d{1,2})\s+(?:and\s+)?(?:older|over|above)(?=$|[\s,;)\].:])",
    re.IGNORECASE,
)

# Subject-matter phrases where 'female' describes the practice/condition rather than target population sex
SUBJECT_PHRASE_MASK_RE = re.compile(
    r"\b(?:"
    r"female\s+genital\s+mutilation(?:\s*/\s*cutting)?"
    r"|female\s+genital\s+cutting"
    r"|female\s+circumcision"
    r")\b",
    re.IGNORECASE,
)
PAIRED_BOTH_SEXES_RE = re.compile(
    r"\b(?:"
    r"both\s+sexes"
    r"|women\s+and\s+men"
    r"|men\s+and\s+women"
    r"|girls\s+and\s+boys"
    r"|boys\s+and\s+girls"
    r"|females?\s+and\s+males?"
    r"|males?\s+and\s+females?"
    r")\b",
    re.IGNORECASE,
)
ALL_SEXES_RE = re.compile(
    r"\b(?:"
    r"total\s+population"
    r"|all\s+population"
    r"|all\s+sexes"
    r"|all\s+adults"
    r"|all\s+respondents"
    r")\b",
    re.IGNORECASE,
)
FEMALE_CUE_RE = re.compile(r"\b(women|female|females|girls)\b", re.IGNORECASE)
MALE_CUE_RE = re.compile(r"\b(men|male|males|boys)\b", re.IGNORECASE)
PAREN_DENOM_RE = re.compile(r"\((%\s+of\s+[^)]+|per\s+100(?:,000|k)[^)]*)\)", re.IGNORECASE)

UNSPECIFIED_DEMO_MARKERS = frozenset({"", "na", "n/a", "null", "none", "unspecified", "unknown"})

RESTRICTIVE_LICENSE_KEYWORDS = (
    "all rights reserved",
    "proprietary",
    "restricted",
    "non-commercial only",
    "do not redistribute",
)


def _canonicalize_age_token(raw_token: str) -> str | None:
    compact = re.sub(r"\s+", "", raw_token)
    if "-" in compact:
        left, right = compact.split("-", 1)
        if left.isdigit() and right.isdigit():
            a, b = int(left), int(right)
            if 0 <= a < b <= 120:
                return f"{a}-{b}"
        return None
    if compact.endswith("+") and compact[:-1].isdigit():
        a = int(compact[:-1])
        if 0 <= a <= 120:
            return f"{a}+"
    return None


def _extract_age_from_text(cleaned: str) -> tuple[str | None, str | None]:
    found: list[str] = []

    def _add(val: str | None) -> None:
        if val and val not in found:
            found.append(val)

    for m in AGE_RANGE_RE.finditer(cleaned):
        _add(_canonicalize_age_token(m.group(1)))
    for m in AGE_PAREN_RE.finditer(cleaned):
        _add(_canonicalize_age_token(m.group(1)))
    for m in AGE_YEARS_OLDER_RE.finditer(cleaned):
        num = int(m.group(1))
        if 0 <= num <= 120:
            _add(f"{num}+")
    for m in AGE_PREFIX_OLDER_RE.finditer(cleaned):
        num = int(m.group(1))
        if 0 <= num <= 120:
            _add(f"{num}+")

    if len(found) > 1:
        return None, f"Ambiguous multiple age groups {found} in {cleaned!r}"
    return (found[0] if found else None), None


def _extract_sex_from_text(cleaned: str) -> tuple[str | None, str | None]:
    masked = SUBJECT_PHRASE_MASK_RE.sub(" ", cleaned)
    masked_norm = normalize_whitespace(masked)
    if not masked_norm:
        return None, None
    lower = masked_norm.lower()

    has_paired = bool(PAIRED_BOTH_SEXES_RE.search(lower))
    without_paired = normalize_whitespace(PAIRED_BOTH_SEXES_RE.sub(" ", lower)) or ""
    has_all = bool(ALL_SEXES_RE.search(without_paired))
    has_female = bool(FEMALE_CUE_RE.search(without_paired))
    has_male = bool(MALE_CUE_RE.search(without_paired))

    active_claims = int(has_paired) + int(has_all) + int(has_female) + int(has_male)
    if active_claims == 0:
        return None, None
    if active_claims > 1:
        return None, f"Ambiguous or conflicting sex references in {cleaned!r}"
    if has_paired:
        return "Both sexes", None
    if has_all:
        return "All", None
    if has_female:
        return "Female", None
    return "Male", None


def _normalize_explicit_csv_sex(raw: str | None) -> tuple[str | None, str | None]:
    cleaned = normalize_whitespace(raw)
    if cleaned is None:
        return None, None
    low = cleaned.lower()
    if low in UNSPECIFIED_DEMO_MARKERS:
        return None, None
    if low in {"female", "females", "f", "women", "girls"}:
        return "Female", None
    if low in {"male", "males", "m", "men", "boys"}:
        return "Male", None
    if low in {
        "both sexes", "both", "women and men", "men and women",
        "girls and boys", "boys and girls", "female and male", "male and female",
    }:
        return "Both sexes", None
    if low in {"all", "all sexes", "total", "total population", "all population"}:
        return "All", None
    return None, f"Unrecognized CSV sex_scope {cleaned!r} requires human review"


def _normalize_explicit_csv_age(raw: str | None) -> tuple[str | None, str | None]:
    cleaned = normalize_whitespace(raw)
    if cleaned is None:
        return None, None
    low = cleaned.lower()
    if low in UNSPECIFIED_DEMO_MARKERS:
        return None, None
    canonical = _canonicalize_age_token(cleaned)
    if canonical is not None:
        return canonical, None
    extracted, age_err = _extract_age_from_text(cleaned)
    if age_err:
        return None, age_err
    if extracted is not None:
        return extracted, None
    return cleaned, None


def _extract_demographic_cues(text: str | None) -> tuple[str | None, str | None, str | None, str | None]:
    """
    Conservatively extract (sex_scope, age_group, population_denominator, conflict_reason)
    from explicit measurement-unit text or indicator names without guessing.
    Masks subject-matter compounds (such as female genital mutilation) so topic names
    never overwrite target-population sex, and flags conflicting sex/age cues for human review.
    """
    if not text:
        return None, None, None, None

    cleaned = normalize_whitespace(text) or ""
    if not cleaned:
        return None, None, None, None
    lower = cleaned.lower()

    sex_scope, sex_conflict = _extract_sex_from_text(cleaned)
    age_group, age_conflict = _extract_age_from_text(cleaned)

    denominator: str | None = None
    if PERCENT_OF_DEMO_RE.match(cleaned) or RATE_100K_EXPLICIT_RE.match(cleaned):
        denominator = cleaned
    elif "100,000" in lower or "100k" in lower:
        denominator = cleaned
    else:
        paren_match = PAREN_DENOM_RE.search(cleaned)
        if paren_match:
            denominator = normalize_whitespace(paren_match.group(1))

    conflict = sex_conflict or age_conflict
    return sex_scope, age_group, denominator, conflict


def _infer_unambiguous_unit(
    explicit_unit: str | None,
    indicator_name: str | None,
) -> tuple[str | None, str | None, dict[str, str | None]]:
    """
    Map measurement_unit strictly from explicit Metadata.csv units or unambiguous
    parenthetical/rate markers in indicator_name, while extracting preserved
    demographic cues (sex_scope, age_group, population_denominator, demographic_conflict).
    Detects conflicts between explicit unit and indicator_name markers.
    Returns (proposed_unit, conflict_reason, demographics_dict).
    """
    explicit_mapped: str | None = None
    explicit_unrecognized: str | None = None
    if explicit_unit:
        lower = explicit_unit.strip().lower()
        if lower in UNAMBIGUOUS_EXPLICIT_UNIT_MAP:
            explicit_mapped = UNAMBIGUOUS_EXPLICIT_UNIT_MAP[lower]
        elif RATE_100K_EXPLICIT_RE.match(lower):
            explicit_mapped = "rate_per_100k"
        elif PERCENT_OF_DEMO_RE.match(lower):
            explicit_mapped = "percentage"
        else:
            explicit_unrecognized = explicit_unit.strip()

    name_signal: str | None = None
    if indicator_name:
        lower_name = indicator_name.lower()
        if "(%" in lower_name or "(percent" in lower_name or "(% of " in lower_name:
            name_signal = "percentage"
        elif "per 100,000" in lower_name or "per 100k" in lower_name:
            name_signal = "rate_per_100k"

    unit_sex, unit_age, unit_denom, unit_demo_conflict = _extract_demographic_cues(explicit_unit)
    name_sex, name_age, name_denom, name_demo_conflict = _extract_demographic_cues(indicator_name)

    demo_conflicts: list[str] = []
    if unit_demo_conflict:
        demo_conflicts.append(unit_demo_conflict)
    if name_demo_conflict:
        demo_conflicts.append(name_demo_conflict)
    if unit_sex and name_sex and unit_sex != name_sex:
        demo_conflicts.append(
            f"Explicit unit sex_scope {unit_sex!r} conflicts with indicator name sex_scope {name_sex!r}"
        )
    if unit_age and name_age and unit_age != name_age:
        demo_conflicts.append(
            f"Explicit unit age_group {unit_age!r} conflicts with indicator name age_group {name_age!r}"
        )

    demographics: dict[str, str | None] = {
        "sex_scope": None if demo_conflicts else (unit_sex or name_sex),
        "age_group": None if demo_conflicts else (unit_age or name_age),
        "population_denominator": unit_denom or name_denom,
        "demographic_conflict": "; ".join(demo_conflicts) if demo_conflicts else None,
    }

    if explicit_mapped and name_signal and explicit_mapped != name_signal:
        return None, (
            f"Explicit unit {explicit_unit!r} ({explicit_mapped}) conflicts with indicator name unit ({name_signal})"
        ), demographics

    if explicit_mapped is not None:
        return explicit_mapped, None, demographics
    if explicit_unrecognized is not None:
        return explicit_unrecognized, None, demographics
    return name_signal, None, demographics


def _load_approved_indicator_codes(
    approved_indicator_codes: set[str] | list[str] | tuple[str, ...] | str | Path | None,
) -> frozenset[str] | None:
    if approved_indicator_codes is None:
        return None
    if isinstance(approved_indicator_codes, (set, frozenset, list, tuple)):
        codes = {normalize_whitespace(c) for c in approved_indicator_codes if normalize_whitespace(c)}
        return frozenset(codes)

    path = Path(approved_indicator_codes)
    if not path.is_file():
        raise FileNotFoundError(f"Approved indicator allowlist file not found: {path.name}")

    if path.suffix.lower() == ".json":
        payload = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(payload, dict) and isinstance(payload.get("approved_indicator_codes"), list):
            raw_list = payload["approved_indicator_codes"]
        elif isinstance(payload, list):
            raw_list = payload
        else:
            raise ValueError(
                "Approved indicator allowlist JSON must be an array of codes or {\"approved_indicator_codes\": [...]}."
            )
        codes = {normalize_whitespace(item) for item in raw_list if normalize_whitespace(item)}
        return frozenset(codes)

    codes_csv: set[str] = set()
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        for raw in reader:
            norm = {standardize_column_name(k): v for k, v in raw.items() if k}
            code = normalize_whitespace(norm.get("indicator_code") or norm.get("code"))
            if code:
                codes_csv.add(code)
    return frozenset(codes_csv)


def _load_country_classification(
    country_classification: dict[str, str] | str | Path | None,
) -> dict[str, str]:
    table: dict[str, str] = {code: "country" for code in DEFAULT_ISO3_COUNTRY_CODES}
    for code in DEFAULT_WORLD_BANK_AGGREGATE_CODES:
        table[code] = "aggregate"

    if country_classification is None:
        return table

    if isinstance(country_classification, dict):
        for k, v in country_classification.items():
            code = normalize_whitespace(k)
            cls = normalize_whitespace(v)
            if code and cls and cls.lower() in {"country", "aggregate"}:
                table[code.upper()] = cls.lower()
        return table

    path = Path(country_classification)
    if not path.is_file():
        raise FileNotFoundError(f"Country classification file not found: {path.name}")

    if path.suffix.lower() == ".json":
        payload = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(payload, dict):
            for k, v in payload.items():
                code = normalize_whitespace(k)
                cls = normalize_whitespace(v)
                if code and cls and cls.lower() in {"country", "aggregate"}:
                    table[code.upper()] = cls.lower()
        elif isinstance(payload, list):
            for item in payload:
                if not isinstance(item, dict):
                    continue
                code = normalize_whitespace(item.get("country_code") or item.get("code"))
                cls = normalize_whitespace(item.get("classification") or item.get("type"))
                if code and cls and cls.lower() in {"country", "aggregate"}:
                    table[code.upper()] = cls.lower()
        return table

    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        for raw in reader:
            norm = {standardize_column_name(k): v for k, v in raw.items() if k}
            code = normalize_whitespace(norm.get("country_code") or norm.get("code"))
            cls = normalize_whitespace(norm.get("classification") or norm.get("type"))
            if code and cls and cls.lower() in {"country", "aggregate"}:
                table[code.upper()] = cls.lower()

    return table


def _load_indicator_manifest(
    manifest: dict[str, dict[str, Any]] | str | Path | None,
) -> dict[str, dict[str, Any]]:
    if manifest is None:
        return {}
    if isinstance(manifest, dict):
        return {str(k).strip(): dict(v) for k, v in manifest.items()}
    path = Path(manifest)
    if not path.is_file():
        raise FileNotFoundError(f"Indicator manifest file not found: {path.name}")
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise ValueError("Indicator manifest JSON must be an object keyed by indicator_code.")
    return {str(k).strip(): dict(v) for k, v in payload.items() if isinstance(v, dict)}


def _load_world_bank_metadata(
    metadata_path: str | Path | None,
) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]], list[str]]:
    notes: list[str] = []
    conflicts: list[dict[str, Any]] = []
    if metadata_path is None:
        notes.append("No Metadata.csv path supplied; indicator definitions and units cannot be treated as verified.")
        return {}, conflicts, notes

    path = Path(metadata_path)
    if not path.is_file():
        raise FileNotFoundError(f"Metadata file not found: {path.name}")

    cols, rows, _ = extract_csv_records(path)
    std_map = {c: standardize_column_name(c) for c in cols}
    meta_by_code: dict[str, dict[str, Any]] = {}

    for row in rows:
        norm_row = {std_map[k]: v for k, v in row.items()}
        code = normalize_whitespace(
            norm_row.get("indicator_code") or norm_row.get("code") or norm_row.get("series_code")
        )
        if not code:
            continue

        entry = {
            "indicator_name": normalize_whitespace(
                norm_row.get("indicator_name") or norm_row.get("series_name")
            ),
            "indicator_definition": normalize_whitespace(
                norm_row.get("long_definition")
                or norm_row.get("short_definition")
                or norm_row.get("definition")
                or norm_row.get("source_note")
            ),
            "explicit_unit": normalize_whitespace(
                norm_row.get("unit_of_measure") or norm_row.get("measurement_unit") or norm_row.get("unit")
            ),
            "source_note": normalize_whitespace(norm_row.get("source") or norm_row.get("source_organization")),
            "license_type": normalize_whitespace(norm_row.get("license_type") or norm_row.get("license")),
            "has_conflict": False,
            "conflict_reason": None,
        }

        if code in meta_by_code:
            prev = meta_by_code[code]
            differing_fields = [
                f
                for f in ("explicit_unit", "indicator_name", "indicator_definition", "license_type")
                if prev.get(f) != entry.get(f)
            ]
            if differing_fields:
                reason = f"Duplicate Metadata.csv rows for {code} have conflicting values in {differing_fields}"
                prev["has_conflict"] = True
                prev["conflict_reason"] = reason
                conflicts.append({"indicator_code": code, "differing_fields": differing_fields, "reason": reason})
            continue

        meta_by_code[code] = entry

    return meta_by_code, conflicts, notes


def run_world_bank_gbv_dry_run(
    violence_csv_path: str | Path,
    metadata_csv_path: str | Path | None = None,
    contextual_csv_path: str | Path | None = None,
    *,
    approved_indicator_codes: set[str] | list[str] | tuple[str, ...] | str | Path | None = None,
    country_classification: dict[str, str] | str | Path | None = None,
    approved_indicator_manifest: dict[str, dict[str, Any]] | str | Path | None = None,
    human_source_verified: bool = False,
    license_verified: bool = False,
    verification_date_iso: str | None = None,
    include_regional_aggregates: bool = False,
) -> tuple[EtlRunReport, dict[str, Any]]:
    """
    Finalized dry-run adapter for World Bank GBV Statistics (Dataset A).
    - Supports exact-code relevance allowlist (excluding out-of-scope indicators as policy exclusions).
    - Maps explicit, unambiguous rate_per_100k and demographic percentage units while preserving
      population denominator, age_group, and sex_scope.
    - Routes unsupported/missing units to awaiting_human_review rather than data-quality rejection.
    - Permanently rejects Contextual_Indicators.csv and never executes PostgreSQL writes.
    """
    started_dt = datetime.now(timezone.utc)
    t0 = time.perf_counter()

    if contextual_csv_path is not None:
        raise ValueError(
            "Contextual_Indicators.csv processing is prohibited in the World Bank GBV adapter."
        )

    v_path = Path(violence_csv_path)
    raw_cols, raw_rows, engine = extract_csv_records(v_path)
    std_map = {c: standardize_column_name(c) for c in raw_cols}

    missing_counts = compute_missing_value_counts(raw_cols, raw_rows)
    exact_dups = count_exact_duplicate_rows(raw_cols, raw_rows)

    metadata_by_code, metadata_conflicts, meta_notes = _load_world_bank_metadata(metadata_csv_path)
    geo_lookup = _load_country_classification(country_classification)
    indicator_manifest = _load_indicator_manifest(approved_indicator_manifest)
    allowlist_codes = _load_approved_indicator_codes(approved_indicator_codes)

    failure_categories: dict[str, int] = {}
    rejected_samples: list[RejectedRecordSummary] = []
    unit_freq: dict[tuple[str, str, str, str | None, str, str | None, str | None], int] = {}
    unclassified_geos: set[tuple[str, str]] = set()

    def record_issue(reason: str, row_idx: int, detail: str) -> None:
        failure_categories[reason] = failure_categories.get(reason, 0) + 1
        if len(rejected_samples) < 25:
            rejected_samples.append(
                RejectedRecordSummary(
                    reason=reason,
                    row_reference=f"row_{row_idx + 2}",
                    details=detail,
                )
            )

    verified_source = {
        "organization_name": "World Bank Gender Data Portal",
        "publication_title": "World Bank Gender-Based Violence Indicators (violence.csv)",
        "source_url": WORLD_BANK_SOURCE_URL,
        "domain": "gbv_statistics",
        "verification_status": "verified" if (human_source_verified and license_verified) else "unverified",
        "last_verified_at": verification_date_iso if (human_source_verified and license_verified) else None,
        "is_synthetic_placeholder": False,
    }
    source_valid, source_errors = validate_verified_source_record(verified_source)
    source_gate_passed = source_valid and verified_source["verification_status"] == "verified"

    structural_indicators: dict[str, dict[str, Any]] = {}
    structural_statistics: list[dict[str, Any]] = []
    staging_rows: list[dict[str, Any]] = []
    indicator_units_seen: dict[str, str] = {}
    seen_natural_keys: set[tuple[Any, ...]] = set()
    natural_key_duplicates = 0

    records_extracted = len(raw_rows)
    records_structurally_valid = 0
    records_rejected_dq = 0
    records_excluded_policy = 0
    records_awaiting_review = 0

    for idx, raw_row in enumerate(raw_rows):
        row = {std_map[k]: v for k, v in raw_row.items()}
        ind_name = normalize_whitespace(row.get("indicator_name"))
        ind_code = normalize_whitespace(row.get("indicator_code"))
        country_name = normalize_whitespace(row.get("country_name"))
        country_code = normalize_whitespace(row.get("country_code"))
        raw_year = row.get("year")
        raw_value = row.get("value")
        row_age_raw = normalize_whitespace(row.get("age_group") or row.get("age"))
        row_sex_raw = normalize_whitespace(row.get("sex_scope") or row.get("sex"))
        row_age, row_age_err = _normalize_explicit_csv_age(row_age_raw)
        row_sex, row_sex_err = _normalize_explicit_csv_sex(row_sex_raw)

        meta = metadata_by_code.get(ind_code or "", {})
        explicit_unit = meta.get("explicit_unit")
        proposed_unit, unit_conflict, demographics = _infer_unambiguous_unit(explicit_unit, ind_name)

        row_demo_conflicts: list[str] = []
        if demographics.get("demographic_conflict"):
            row_demo_conflicts.append(str(demographics["demographic_conflict"]))
        if row_sex_err:
            row_demo_conflicts.append(row_sex_err)
        if row_age_err:
            row_demo_conflicts.append(row_age_err)
        if row_sex and demographics.get("sex_scope") and row_sex != demographics["sex_scope"]:
            row_demo_conflicts.append(
                f"CSV sex_scope {row_sex!r} conflicts with indicator metadata sex_scope {demographics['sex_scope']!r}"
            )
        if row_age and demographics.get("age_group") and row_age != demographics["age_group"]:
            row_demo_conflicts.append(
                f"CSV age_group {row_age!r} conflicts with indicator metadata age_group {demographics['age_group']!r}"
            )
        demographic_conflict_msg = "; ".join(row_demo_conflicts) if row_demo_conflicts else None

        if unit_conflict or meta.get("has_conflict"):
            mapping_status = "conflicting_metadata"
        elif proposed_unit is None:
            mapping_status = "missing_unit"
        elif proposed_unit in {"percentage", "rate_per_100k", "count", "index_score"}:
            mapping_status = "ambiguous_demographics" if demographic_conflict_msg else "mapped"
        else:
            mapping_status = "unsupported_unit"

        uf_key = (
            explicit_unit or "(missing)",
            ind_code or "(missing)",
            ind_name or "(missing)",
            proposed_unit if mapping_status == "mapped" else None,
            mapping_status,
            None if demographic_conflict_msg else (row_sex or demographics.get("sex_scope")),
            None if demographic_conflict_msg else (row_age or demographics.get("age_group")),
        )
        unit_freq[uf_key] = unit_freq.get(uf_key, 0) + 1

        # 1. Identity & completeness
        if not ind_code or len(ind_code) < 2 or not ind_name or len(ind_name) < 2:
            records_rejected_dq += 1
            record_issue("missing_indicator_identity", idx, "Missing Indicator Code or Indicator Name")
            continue

        if not country_name or len(country_name) < 2:
            records_rejected_dq += 1
            record_issue("missing_country_or_region", idx, "Missing Country Name")
            continue

        # 2. Indicator relevance filtering (policy exclusion, not invalid data)
        if allowlist_codes is not None and ind_code not in allowlist_codes:
            records_excluded_policy += 1
            record_issue(
                "indicator_excluded_by_relevance_policy",
                idx,
                f"Indicator {ind_code} is outside the approved GBV indicator allowlist",
            )
            continue

        # 3. Authoritative country vs. aggregate classification
        code_upper = country_code.upper() if country_code else ""
        geo_class = geo_lookup.get(code_upper) if code_upper else None
        if geo_class is None:
            unclassified_geos.add((code_upper or "(missing)", country_name))
            records_awaiting_review += 1
            record_issue(
                "unclassified_geography_requires_review",
                idx,
                f"Country Code {country_code!r} is not present in authoritative classification lookup",
            )
            continue
        if geo_class == "aggregate" and not include_regional_aggregates:
            records_excluded_policy += 1
            record_issue(
                "regional_aggregate_excluded",
                idx,
                f"Aggregate code {code_upper} excluded by policy",
            )
            continue

        # 4. Conflicting metadata & ambiguous demographic check
        if meta.get("has_conflict"):
            records_awaiting_review += 1
            record_issue(
                "conflicting_indicator_metadata",
                idx,
                str(meta.get("conflict_reason") or f"Conflicting Metadata.csv rows for {ind_code}"),
            )
            continue
        if unit_conflict:
            records_awaiting_review += 1
            record_issue("conflicting_indicator_unit_metadata", idx, unit_conflict)
            continue
        if demographic_conflict_msg:
            records_awaiting_review += 1
            record_issue(
                "ambiguous_demographic_metadata_requires_review",
                idx,
                f"Indicator {ind_code}: {demographic_conflict_msg}",
            )
            continue

        # 5. Measurement unit check — distinguish unmapped/missing units awaiting review from invalid data
        unit_ok, unit_val, unit_err = validate_measurement_unit(proposed_unit)
        if not unit_ok or unit_val is None:
            records_awaiting_review += 1
            reason_code = (
                "missing_measurement_unit_requires_review"
                if unit_err == "missing_measurement_unit"
                else "unsupported_measurement_unit_requires_review"
            )
            record_issue(
                reason_code,
                idx,
                f"Indicator {ind_code} unit {explicit_unit!r} requires human mapping review",
            )
            continue

        if ind_code in indicator_units_seen and indicator_units_seen[ind_code] != unit_val:
            records_rejected_dq += 1
            record_issue(
                "inconsistent_indicator_measurement_unit",
                idx,
                f"Indicator {ind_code} unit changed from {indicator_units_seen[ind_code]} to {unit_val}",
            )
            continue
        indicator_units_seen[ind_code] = unit_val

        # 6. Reporting year check (genuine data-quality rejection)
        year_ok, year_val, year_err = validate_reporting_year(raw_year)
        if not year_ok or year_val is None:
            records_rejected_dq += 1
            record_issue(year_err or "invalid_reporting_year", idx, f"Year={raw_year!r}")
            continue

        # 7. Real metadata definition check (never generated fallback)
        definition = meta.get("indicator_definition")
        if not definition or len(definition) < 10:
            records_awaiting_review += 1
            record_issue(
                "missing_indicator_definition_requires_review",
                idx,
                f"Indicator {ind_code} lacks verified Metadata.csv definition (fallback generation disallowed)",
            )
            continue

        # 8. Metric value check (genuine data-quality rejection)
        val_ok, metric_val, val_err = validate_gbv_metric_value(raw_value, unit_val)
        if not val_ok or metric_val is None:
            records_rejected_dq += 1
            record_issue(val_err or "invalid_metric_value", idx, f"Value={raw_value!r}")
            continue

        # 9. Demographic preservation (prefer explicit CSV columns, fallback to unambiguous unit/indicator cues)
        preserved_age = row_age or demographics.get("age_group")
        preserved_sex = row_sex or demographics.get("sex_scope")

        # 10. Strict PostgreSQL schema & length validation (zero silent truncation)
        indicator_row = {
            "indicator_code": ind_code,
            "indicator_name": ind_name,
            "indicator_definition": definition,
            "measurement_unit": unit_val,
        }
        ind_ok, ind_errs = validate_gbv_indicator_record(indicator_row)
        if not ind_ok:
            records_rejected_dq += 1
            record_issue(ind_errs[0], idx, f"Indicator schema validation failed: {', '.join(ind_errs)}")
            continue

        stat_row = {
            "indicator_code": ind_code,
            "source_url": WORLD_BANK_SOURCE_URL,
            "region_or_country": country_name,
            "reporting_year": year_val,
            "age_group": preserved_age,
            "sex_scope": preserved_sex,
            "metric_value": metric_val,
            "is_synthetic_data": False,
        }
        stat_ok, stat_errs = validate_gbv_statistic_record(stat_row, unit_val)
        if not stat_ok:
            records_rejected_dq += 1
            record_issue(stat_errs[0], idx, f"Statistic schema validation failed: {', '.join(stat_errs)}")
            continue

        # 11. Natural key duplicate check
        natural_key = (
            ind_code,
            country_name,
            year_val,
            preserved_age,
            preserved_sex,
            WORLD_BANK_SOURCE_URL,
            False,
        )
        if natural_key in seen_natural_keys:
            natural_key_duplicates += 1
            records_rejected_dq += 1
            record_issue(
                "duplicate_observation",
                idx,
                f"Duplicate observation for {ind_code}/{country_name}/{year_val}",
            )
            continue
        seen_natural_keys.add(natural_key)

        records_structurally_valid += 1

        # 12. Indicator-level & source-level license/authenticity gate
        license_raw = (meta.get("license_type") or "").lower()
        if any(kw in license_raw for kw in RESTRICTIVE_LICENSE_KEYWORDS):
            records_excluded_policy += 1
            record_issue(
                "license_restricted_excluded",
                idx,
                f"Indicator {ind_code} has restrictive license {meta.get('license_type')!r}",
            )
            continue

        ind_manifest_entry = indicator_manifest.get(ind_code)
        if approved_indicator_manifest is not None:
            ind_verified = bool(
                ind_manifest_entry
                and ind_manifest_entry.get("source_verified") is True
                and ind_manifest_entry.get("license_verified") is True
            )
            if not (source_gate_passed and ind_verified):
                records_awaiting_review += 1
                record_issue(
                    "indicator_licensing_or_verification_pending",
                    idx,
                    f"Indicator {ind_code} is awaiting indicator-level verification/licensing approval",
                )
                continue
        elif not source_gate_passed:
            records_awaiting_review += 1
            record_issue(
                "awaiting_source_or_license_verification",
                idx,
                f"Observation for {ind_code} is awaiting source authenticity and license verification",
            )
            continue

        if ind_code not in structural_indicators:
            structural_indicators[ind_code] = indicator_row
        structural_statistics.append(stat_row)
        staging_rows.append({
            "indicator_code": ind_code,
            "country_code": code_upper,
            "geography_classification": geo_class,
            "original_measurement_unit": explicit_unit,
            "population_denominator": demographics.get("population_denominator"),
            "preserved_age_group": preserved_age,
            "preserved_sex_scope": preserved_sex,
            "license_type": meta.get("license_type"),
            "source_methodology": "survey_or_world_bank_compiled_gbv_indicator",
        })

    records_prepared = len(structural_statistics)
    unit_freq_report = [
        {
            "original_unit": k[0],
            "indicator_code": k[1],
            "indicator_name": k[2],
            "proposed_mapping": k[3],
            "mapping_status": k[4],
            "extracted_sex_scope": k[5],
            "extracted_age_group": k[6],
            "observation_count": count,
        }
        for k, count in sorted(unit_freq.items(), key=lambda item: (-item[1], item[0][1]))
    ]

    bundle_gate_passed = source_gate_passed and records_prepared > 0
    db_payload = {
        "verified_sources": [verified_source] if bundle_gate_passed else [],
        "gbv_indicators": list(structural_indicators.values()) if bundle_gate_passed else [],
        "gbv_statistics": structural_statistics if bundle_gate_passed else [],
    }
    staging_metadata = {
        "source_methodology": "survey_or_world_bank_compiled_gbv_indicator",
        "approved_indicator_codes": sorted(allowlist_codes) if allowlist_codes is not None else None,
        "measurement_unit_frequency_report": unit_freq_report,
        "metadata_conflicts": metadata_conflicts,
        "unclassified_geographies": [
            {"country_code": c, "country_name": n} for c, n in sorted(unclassified_geos)
        ],
        "row_staging_attributes": staging_rows,
    }

    outstanding_reviews = list(meta_notes)
    if allowlist_codes is None:
        outstanding_reviews.append(
            f"No --approved-indicators allowlist supplied; all dataset indicators were profiled. For controlled loading, filter to verified GBV codes (e.g., {sorted(DEFAULT_PRIORITY_GBV_INDICATOR_CODES)})."
        )
    if not human_source_verified or not license_verified:
        outstanding_reviews.append(
            "Human source authenticity and licensing verification required before setting verified_sources.verification_status='verified' and populating db_payload."
        )
    if metadata_conflicts:
        outstanding_reviews.append(
            f"{len(metadata_conflicts)} indicator(s) have conflicting Metadata.csv definitions/units requiring human resolution."
        )
    if failure_categories.get("ambiguous_demographic_metadata_requires_review", 0) > 0:
        outstanding_reviews.append(
            "Indicators with ambiguous or conflicting sex/age cues were held in awaiting_human_review for manual verification rather than guessing."
        )
    if failure_categories.get("unsupported_measurement_unit_requires_review", 0) > 0:
        outstanding_reviews.append(
            "Indicators with unmapped non-standard units were held in awaiting_human_review for manual classification."
        )
    if failure_categories.get("missing_indicator_definition_requires_review", 0) > 0:
        outstanding_reviews.append(
            "Indicators missing real Metadata.csv definitions were held for human review (synthetic fallback definitions disabled)."
        )
    if unclassified_geos:
        outstanding_reviews.append(
            f"{len(unclassified_geos)} geography code(s) were not found in the authoritative classification lookup and require review."
        )

    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
    completed_dt = datetime.now(timezone.utc)

    total_not_prepared = records_rejected_dq + records_excluded_policy + records_awaiting_review
    local_status = "success" if total_not_prepared == 0 else "partial"
    if records_extracted == 0:
        local_status = "success"

    report = EtlRunReport(
        dataset_name="world_bank_gbv_statistics",
        pipeline_name="world_bank_gbv_dry_run",
        source_file=v_path.name,
        source_format="csv",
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
            "natural_key_duplicates": natural_key_duplicates,
        },
        validation_failure_categories=failure_categories,
        processing_duration_ms=duration_ms,
        etl_status=local_status,
        verification_status="verified" if bundle_gate_passed else "awaiting_human_verification",
        started_at=started_dt.isoformat(),
        completed_at=completed_dt.isoformat(),
        lineage={
            "violence_csv": v_path.name,
            "metadata_csv": Path(metadata_csv_path).name if metadata_csv_path else None,
            "contextual_indicators_supported": False,
            "approved_indicator_codes": sorted(allowlist_codes) if allowlist_codes is not None else None,
            "priority_gbv_indicator_codes": sorted(DEFAULT_PRIORITY_GBV_INDICATOR_CODES),
            "source_methodology": "survey_or_world_bank_compiled_gbv_indicator",
            "measurement_unit_frequency_summary": unit_freq_report,
            "metadata_conflicts_count": len(metadata_conflicts),
            "unclassified_geographies_count": len(unclassified_geos),
        },
        schema_incompatibilities=[
            item
            for item in [
                None
                if not source_errors
                else f"verified_sources validation errors: {', '.join(source_errors)}",
                "fn_validate_gbv_statistics blocks inserting non-synthetic gbv_statistics while verified_sources.verification_status <> 'verified'.",
            ]
            if item is not None
        ],
        outstanding_human_reviews=outstanding_reviews,
        rejected_samples=rejected_samples,
        prepared_preview_counts={
            "verified_sources": len(db_payload["verified_sources"]),
            "gbv_indicators": len(db_payload["gbv_indicators"]),
            "gbv_statistics": len(db_payload["gbv_statistics"]),
        },
    )

    prepared_bundle = {
        "db_payload": db_payload,
        "staging_metadata": staging_metadata,
        "verified_sources": db_payload["verified_sources"],
        "gbv_indicators": db_payload["gbv_indicators"],
        "gbv_statistics": db_payload["gbv_statistics"],
    }
    return report, prepared_bundle
