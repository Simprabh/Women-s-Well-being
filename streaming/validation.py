"""Deterministic quality validation for SafeStride synthetic location stream events."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

from streaming.schema import ALLOWED_EVENT_TYPES, REQUIRED_FIELDS

MAX_ACCURACY_METERS = 10_000.0
MAX_FUTURE_SKEW_SECONDS = 300


def parse_iso_timestamp(value: Any) -> Optional[datetime]:
    """Parse an ISO-8601 timestamp string cleanly into a timezone-aware UTC datetime."""
    if not isinstance(value, str) or not value.strip():
        return None
    normalized = value.strip()
    if normalized.endswith("Z"):
        normalized = normalized[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def validate_stream_event(
    event: Dict[str, Any],
    seen_keys: Optional[Set[Tuple[str, str]]] = None,
    now_utc: Optional[datetime] = None,
) -> Tuple[bool, Optional[str]]:
    """
    Validate a synthetic safety/location stream record against SafeStride constraints.

    Returns `(is_valid, rejection_reason)`.
    Mutates `seen_keys` when valid so duplicate `(session_id, client_event_id)` pairs are
    identified and dropped consistently in batch or unit verification.
    """
    if not isinstance(event, dict):
        return False, "MALFORMED_RECORD"

    for field in REQUIRED_FIELDS:
        if field not in event or event[field] is None:
            return False, f"MISSING_FIELD:{field}"

    if event.get("is_synthetic") is not True:
        return False, "NON_SYNTHETIC_REJECTED"

    event_type = event.get("event_type")
    if not isinstance(event_type, str) or event_type not in ALLOWED_EVENT_TYPES:
        return False, "INVALID_EVENT_TYPE"

    session_id = str(event.get("session_id", "")).strip()
    client_event_id = str(event.get("client_event_id", "")).strip()
    if not session_id or not client_event_id:
        return False, "EMPTY_IDENTIFIERS"

    try:
        lat = float(event["latitude"])
        lng = float(event["longitude"])
        acc = float(event["accuracy_meters"])
    except (TypeError, ValueError):
        return False, "NON_NUMERIC_COORDINATES"

    if not math.isfinite(lat) or lat < -90.0 or lat > 90.0:
        return False, "INVALID_LATITUDE"

    if not math.isfinite(lng) or lng < -180.0 or lng > 180.0:
        return False, "INVALID_LONGITUDE"

    if not math.isfinite(acc) or acc < 0.0 or acc > MAX_ACCURACY_METERS:
        return False, "INVALID_ACCURACY"

    recorded_dt = parse_iso_timestamp(event.get("recorded_at"))
    if recorded_dt is None:
        return False, "INVALID_TIMESTAMP"

    ref_now = now_utc or datetime.now(timezone.utc)
    if recorded_dt > ref_now + timedelta(seconds=MAX_FUTURE_SKEW_SECONDS):
        return False, "FUTURE_TIMESTAMP_REJECTED"

    if seen_keys is not None:
        dedup_key = (session_id, client_event_id)
        if dedup_key in seen_keys:
            return False, "DUPLICATE_EVENT"
        seen_keys.add(dedup_key)

    return True, None


def summarize_window_events(events: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Compute exact quality counts from a batch of synthetic events (used in tests & metrics)."""
    seen_keys: Set[Tuple[str, str]] = set()
    valid: List[Dict[str, Any]] = []
    rejected: List[Dict[str, Any]] = []
    duplicate_count = 0
    reason_counts: Dict[str, int] = {}

    for ev in events:
        ok, reason = validate_stream_event(ev, seen_keys=seen_keys)
        if ok:
            valid.append(ev)
        else:
            code = reason or "UNKNOWN_ERROR"
            if code == "DUPLICATE_EVENT":
                duplicate_count += 1
            reason_counts[code] = reason_counts.get(code, 0) + 1
            rejected.append(
                {
                    "eventId": ev.get("event_id") if isinstance(ev, dict) else None,
                    "reason": code,
                    "recordedAt": ev.get("recorded_at") if isinstance(ev, dict) else None,
                }
            )

    return {
        "totalEventsProcessed": len(events),
        "validEventCount": len(valid),
        "rejectedEventCount": len(rejected),
        "duplicateDroppedCount": duplicate_count,
        "rejectionReasons": reason_counts,
        "validEvents": valid,
        "rejectedSamples": rejected[:15],
    }
