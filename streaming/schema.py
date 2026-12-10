"""Schema constants and optional PySpark StructType builder for synthetic streaming events."""

from __future__ import annotations

REQUIRED_FIELDS = (
    "event_id",
    "session_id",
    "client_event_id",
    "event_type",
    "latitude",
    "longitude",
    "accuracy_meters",
    "recorded_at",
    "is_synthetic",
)

ALLOWED_EVENT_TYPES = frozenset({"sos_trigger", "location_update", "sos_stop"})


def build_spark_event_schema():
    """Return a PySpark StructType matching synthetic SafeStride location events."""
    from pyspark.sql.types import (
        BooleanType,
        DoubleType,
        StringType,
        StructField,
        StructType,
    )

    return StructType(
        [
            StructField("event_id", StringType(), True),
            StructField("session_id", StringType(), True),
            StructField("client_event_id", StringType(), True),
            StructField("event_type", StringType(), True),
            StructField("latitude", DoubleType(), True),
            StructField("longitude", DoubleType(), True),
            StructField("accuracy_meters", DoubleType(), True),
            StructField("recorded_at", StringType(), True),
            StructField("is_synthetic", BooleanType(), True),
        ]
    )
