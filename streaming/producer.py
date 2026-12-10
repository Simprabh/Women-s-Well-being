"""Synthetic JSON micro-batch producer for SafeStride Structured Streaming demos.

Generates strictly synthetic coordinates in central Berlin sample corridors with
`is_synthetic=True`, alongside deliberate malformed/duplicate test anomalies so the
PySpark stream processor can demonstrate quality validation and filtering.
Never reads from or writes to live operational user tables.
"""

from __future__ import annotations

import argparse
import json
import os
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List


DEFAULT_INPUT_DIR = Path(__file__).resolve().parent / "input"

SYNTHETIC_WAYPOINTS = [
    (52.520008, 13.404954, 14.2),
    (52.521410, 13.408120, 18.5),
    (52.522890, 13.411340, 11.8),
    (52.524120, 13.413910, 22.0),
]


def build_synthetic_batch(
    batch_index: int = 1,
    include_anomalies: bool = True,
    now_utc: datetime | None = None,
) -> List[Dict[str, Any]]:
    """Build one synthetic micro-batch of location stream events (`is_synthetic=True`)."""
    base_time = (now_utc or datetime.now(timezone.utc)).replace(microsecond=0)
    session_id = f"syn-session-{batch_index:04d}"
    events: List[Dict[str, Any]] = []

    for idx, (lat, lng, acc) in enumerate(SYNTHETIC_WAYPOINTS):
        ts = (base_time - timedelta(seconds=(len(SYNTHETIC_WAYPOINTS) - idx) * 8)).isoformat()
        event_type = "sos_trigger" if idx == 0 else "location_update"
        events.append(
            {
                "event_id": f"syn-ev-{batch_index}-{idx}",
                "session_id": session_id,
                "client_event_id": f"client-{batch_index}-{idx}",
                "event_type": event_type,
                "latitude": round(lat + (batch_index * 0.0002), 6),
                "longitude": round(lng + (batch_index * 0.0002), 6),
                "accuracy_meters": acc,
                "recorded_at": ts,
                "is_synthetic": True,
            }
        )

    if include_anomalies:
        # 1. Duplicate client_event_id
        dup = dict(events[1])
        dup["event_id"] = f"syn-ev-{batch_index}-dup"
        events.append(dup)

        # 2. Out-of-range latitude (> 90)
        events.append(
            {
                "event_id": f"syn-bad-lat-{batch_index}",
                "session_id": session_id,
                "client_event_id": f"client-{batch_index}-badlat",
                "event_type": "location_update",
                "latitude": 124.55,
                "longitude": 13.405,
                "accuracy_meters": 20.0,
                "recorded_at": base_time.isoformat(),
                "is_synthetic": True,
            }
        )

        # 3. Negative accuracy
        events.append(
            {
                "event_id": f"syn-bad-acc-{batch_index}",
                "session_id": session_id,
                "client_event_id": f"client-{batch_index}-badacc",
                "event_type": "location_update",
                "latitude": 52.521,
                "longitude": 13.409,
                "accuracy_meters": -12.0,
                "recorded_at": base_time.isoformat(),
                "is_synthetic": True,
            }
        )

        # 4. Future timestamp beyond allowed clock skew
        events.append(
            {
                "event_id": f"syn-future-{batch_index}",
                "session_id": session_id,
                "client_event_id": f"client-{batch_index}-future",
                "event_type": "location_update",
                "latitude": 52.521,
                "longitude": 13.409,
                "accuracy_meters": 15.0,
                "recorded_at": (base_time + timedelta(hours=2)).isoformat(),
                "is_synthetic": True,
            }
        )

    return events


def write_microbatch_file(
    output_dir: Path,
    batch_index: int,
    include_anomalies: bool = True,
) -> Path:
    """Write NDJSON micro-batch atomically using temp file + replace."""
    output_dir.mkdir(parents=True, exist_ok=True)
    events = build_synthetic_batch(batch_index=batch_index, include_anomalies=include_anomalies)
    filename = f"batch_{batch_index:04d}_{uuid.uuid4().hex[:8]}.json"
    final_path = output_dir / filename
    tmp_path = output_dir / f".{filename}.tmp"
    with tmp_path.open("w", encoding="utf-8") as handle:
        for record in events:
            handle.write(json.dumps(record) + "\n")
    os.replace(tmp_path, final_path)
    return final_path


def main() -> None:
    parser = argparse.ArgumentParser(
        description="SafeStride Synthetic Streaming Micro-Batch Producer (Isolated Demo)"
    )
    parser.add_argument("--input-dir", type=Path, default=DEFAULT_INPUT_DIR)
    parser.add_argument("--batches", type=int, default=3)
    parser.add_argument("--interval-seconds", type=float, default=2.0)
    args = parser.parse_args()

    for idx in range(1, max(1, args.batches) + 1):
        written = write_microbatch_file(args.input_dir, batch_index=idx)
        print(f"[synthetic-producer] Wrote {written}")
        if idx < args.batches:
            time.sleep(max(0.1, args.interval_seconds))


if __name__ == "__main__":
    main()
