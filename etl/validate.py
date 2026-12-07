from __future__ import annotations

import ipaddress
import re
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse

from etl.models import (
    ALLOWED_ETL_FORMATS_IN_POSTGRES,
    ALLOWED_ETL_STATUSES_IN_POSTGRES,
    ALLOWED_ETL_TARGET_STORES_IN_POSTGRES,
    ALLOWED_MEASUREMENT_UNITS,
    ALLOWED_SOURCE_DOMAINS,
    ALLOWED_VERIFICATION_STATUSES,
    COLLECTION_CATEGORIES,
    EXCLUDED_FIRESTORE_DOC_IDS,
    MAX_FUTURE_CLOCK_SKEW_SECONDS,
    MAX_REPORTING_YEAR,
    MIN_REPORTING_YEAR,
    PG_MAX_LEN,
)
from etl.transform import normalize_whitespace, parse_float, parse_int

LANGUAGE_RE = re.compile(r"^[a-z]{2}(?:-[a-z0-9]{2,8})?$")
PHONE_RE = re.compile(r"^[+0-9 ()-]{3,30}$")
TEXT_LINE_RE = re.compile(r"^[A-Za-z0-9 +()/-]{3,60}$")

DISALLOWED_HOSTNAMES = frozenset({
    "example.test",
    "example.com",
    "example.org",
    "example.net",
    "localhost",
    "127.0.0.1",
    "0.0.0.0",
    "::1",
})

PLACEHOLDER_TEXT_VALUES = frozenset({
    "tbd",
    "n/a",
    "na",
    "none",
    "unknown",
    "test",
    "example",
    "placeholder",
    "sample",
    "demo",
})


def is_valid_https_source_url(raw: Any) -> bool:
    if not isinstance(raw, str):
        return False
    trimmed = raw.strip()
    if not trimmed or len(trimmed) > 1000:
        return False
    try:
        parsed = urlparse(trimmed)
    except ValueError:
        return False

    if parsed.scheme.lower() != "https":
        return False
    if parsed.username or parsed.password:
        return False

    host = (parsed.hostname or "").lower()
    if not host or "." not in host:
        return False

    try:
        ipaddress.ip_address(host)
        return False
    except ValueError:
        pass

    if (
        host in DISALLOWED_HOSTNAMES
        or host.endswith(".test")
        or host.endswith(".local")
        or host.endswith(".localhost")
        or host.endswith(".example")
    ):
        return False

    return True


def parse_iso_timestamp(value: Any) -> datetime | None:
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    if not isinstance(value, str):
        return None
    trimmed = value.strip()
    if not trimmed:
        return None
    normalized = trimmed[:-1] + "+00:00" if trimmed.endswith("Z") else trimmed
    try:
        dt = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def validate_reporting_year(raw_year: Any) -> tuple[bool, int | None, str | None]:
    year = parse_int(raw_year)
    if year is None:
        return False, None, "invalid_reporting_year"
    if year < MIN_REPORTING_YEAR or year > MAX_REPORTING_YEAR:
        return False, None, "reporting_year_out_of_range"
    return True, year, None


def validate_measurement_unit(raw_unit: Any) -> tuple[bool, str | None, str | None]:
    unit = normalize_whitespace(raw_unit)
    if unit is None:
        return False, None, "missing_measurement_unit"
    lowered = unit.lower()
    if lowered not in ALLOWED_MEASUREMENT_UNITS:
        return False, None, "unsupported_measurement_unit"
    return True, lowered, None


def validate_gbv_metric_value(
    raw_value: Any,
    measurement_unit: str,
) -> tuple[bool, float | None, str | None]:
    val = parse_float(raw_value)
    if val is None:
        return False, None, "missing_or_invalid_numeric_value"
    if val < 0:
        return False, None, "negative_metric_value"
    if measurement_unit == "percentage" and val > 100.0:
        return False, None, "percentage_exceeds_100"
    return True, round(val, 4), None


def validate_postgres_text_length(
    value: str | None,
    schema_key: str,
    *,
    min_len: int = 1,
    nullable: bool = False,
) -> tuple[bool, str | None]:
    if value is None:
        return (True, None) if nullable else (False, f"missing_{schema_key}")
    trimmed = value.strip()
    if len(trimmed) < min_len:
        return False, f"too_short_{schema_key}"
    max_len = PG_MAX_LEN[schema_key]
    if len(trimmed) > max_len:
        return False, f"exceeds_postgres_column_length_{schema_key}"
    return True, None


