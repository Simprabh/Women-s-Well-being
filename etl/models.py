from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

# Aligned with database/schema.sql constraints
MIN_REPORTING_YEAR = 1990
MAX_REPORTING_YEAR = 2100

PG_MAX_LEN = {
    "verified_sources.organization_name": 150,
    "verified_sources.publication_title": 255,
    "verified_sources.domain": 30,
    "verified_sources.verification_status": 20,
    "gbv_indicators.indicator_code": 80,
    "gbv_indicators.indicator_name": 200,
    "gbv_indicators.measurement_unit": 40,
    "gbv_statistics.region_or_country": 120,
    "gbv_statistics.age_group": 40,
    "gbv_statistics.sex_scope": 30,
    "etl_logs.pipeline_name": 100,
    "etl_logs.source_file": 255,
    "etl_logs.source_format": 10,
    "etl_logs.target_store": 20,
    "etl_logs.status": 20,
}

ALLOWED_MEASUREMENT_UNITS = frozenset({
    "percentage",
    "rate_per_100k",
    "count",
    "index_score",
})

ALLOWED_SOURCE_DOMAINS = frozenset({
    "health",
    "gbv_statistics",
    "gbv_support",
    "legal",
    "self_defence",
})

ALLOWED_VERIFICATION_STATUSES = frozenset({
    "unverified",
    "verified",
    "needs_review",
})

ALLOWED_ETL_FORMATS_IN_POSTGRES = frozenset({"csv", "json"})
ALLOWED_ETL_TARGET_STORES_IN_POSTGRES = frozenset({"postgresql", "firestore"})
ALLOWED_ETL_STATUSES_IN_POSTGRES = frozenset({"running", "success", "partial", "failed"})

# Aligned with FIRESTORE_DESIGN.md and src/server/lib/firestoreValidation.ts
FIRESTORE_COLLECTIONS = frozenset({
    "awareness_articles",
    "self_defence_resources",
    "pcos_resources",
    "gbv_support_resources",
    "helplines",
})

EXCLUDED_FIRESTORE_DOC_IDS = frozenset({"demo_awareness_001"})
MAX_FUTURE_CLOCK_SKEW_SECONDS = 300  # 5 minutes

COLLECTION_CATEGORIES: dict[str, frozenset[str]] = {
    "awareness_articles": frozenset({
        "personal_safety",
        "digital_safety",
        "legal_rights",
        "bystander_action",
        "financial_autonomy",
    }),
    "self_defence_resources": frozenset({
        "situational_awareness",
        "verbal_boundaries",
        "physical_escape",
        "safety_planning",
    }),
    "pcos_resources": frozenset({
        "overview",
        "symptoms",
        "diagnosis",
        "nutrition_lifestyle",
        "clinical_care",
        "mental_wellbeing",
    }),
    "gbv_support_resources": frozenset({
        "crisis_support",
        "counseling",
        "legal_aid",
        "medical_shelter",
        "safety_planning",
    }),
    "helplines": frozenset({
        "national_hotline",
        "sexual_assault_support",
        "domestic_violence",
        "legal_aid",
        "medical_emergency_referral",
    }),
}


@dataclass
class WorkbookSheetProfile:
    sheet_name: str
    total_rows: int
    total_columns: int
    detected_header_row: int | None
    column_names: list[str]
    inferred_types: dict[str, str]
    missing_counts: dict[str, int]
    duplicate_row_count: int


@dataclass
class WorkbookInspectionResult:
    source_file: str
    engine: str
    sheet_names: list[str]
    sheets: list[WorkbookSheetProfile]
    notes: list[str] = field(default_factory=list)


@dataclass
class RejectedRecordSummary:
    reason: str
    row_reference: str
    details: str


@dataclass
class EtlRunReport:
    dataset_name: str
    pipeline_name: str
    source_file: str
    source_format: str
    target_store: str
    dry_run: bool
    engine: str
    records_read: int
    records_extracted: int
    records_structurally_valid: int
    records_valid: int
    records_rejected_data_quality: int
    records_rejected: int
    records_awaiting_human_review: int
    records_excluded_by_policy: int
    records_prepared_for_loading: int
    records_loaded: int
    local_processing_status: str
    database_loading_status: str
    missing_value_counts: dict[str, int]
    duplicate_counts: dict[str, int]
    validation_failure_categories: dict[str, int]
    processing_duration_ms: int
    etl_status: str
    verification_status: str
    started_at: str
    completed_at: str
    lineage: dict[str, Any] = field(default_factory=dict)
    schema_incompatibilities: list[str] = field(default_factory=list)
    outstanding_human_reviews: list[str] = field(default_factory=list)
    rejected_samples: list[RejectedRecordSummary] = field(default_factory=list)
    prepared_preview_counts: dict[str, int] = field(default_factory=dict)
    reconciliation: dict[str, Any] = field(default_factory=dict)
    error_summary: str | None = None
