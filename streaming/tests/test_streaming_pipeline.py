"""Unit tests for SafeStride synthetic streaming validation, producer, and Spark pipeline."""

from __future__ import annotations

import importlib.util
import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from streaming.producer import build_synthetic_batch, write_microbatch_file
from streaming.validation import summarize_window_events, validate_stream_event

PYSPARK_AVAILABLE = importlib.util.find_spec("pyspark") is not None


class StreamingValidationTests(unittest.TestCase):
    def test_valid_synthetic_event_passes(self) -> None:
        now = datetime(2026, 12, 10, 10, 0, 0, tzinfo=timezone.utc)
        ev = {
            "event_id": "ev-1",
            "session_id": "sess-1",
            "client_event_id": "c-1",
            "event_type": "location_update",
            "latitude": 52.52,
            "longitude": 13.405,
            "accuracy_meters": 15.0,
            "recorded_at": now.isoformat(),
            "is_synthetic": True,
        }
        ok, reason = validate_stream_event(ev, seen_keys=set(), now_utc=now)
        self.assertTrue(ok)
        self.assertIsNone(reason)

    def test_rejects_non_synthetic_invalid_coords_accuracy_and_duplicates(self) -> None:
        now = datetime(2026, 12, 10, 10, 0, 0, tzinfo=timezone.utc)
        base = {
            "event_id": "ev-1",
            "session_id": "sess-1",
            "client_event_id": "c-1",
            "event_type": "location_update",
            "latitude": 52.52,
            "longitude": 13.405,
            "accuracy_meters": 15.0,
            "recorded_at": now.isoformat(),
            "is_synthetic": True,
        }

        non_syn = dict(base, is_synthetic=False)
        self.assertEqual(validate_stream_event(non_syn, now_utc=now), (False, "NON_SYNTHETIC_REJECTED"))

        bad_lat = dict(base, latitude=95.0)
        self.assertEqual(validate_stream_event(bad_lat, now_utc=now), (False, "INVALID_LATITUDE"))

        bad_acc = dict(base, accuracy_meters=-5.0)
        self.assertEqual(validate_stream_event(bad_acc, now_utc=now), (False, "INVALID_ACCURACY"))

        future_ev = dict(base, recorded_at=(now + timedelta(hours=1)).isoformat())
        self.assertEqual(validate_stream_event(future_ev, now_utc=now), (False, "FUTURE_TIMESTAMP_REJECTED"))

        seen = set()
        self.assertEqual(validate_stream_event(base, seen_keys=seen, now_utc=now), (True, None))
        self.assertEqual(validate_stream_event(base, seen_keys=seen, now_utc=now), (False, "DUPLICATE_EVENT"))

    def test_producer_batch_and_summary_counts(self) -> None:
        batch = build_synthetic_batch(batch_index=1, include_anomalies=True)
        summary = summarize_window_events(batch)
        self.assertEqual(summary["totalEventsProcessed"], 8)
        self.assertEqual(summary["validEventCount"], 4)
        self.assertEqual(summary["rejectedEventCount"], 4)
        self.assertEqual(summary["duplicateDroppedCount"], 1)
        self.assertIn("INVALID_LATITUDE", summary["rejectionReasons"])
        self.assertIn("INVALID_ACCURACY", summary["rejectionReasons"])

    def test_write_microbatch_file_writes_valid_ndjson(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            written = write_microbatch_file(Path(tmpdir), batch_index=2, include_anomalies=False)
            self.assertTrue(written.exists())
            lines = written.read_text(encoding="utf-8").strip().splitlines()
            self.assertEqual(len(lines), 4)
            parsed = [json.loads(line) for line in lines]
            self.assertTrue(all(item["is_synthetic"] is True for item in parsed))

    @unittest.skipUnless(PYSPARK_AVAILABLE, "PySpark + Java not installed in this container")
    def test_pyspark_stream_processor_available_now(self) -> None:
        from streaming.stream_processor import run_stream_processor

        with tempfile.TemporaryDirectory() as tmpdir:
            root = Path(tmpdir)
            in_dir = root / "input"
            out_dir = root / "output"
            ckpt_dir = root / "checkpoint"
            write_microbatch_file(in_dir, batch_index=1, include_anomalies=True)
            run_stream_processor(
                input_dir=in_dir,
                output_dir=out_dir,
                checkpoint_dir=ckpt_dir,
                trigger_available_now=True,
            )
            metrics_path = out_dir / "latest_metrics.json"
            self.assertTrue(metrics_path.exists())
            metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
            self.assertTrue(metrics["is_synthetic"])
            self.assertGreaterEqual(metrics["valid_event_count"], 4)


if __name__ == "__main__":
    unittest.main()