def validate_verified_source_record(record: dict[str, Any]) -> tuple[bool, list[str]]:
    errors: list[str] = []
    expected_keys = {
        "organization_name",
        "publication_title",
        "source_url",
        "domain",
        "verification_status",
        "last_verified_at",
        "is_synthetic_placeholder",
    }
    extra_keys = set(record.keys()) - expected_keys
    if extra_keys:
        errors.append(f"unexpected_columns:{','.join(sorted(extra_keys))}")

    org = normalize_whitespace(record.get("organization_name"))
    title = normalize_whitespace(record.get("publication_title"))
    url = normalize_whitespace(record.get("source_url"))
    domain = normalize_whitespace(record.get("domain"))
    status = normalize_whitespace(record.get("verification_status"))
    is_synth = record.get("is_synthetic_placeholder")
    last_verified_at = record.get("last_verified_at")

    ok_org, err_org = validate_postgres_text_length(org, "verified_sources.organization_name", min_len=2)
    if not ok_org and err_org:
        errors.append(err_org)

    ok_title, err_title = validate_postgres_text_length(title, "verified_sources.publication_title", min_len=2)
    if not ok_title and err_title:
        errors.append(err_title)

    if not url or not is_valid_https_source_url(url):
        errors.append("invalid_or_untrusted_source_url")
    if not domain or domain not in ALLOWED_SOURCE_DOMAINS:
        errors.append("invalid_source_domain")
    if not status or status not in ALLOWED_VERIFICATION_STATUSES:
        errors.append("invalid_source_verification_status")
    if not isinstance(is_synth, bool):
        errors.append("invalid_source_synthetic_flag")
    if status == "verified":
        if is_synth is True:
            errors.append("synthetic_source_cannot_be_verified")
        if last_verified_at is None:
            errors.append("verified_source_missing_last_verified_at")
    return len(errors) == 0, errors


def validate_gbv_indicator_record(record: dict[str, Any]) -> tuple[bool, list[str]]:
    errors: list[str] = []
    expected_keys = {
        "indicator_code",
        "indicator_name",
        "indicator_definition",
        "measurement_unit",
    }
    extra_keys = set(record.keys()) - expected_keys
    if extra_keys:
        errors.append(f"unexpected_columns:{','.join(sorted(extra_keys))}")

    ok_code, err_code = validate_postgres_text_length(
        normalize_whitespace(record.get("indicator_code")),
        "gbv_indicators.indicator_code",
        min_len=2,
    )
    if not ok_code and err_code:
        errors.append(err_code)

    ok_name, err_name = validate_postgres_text_length(
        normalize_whitespace(record.get("indicator_name")),
        "gbv_indicators.indicator_name",
        min_len=2,
    )
    if not ok_name and err_name:
        errors.append(err_name)

    definition = normalize_whitespace(record.get("indicator_definition"))
    if not definition or len(definition) < 10:
        errors.append("indicator_definition_too_short")

    unit_ok, _, unit_err = validate_measurement_unit(record.get("measurement_unit"))
    if not unit_ok and unit_err:
        errors.append(unit_err)

    return len(errors) == 0, errors


def validate_gbv_statistic_record(
    record: dict[str, Any],
    measurement_unit: str,
) -> tuple[bool, list[str]]:
    errors: list[str] = []
    expected_keys = {
        "indicator_code",
        "source_url",
        "region_or_country",
        "reporting_year",
        "age_group",
        "sex_scope",
        "metric_value",
        "is_synthetic_data",
    }
    extra_keys = set(record.keys()) - expected_keys
    if extra_keys:
        errors.append(f"unexpected_columns:{','.join(sorted(extra_keys))}")

    ok_reg, err_reg = validate_postgres_text_length(
        normalize_whitespace(record.get("region_or_country")),
        "gbv_statistics.region_or_country",
        min_len=2,
    )
    if not ok_reg and err_reg:
        errors.append(err_reg)

    ok_age, err_age = validate_postgres_text_length(
        normalize_whitespace(record.get("age_group")),
        "gbv_statistics.age_group",
        min_len=1,
        nullable=True,
    )
    if not ok_age and err_age:
        errors.append(err_age)

    ok_sex, err_sex = validate_postgres_text_length(
        normalize_whitespace(record.get("sex_scope")),
        "gbv_statistics.sex_scope",
        min_len=1,
        nullable=True,
    )
    if not ok_sex and err_sex:
        errors.append(err_sex)

    year_ok, _, year_err = validate_reporting_year(record.get("reporting_year"))
    if not year_ok and year_err:
        errors.append(year_err)

    val_ok, _, val_err = validate_gbv_metric_value(record.get("metric_value"), measurement_unit)
    if not val_ok and val_err:
        errors.append(val_err)

    if not isinstance(record.get("is_synthetic_data"), bool):
        errors.append("invalid_is_synthetic_data")

    return len(errors) == 0, errors


