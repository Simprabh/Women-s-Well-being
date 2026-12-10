"""PySpark Structured Streaming processor for SafeStride synthetic safety events.

Reads NDJSON micro-batches from `streaming/input/`, validates coordinates, accuracy,
timestamps, and synthetic provenance, drops duplicates with event-time watermarking,
writes valid events to Parquet, routes invalid records to rejected JSON, computes 1-minute
tumbling window aggregates, and updates `streaming/output/latest_metrics.json`.
"""

from __future__ import annotations

import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

from streaming.schema import build_spark_event_schema
from streaming.validation import validate_stream_event

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_INPUT_DIR = BASE_DIR / "input"
DEFAULT_OUTPUT_DIR = BASE_DIR / "output"
DEFAULT_CHECKPOINT_DIR = BASE_DIR / "checkpoint"


def write_latest_metrics(output_dir: Path, payload: Dict[str, Any]) -> Path:
    """Atomically write latest_metrics.json consumed by /api/streaming/summary."""
    output_dir.mkdir(parents=True, exist_ok=True)
    target = output_dir / "latest_metrics.json"
    tmp = output_dir / ".latest_metrics.json.tmp"
    with tmp.open("w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    os.replace(tmp, target)
    return target


def run_stream_processor(
    input_dir: Path = DEFAULT_INPUT_DIR,
    output_dir: Path = DEFAULT_OUTPUT_DIR,
    checkpoint_dir: Path = DEFAULT_CHECKPOINT_DIR,
    trigger_available_now: bool = False,
) -> None:
    """Start the PySpark Structured Streaming pipeline."""
    from pyspark.sql import SparkSession
    from pyspark.sql import functions as F
    from pyspark.sql.types import StringType

    input_dir.mkdir(parents=True, exist_ok=True)
    output_dir.mkdir(parents=True, exist_ok=True)
    checkpoint_dir.mkdir(parents=True, exist_ok=True)

    spark = (
        SparkSession.builder.appName("SafeStrideSyntheticLocationStream")
        .master("local[2]")
        .config("spark.sql.shuffle.partitions", "2")
        .getOrCreate()
    )
    spark.sparkContext.setLogLevel("WARN")

    schema = build_spark_event_schema()

    def classify_rejection(
        event_id: str | None,
        session_id: str | None,
        client_event_id: str | None,
        event_type: str | None,
        latitude: float | None,
        longitude: float | None,
        accuracy_meters: float | None,
        recorded_at: str | None,
        is_synthetic: bool | None,
    ) -> str:
        ok, reason = validate_stream_event(
            {
                "event_id": event_id,
                "session_id": session_id,
                "client_event_id": client_event_id,
                "event_type": event_type,
                "latitude": latitude,
                "longitude": longitude,
                "accuracy_meters": accuracy_meters,
                "recorded_at": recorded_at,
                "is_synthetic": is_synthetic,
            }
        )
        return "VALID" if ok else (reason or "INVALID_RECORD")

    classify_udf = F.udf(classify_rejection, StringType())

    cumulative_state = {
        "sourceBatchCount": 0,
        "totalEventsProcessed": 0,
        "validEventCount": 0,
        "rejectedEventCount": 0,
        "duplicateDroppedCount": 0,
        "rejectionReasons": {},
    }

    raw_stream = (
        spark.readStream.schema(schema)
        .option("maxFilesPerTrigger", 1)
        .json(str(input_dir))
    )

    classified_stream = (
        raw_stream.withColumn(
            "validation_status",
            classify_udf(
                F.col("event_id"),
                F.col("session_id"),
                F.col("client_event_id"),
                F.col("event_type"),
                F.col("latitude"),
                F.col("longitude"),
                F.col("accuracy_meters"),
                F.col("recorded_at"),
                F.col("is_synthetic"),
            ),
        )
        .withColumn("event_time", F.to_timestamp(F.col("recorded_at")))
    )

    def process_micro_batch(batch_df, batch_id: int) -> None:
        records = batch_df.collect()
        if not records:
            return

        valid_rows = [r for r in records if r["validation_status"] == "VALID"]
        rejected_rows = [r for r in records if r["validation_status"] != "VALID"]

        valid_df = batch_df.filter(F.col("validation_status") == "VALID")
        dedup_valid_df = valid_df.dropDuplicates(["session_id", "client_event_id"])
        dedup_count = dedup_valid_df.count()
        batch_dups = max(0, len(valid_rows) - dedup_count)

        if dedup_count > 0:
            (
                dedup_valid_df.write.mode("append").parquet(
                    str(output_dir / "valid_parquet")
                )
            )

        if rejected_rows:
            (
                batch_df.filter(F.col("validation_status") != "VALID")
                .write.mode("append")
                .json(str(output_dir / "rejected_json"))
            )

        windowed_df = (
            dedup_valid_df.withWatermark("event_time", "1 minute")
            .groupBy(F.window("event_time", "1 minute"), F.col("event_type"))
            .agg(
                F.count("*").alias("valid_event_count"),
                F.avg("accuracy_meters").alias("avg_accuracy_meters"),
                F.max("accuracy_meters").alias("max_accuracy_meters"),
            )
            .orderBy(F.col("window.start").desc())
        )

        window_summaries = []
        for row in windowed_df.collect():
            win = row["window"]
            window_summaries.append(
                {
                    "window_start": win["start"].isoformat() if win and win["start"] else "",
                    "window_end": win["end"].isoformat() if win and win["end"] else "",
                    "event_type": row["event_type"],
                    "valid_event_count": int(row["valid_event_count"]),
                    "avg_accuracy_meters": (
                        round(float(row["avg_accuracy_meters"]), 2)
                        if row["avg_accuracy_meters"] is not None
                        else None
                    ),
                    "max_accuracy_meters": (
                        round(float(row["max_accuracy_meters"]), 2)
                        if row["max_accuracy_meters"] is not None
                        else None
                    ),
                }
            )

        cumulative_state["source_batch_count"] = cumulative_state.get("source_batch_count", 0) + 1
        cumulative_state["total_events_processed"] = cumulative_state.get("total_events_processed", 0) + len(records)
        cumulative_state["valid_event_count"] = cumulative_state.get("valid_event_count", 0) + int(dedup_count)
        cumulative_state["rejected_event_count"] = cumulative_state.get("rejected_event_count", 0) + len(rejected_rows)
        cumulative_state["duplicate_dropped_count"] = cumulative_state.get("duplicate_dropped_count", 0) + int(batch_dups)

        reasons = cumulative_state.setdefault("rejection_reasons", {})
        for row in rejected_rows:
            code = str(row["validation_status"])
            reasons[code] = reasons.get(code, 0) + 1
        if batch_dups > 0:
            reasons["DUPLICATE_EVENT"] = reasons.get("DUPLICATE_EVENT", 0) + int(batch_dups)

        write_latest_metrics(
            output_dir,
            {
                "is_synthetic": True,
                "generated_at": datetime.now(timezone.utc).isoformat(),
                "batch_id": batch_id,
                "source_batch_count": cumulative_state["source_batch_count"],
                "total_events_processed": cumulative_state["total_events_processed"],
                "valid_event_count": cumulative_state["valid_event_count"],
                "rejected_event_count": cumulative_state["rejected_event_count"],
                "duplicate_dropped_count": cumulative_state["duplicate_dropped_count"],
                "rejection_reasons": reasons,
                "windowed_aggregates": window_summaries[:20],
                "rejected_samples": [
                    {
                        "event_id": r["event_id"],
                        "reason": r["validation_status"],
                        "recorded_at": r["recorded_at"],
                    }
                    for r in rejected_rows[:15]
                ],
            },
        )

    writer = classified_stream.writeStream.foreachBatch(process_micro_batch).option(
        "checkpointLocation", str(checkpoint_dir)
    )

    if trigger_available_now:
        query = writer.trigger(availableNow=True).start()
        query.awaitTermination()
    else:
        query = writer.trigger(processingTime="5 seconds").start()
        query.awaitTermination()


def main() -> None:
    parser = argparse.ArgumentParser(
        description="SafeStride Synthetic PySpark Structured Streaming Processor"
    )
    parser.add_argument("--input-dir", type=Path, default=DEFAULT_INPUT_DIR)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--checkpoint-dir", type=Path, default=DEFAULT_CHECKPOINT_DIR)
    parser.add_argument(
        "--available-now",
        action="store_true",
        help="Process all pending input JSON files and exit cleanly.",
    )
    args = parser.parse_args()

    run_stream_processor(
        input_dir=args.input_dir,
        output_dir=args.output_dir,
        checkpoint_dir=args.checkpoint_dir,
        trigger_available_now=args.available_now,
    )


if __name__ == "__main__":
    main()
