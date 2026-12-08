from __future__ import annotations

import hashlib
import math
import re
from typing import Any
from urllib.parse import urlparse, urlunparse


def standardize_column_name(raw_name: str) -> str:
    """Normalize arbitrary column headers to lowercase snake_case."""
    cleaned = raw_name.strip().lower()
    cleaned = re.sub(r"[^a-z0-9]+", "_", cleaned)
    return cleaned.strip("_")


def is_unnamed_column(column_name: str) -> bool:
    return bool(re.match(r"^unnamed(?::|\s|_)*\d*$", column_name.strip().lower()))


def normalize_whitespace(value: Any) -> str | None:
    if value is None:
        return None
    text = re.sub(r"\s+", " ", str(value)).strip()
    return text if text != "" else None


def parse_float(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        num_val = float(value)
        if not math.isfinite(num_val):
            return None
        return num_val
    text = normalize_whitespace(value)
    if text is None:
        return None
    cleaned = text.replace(",", "")
    try:
        num = float(cleaned)
        if not math.isfinite(num):
            return None
        return num
    except ValueError:
        return None


def parse_int(value: Any) -> int | None:
    num = parse_float(value)
    if num is None or not num.is_integer():
        return None
    return int(num)


def compute_missing_value_counts(
    columns: list[str],
    rows: list[dict[str, Any]],
) -> dict[str, int]:
    counts: dict[str, int] = {col: 0 for col in columns}
    for row in rows:
        for col in columns:
            val = row.get(col)
            if val is None or (isinstance(val, str) and val.strip() == ""):
                counts[col] += 1
    return counts


def count_exact_duplicate_rows(
    columns: list[str],
    rows: list[dict[str, Any]],
) -> int:
    seen: set[tuple[Any, ...]] = set()
    duplicates = 0
    for row in rows:
        key = tuple(row.get(col) for col in columns)
        if key in seen:
            duplicates += 1
        else:
            seen.add(key)
    return duplicates


def canonicalize_url(raw_url: str) -> str:
    parsed = urlparse(raw_url.strip())
    scheme = parsed.scheme.lower()
    netloc = parsed.netloc.lower()
    path = parsed.path.rstrip("/") or "/"
    return urlunparse((scheme, netloc, path, "", "", ""))


def generate_deterministic_firestore_doc_id(
    source_name: str,
    category: str,
    language: str,
    source_url: str,
    resource_identity: str,
) -> str:
    """
    Generate a collision-resistant deterministic Firestore document ID from
    canonical source_url + resource identity + language.
    """
    source_slug = re.sub(r"[^a-z0-9]+", "_", source_name.strip().lower()).strip("_")[:24] or "src"
    cat_slug = re.sub(r"[^a-z0-9]+", "_", category.strip().lower()).strip("_")[:24] or "cat"
    lang_slug = re.sub(r"[^a-z0-9-]+", "_", language.strip().lower()).strip("_")[:10] or "lang"
    canonical_url = canonicalize_url(source_url)
    identity_norm = re.sub(r"\s+", " ", resource_identity.strip().lower())
    digest = hashlib.sha256(
        f"{canonical_url}|{identity_norm}|{lang_slug}".encode("utf-8")
    ).hexdigest()[:16]
    candidate = f"{source_slug}_{cat_slug}_{lang_slug}_{digest}"
    return candidate[:128]