def validate_etl_log_record(record: dict[str, Any]) -> tuple[bool, list[str]]:
    """
    Validate all public.etl_logs constraints from database/schema.sql before
    marking any ETL log payload PostgreSQL-compatible.
    """
    errors: list[str] = []

    ok_pipe, err_pipe = validate_postgres_text_length(
        normalize_whitespace(record.get("pipeline_name")),
        "etl_logs.pipeline_name",
        min_len=2,
    )
    if not ok_pipe and err_pipe:
        errors.append(err_pipe)

    ok_file, err_file = validate_postgres_text_length(
        normalize_whitespace(record.get("source_file")),
        "etl_logs.source_file",
        min_len=1,
    )
    if not ok_file and err_file:
        errors.append(err_file)

    fmt = record.get("source_format")
    if fmt not in ALLOWED_ETL_FORMATS_IN_POSTGRES:
        errors.append("chk_etl_logs_source_format_violation")

    target_store = record.get("target_store")
    if target_store not in ALLOWED_ETL_TARGET_STORES_IN_POSTGRES:
        errors.append("chk_etl_logs_target_store_violation")

    status = record.get("status")
    if status not in ALLOWED_ETL_STATUSES_IN_POSTGRES:
        errors.append("chk_etl_logs_status_violation")

    r_read = record.get("records_read")
    r_valid = record.get("records_valid")
    r_loaded = record.get("records_loaded")
    r_rejected = record.get("records_rejected")
    duration = record.get("processing_duration_ms")

    counts = (r_read, r_valid, r_loaded, r_rejected)
    if not all(isinstance(c, int) and not isinstance(c, bool) and c >= 0 for c in counts):
        errors.append("chk_etl_logs_non_negative_counts_violation")
    else:
        if r_valid + r_rejected > r_read or r_loaded > r_valid:
            errors.append("chk_etl_logs_count_bounds_violation")
        if status == "partial" and (r_valid + r_rejected != r_read):
            errors.append("chk_etl_logs_completion_counts_partial_violation")
        if status == "success" and (r_valid + r_rejected != r_read or r_loaded != r_valid):
            errors.append("chk_etl_logs_completion_counts_success_violation")

    started_dt = parse_iso_timestamp(record.get("started_at"))
    completed_dt = parse_iso_timestamp(record.get("completed_at"))
    if status == "running":
        if completed_dt is not None or duration is not None:
            errors.append("chk_etl_logs_lifecycle_running_violation")
    elif status in {"success", "partial", "failed"}:
        if (
            started_dt is None
            or completed_dt is None
            or completed_dt < started_dt
            or not isinstance(duration, int)
            or isinstance(duration, bool)
            or duration < 0
        ):
            errors.append("chk_etl_logs_lifecycle_finished_violation")

    return len(errors) == 0, errors


def is_valid_helpline_phone(raw: Any) -> bool:
    text = normalize_whitespace(raw)
    if not text or not PHONE_RE.match(text):
        return False
    digits = re.sub(r"\D", "", text)
    if len(digits) < 3 or len(digits) > 20:
        return False
    if re.match(r"^1?55501\d{2}$", digits) or re.match(r"^0+$", digits):
        return False
    return True


def is_valid_helpline_text_line(raw: Any) -> bool:
    text = normalize_whitespace(raw)
    if not text or not TEXT_LINE_RE.match(text):
        return False
    lower = text.lower()
    if (
        "http" in lower
        or "www." in lower
        or lower in PLACEHOLDER_TEXT_VALUES
        or "example" in lower
        or "placeholder" in lower
    ):
        return False
    digits = re.sub(r"\D", "", text)
    if len(digits) < 3 or len(digits) > 20:
        return False
    if re.match(r"^1?55501\d{2}$", digits) or re.match(r"^0+$", digits):
        return False
    return True


def _validate_string_array(
    raw: Any,
    min_items: int,
    max_items: int,
    max_item_len: int,
) -> list[str] | None:
    if not isinstance(raw, list) or len(raw) < min_items or len(raw) > max_items:
        return None
    out: list[str] = []
    for item in raw:
        if not isinstance(item, str):
            return None
        trimmed = item.strip()
        if not trimmed or len(trimmed) > max_item_len:
            return None
        out.append(trimmed)
    return out


def validate_firestore_candidate_structure(
    collection: str,
    doc_id: str | None,
    raw_doc: Any,
    now_utc: datetime | None = None,
) -> tuple[bool, str | None]:
    """
    Stage 1 Technical Data Validation for Firestore candidate documents.
    Checks policy exclusions (demo_awareness_001, is_synthetic=True) and all
    required/optional schema fields, URLs, phones, disclaimers, and timestamps
    independently of whether a human reviewer has approved publication yet.
    """
    if collection not in COLLECTION_CATEGORIES:
        return False, "unknown_firestore_collection"
    if doc_id is not None and doc_id in EXCLUDED_FIRESTORE_DOC_IDS:
        return False, "excluded_test_document_id"
    if not isinstance(raw_doc, dict):
        return False, "invalid_document_shape"

    if raw_doc.get("is_synthetic") is not False:
        return False, "synthetic_record_excluded"
    if not isinstance(raw_doc.get("is_published"), bool):
        return False, "invalid_is_published_flag"
    if raw_doc.get("verification_status") not in {"unverified", "pending", "needs_review", "verified"}:
        return False, "invalid_verification_status_enum"
    if "human_verified" in raw_doc and not isinstance(raw_doc.get("human_verified"), bool):
        return False, "invalid_human_verified_flag"

    title = normalize_whitespace(raw_doc.get("title"))
    summary = normalize_whitespace(raw_doc.get("summary"))
    content = normalize_whitespace(raw_doc.get("content"))
    category = normalize_whitespace(raw_doc.get("category"))
    source_name = normalize_whitespace(raw_doc.get("source_name"))
    language = normalize_whitespace(raw_doc.get("language"))

    if (
        not title
        or len(title) > 240
        or not summary
        or len(summary) > 1000
        or not content
        or len(content) > 20000
        or not source_name
        or len(source_name) > 200
        or not category
        or not language
    ):
        return False, "missing_or_invalid_base_field"

    cat_norm = category.lower()
    lang_norm = language.lower()
    if cat_norm not in COLLECTION_CATEGORIES[collection]:
        return False, "invalid_category_for_collection"
    if not LANGUAGE_RE.match(lang_norm):
        return False, "invalid_language_code"

    if not is_valid_https_source_url(raw_doc.get("source_url")):
        return False, "invalid_or_placeholder_source_url"

    tags = _validate_string_array(raw_doc.get("tags"), 1, 20, 60)
    if tags is None:
        return False, "invalid_tags"

    created_dt = parse_iso_timestamp(raw_doc.get("created_at"))
    updated_dt = parse_iso_timestamp(raw_doc.get("updated_at"))
    if created_dt is None or updated_dt is None:
        return False, "missing_or_invalid_timestamp"

    now_ref = now_utc or datetime.now(timezone.utc)
    max_allowed_ts = now_ref.timestamp() + MAX_FUTURE_CLOCK_SKEW_SECONDS
    if created_dt.timestamp() > max_allowed_ts or updated_dt.timestamp() > max_allowed_ts:
        return False, "future_timestamp_rejected"
    if updated_dt < created_dt:
        return False, "updated_before_created"

    raw_verified_at = raw_doc.get("last_verified_at")
    if raw_verified_at is not None:
        verified_dt = parse_iso_timestamp(raw_verified_at)
        if verified_dt is None:
            return False, "missing_or_invalid_timestamp"
        if verified_dt.timestamp() > max_allowed_ts:
            return False, "future_timestamp_rejected"

    if collection == "awareness_articles":
        if "key_takeaways" in raw_doc and raw_doc["key_takeaways"] is not None:
            if _validate_string_array(raw_doc["key_takeaways"], 1, 15, 400) is None:
                return False, "invalid_key_takeaways"
        if "read_minutes" in raw_doc and raw_doc["read_minutes"] is not None:
            rm = raw_doc["read_minutes"]
            if not isinstance(rm, int) or isinstance(rm, bool) or rm < 1 or rm > 120:
                return False, "invalid_read_minutes"

    elif collection == "self_defence_resources":
        skill = normalize_whitespace(raw_doc.get("skill_level"))
        if not skill or skill.lower() not in {"beginner", "intermediate", "all_levels"}:
            return False, "invalid_skill_level"
        if _validate_string_array(raw_doc.get("steps"), 1, 15, 500) is None:
            return False, "invalid_steps"
        safety_note = normalize_whitespace(raw_doc.get("safety_note"))
        if not safety_note or len(safety_note) > 1000:
            return False, "missing_safety_note"
        if "duration_minutes" in raw_doc and raw_doc["duration_minutes"] is not None:
            dm = raw_doc["duration_minutes"]
            if not isinstance(dm, int) or isinstance(dm, bool) or dm < 1 or dm > 180:
                return False, "invalid_duration_minutes"

    elif collection == "pcos_resources":
        disclaimer = normalize_whitespace(raw_doc.get("medical_disclaimer"))
        if not disclaimer or len(disclaimer) > 1500:
            return False, "missing_medical_disclaimer"
        if "key_points" in raw_doc and raw_doc["key_points"] is not None:
            if _validate_string_array(raw_doc["key_points"], 1, 15, 400) is None:
                return False, "invalid_key_points"

    elif collection == "gbv_support_resources":
        region = normalize_whitespace(raw_doc.get("region"))
        scope = normalize_whitespace(raw_doc.get("support_scope"))
        if (
            not region
            or len(region) > 160
            or region.lower() in PLACEHOLDER_TEXT_VALUES
            or not scope
            or len(scope) > 500
        ):
            return False, "invalid_gbv_support_fields"
        if "access_url" in raw_doc and raw_doc["access_url"] is not None:
            if not is_valid_https_source_url(raw_doc["access_url"]):
                return False, "invalid_access_url"

    elif collection == "helplines":
        country_or_region = normalize_whitespace(raw_doc.get("country_or_region"))
        availability = normalize_whitespace(raw_doc.get("availability"))
        if (
            not country_or_region
            or len(country_or_region) > 160
            or country_or_region.lower() in PLACEHOLDER_TEXT_VALUES
            or not availability
            or len(availability) > 120
            or availability.lower() in PLACEHOLDER_TEXT_VALUES
        ):
            return False, "invalid_helpline_region_or_availability"
        if not is_valid_helpline_phone(raw_doc.get("phone_number")):
            return False, "invalid_helpline_phone_number"
        if "is_toll_free" in raw_doc and raw_doc["is_toll_free"] is not None:
            if not isinstance(raw_doc["is_toll_free"], bool):
                return False, "invalid_is_toll_free"
        if "text_line" in raw_doc and raw_doc["text_line"] is not None:
            if not is_valid_helpline_text_line(raw_doc["text_line"]):
                return False, "invalid_text_line"
        if "chat_url" in raw_doc and raw_doc["chat_url"] is not None:
            if not is_valid_https_source_url(raw_doc["chat_url"]):
                return False, "invalid_chat_url"

    return True, None


def validate_firestore_resource_document(
    collection: str,
    doc_id: str | None,
    raw_doc: Any,
    now_utc: datetime | None = None,
) -> tuple[bool, str | None]:
    """
    Full Stage 1 + Stage 2/3 validation for publication-ready Firestore documents.
    """
    stage1_ok, stage1_err = validate_firestore_candidate_structure(
        collection=collection,
        doc_id=doc_id,
        raw_doc=raw_doc,
        now_utc=now_utc,
    )
    if not stage1_ok:
        return False, stage1_err

    assert isinstance(raw_doc, dict)
    if raw_doc.get("is_published") is not True:
        return False, "not_published"
    if raw_doc.get("verification_status") != "verified":
        return False, "not_verified"
    if raw_doc.get("human_verified") is not True:
        return False, "missing_human_verification_attestation"
    if parse_iso_timestamp(raw_doc.get("last_verified_at")) is None:
        return False, "missing_or_invalid_timestamp"

    return True, None
