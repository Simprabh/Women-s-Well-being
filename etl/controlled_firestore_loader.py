from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Sequence

from etl.adapters.firestore_resources import _derive_resource_identity
from etl.extract import extract_json_records
from etl.load_plan import build_controlled_firestore_loading_plan
from etl.models import EXCLUDED_FIRESTORE_DOC_IDS, FIRESTORE_COLLECTIONS
from etl.transform import generate_deterministic_firestore_doc_id
from etl.validate import (
    parse_iso_timestamp,
    validate_etl_log_record,
    validate_firestore_candidate_structure,
    validate_firestore_resource_document,
)

DEFAULT_RESOURCES_DIR = Path("etl/resources")
DEFAULT_COLLECTION_ORDER = (
    "awareness_articles",
    "self_defence_resources",
    "pcos_resources",
    "gbv_support_resources",
    "helplines",
)


def _load_collection_items(json_path: Path) -> list[dict[str, Any]]:
    payload, _ = extract_json_records(json_path)
    if isinstance(payload, dict) and isinstance(payload.get("items"), list):
        items = payload["items"]
    elif isinstance(payload, list):
        items = payload
    else:
        raise ValueError(f"{json_path}: JSON must be an array or an object with an 'items' array.")
    return items


def prepare_firestore_batch_loading_bundle(
    collection_files: dict[str, Path],
    *,
    now_utc: datetime | None = None,
) -> dict[str, Any]:
    """
    Validate all collection JSON files, compute deterministic document IDs,
    check intra-batch duplicates, enforce Stage 2/3 human-verification gates,
    and build a reviewable controlled loading plan + public.etl_logs audit package.
    Never opens Firestore or PostgreSQL connections.
    """
    started_dt = now_utc or datetime.now(timezone.utc)
    t0 = time.perf_counter()

    seen_doc_keys: set[tuple[str, str]] = set()
    stage1_candidates: list[dict[str, Any]] = []
    blocked_or_unapproved: list[dict[str, Any]] = []
    approved_entries: list[dict[str, Any]] = []
    per_collection_plans: dict[str, dict[str, Any]] = {}

    records_read = 0
    records_stage1_valid = 0
    records_rejected_dq = 0

    for collection in sorted(collection_files.keys()):
        if collection not in FIRESTORE_COLLECTIONS:
            raise ValueError(f"Unsupported Firestore collection {collection!r}")
        json_path = collection_files[collection]
        raw_items = _load_collection_items(json_path)
        records_read += len(raw_items)

        approved_docs_for_col: dict[str, dict[str, Any]] = {}
        rejected_in_col = 0

        for idx, raw_item in enumerate(raw_items):
            explicit_id = raw_item.get("id") if isinstance(raw_item, dict) else None
            doc_id_hint = explicit_id.strip() if isinstance(explicit_id, str) and explicit_id.strip() else None

            s1_ok, s1_err = validate_firestore_candidate_structure(
                collection=collection,
                doc_id=doc_id_hint,
                raw_doc=raw_item,
                now_utc=started_dt,
            )
            if not s1_ok:
                records_rejected_dq += 1
                rejected_in_col += 1
                blocked_or_unapproved.append({
                    "collection": collection,
                    "source_file": json_path.name,
                    "item_index": idx,
                    "stage": "stage_1_technical_validation",
                    "reason": s1_err,
                })
                continue

            assert isinstance(raw_item, dict)
            deterministic_id = (
                doc_id_hint
                if doc_id_hint is not None
                else generate_deterministic_firestore_doc_id(
                    source_name=str(raw_item["source_name"]),
                    category=str(raw_item["category"]),
                    language=str(raw_item["language"]),
                    source_url=str(raw_item["source_url"]),
                    resource_identity=_derive_resource_identity(collection, raw_item),
                )
            )

            if deterministic_id in EXCLUDED_FIRESTORE_DOC_IDS:
                rejected_in_col += 1
                blocked_or_unapproved.append({
                    "collection": collection,
                    "source_file": json_path.name,
                    "item_index": idx,
                    "document_id": deterministic_id,
                    "stage": "policy_exclusion",
                    "reason": "excluded_test_document_id",
                })
                continue

            dup_key = (collection, deterministic_id)
            if dup_key in seen_doc_keys:
                records_rejected_dq += 1
                rejected_in_col += 1
                blocked_or_unapproved.append({
                    "collection": collection,
                    "source_file": json_path.name,
                    "item_index": idx,
                    "document_id": deterministic_id,
                    "stage": "duplicate_prevention",
                    "reason": "duplicate_deterministic_doc_id",
                })
                continue
            seen_doc_keys.add(dup_key)

            records_stage1_valid += 1
            stage1_candidates.append({
                "collection": collection,
                "document_id": deterministic_id,
                "title": str(raw_item["title"]),
                "source_url": str(raw_item["source_url"]),
                "verification_status": raw_item.get("verification_status"),
                "is_published": raw_item.get("is_published"),
                "human_verified": raw_item.get("human_verified"),
            })

            full_ok, full_err = validate_firestore_resource_document(
                collection=collection,
                doc_id=deterministic_id,
                raw_doc=raw_item,
                now_utc=started_dt,
            )
            if not full_ok:
                rejected_in_col += 1
                blocked_or_unapproved.append({
                    "collection": collection,
                    "source_file": json_path.name,
                    "item_index": idx,
                    "document_id": deterministic_id,
                    "stage": "stage_2_3_human_verification_gate",
                    "reason": full_err,
                })
                continue

            clean_doc = {k: v for k, v in raw_item.items() if k not in {"id", "human_verified"}}
            approved_docs_for_col[deterministic_id] = clean_doc
            approved_entries.append({
                "collection": collection,
                "document_id": deterministic_id,
                "source_file": json_path.name,
                "payload": clean_doc,
            })

        if approved_docs_for_col:
            per_collection_plans[collection] = build_controlled_firestore_loading_plan(
                collection,
                approved_docs_for_col,
                pipeline_name="firestore_educational_catalog_etl",
                source_file=json_path.name,
                records_read=len(raw_items),
                records_rejected=rejected_in_col,
            )

    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
    completed_dt = datetime.now(timezone.utc)
    records_approved = len(approved_entries)
    ready_for_load = records_read > 0 and records_approved == records_read and len(blocked_or_unapproved) == 0

    simulated_audit_row = {
        "pipeline_name": "firestore_educational_catalog_etl",
        "source_file": ",".join(collection_files[c].name for c in sorted(collection_files.keys()))[:255],
        "source_format": "json",
        "target_store": "firestore",
        "records_read": records_read,
        "records_valid": records_approved,
        "records_loaded": records_approved if ready_for_load else 0,
        "records_rejected": records_read - records_approved,
        "processing_duration_ms": duration_ms,
        "status": "success" if ready_for_load else "partial",
        "error_summary": None if ready_for_load else "Awaiting human verification/publication approval before Firestore write.",
        "started_at": started_dt.isoformat(),
        "completed_at": completed_dt.isoformat(),
    }
    audit_valid, audit_errors = validate_etl_log_record(simulated_audit_row)

    return {
        "dry_run": True,
        "database_writes_executed": False,
        "ready_for_approved_load": ready_for_load,
        "records_read": records_read,
        "records_stage1_valid": records_stage1_valid,
        "records_rejected_data_quality": records_rejected_dq,
        "records_approved_for_load": records_approved,
        "records_blocked_or_unapproved": len(blocked_or_unapproved),
        "security_constraints": {
            "firestore_rules_unchanged": True,
            "api_reader_service_account_write_prohibited": True,
            "demo_awareness_001_preserved": True,
        },
        "stage1_candidates": stage1_candidates,
        "blocked_or_unapproved": blocked_or_unapproved,
        "approved_entries": approved_entries,
        "per_collection_loading_plans": per_collection_plans,
        "etl_logs_audit_contract": {
            "valid": audit_valid,
            "errors": audit_errors,
            "post_load_row_template": simulated_audit_row,
        },
        "processing_duration_ms": duration_ms,
    }


def _assert_not_reader_service_account(credentials_path: str | None) -> None:
    if not credentials_path:
        return
    cred_file = Path(credentials_path)
    if not cred_file.is_file():
        raise FileNotFoundError(f"Writer credentials file not found: {credentials_path}")
    raw = json.loads(cred_file.read_text(encoding="utf-8"))
    client_email = str(raw.get("client_email", "")).lower()
    if "api-reader" in client_email or "viewer" in client_email:
        raise PermissionError(
            "Refused: credentials belong to a read-only API reader identity. "
            "Use a separate human-authorized ETL writer identity (roles/datastore.user); "
            "never grant write permissions to safestride-api-reader."
        )


def execute_approved_firestore_load(
    bundle: dict[str, Any],
    *,
    writer_credentials_path: str | None,
    allow_idempotent_update: bool = False,
) -> dict[str, Any]:
    """
    Controlled local loader for executing Firestore writes ONLY AFTER Stage 2/3
    human verification approval and explicit runtime opt-in.
    """
    if os.environ.get("SAFESTRIDE_ALLOW_CONTROLLED_FIRESTORE_LOAD") != "true":
        raise PermissionError(
            "Controlled Firestore write requires SAFESTRIDE_ALLOW_CONTROLLED_FIRESTORE_LOAD=true."
        )
    if not bundle.get("ready_for_approved_load"):
        raise ValueError(
            "Cannot execute Firestore load: one or more candidate documents remain unverified, "
            "unpublished, or failed validation."
        )

    _assert_not_reader_service_account(writer_credentials_path)

    import firebase_admin
    from firebase_admin import credentials as fb_credentials
    from firebase_admin import firestore as fb_firestore

    app_name = "safestride_controlled_etl_writer"
    try:
        app = firebase_admin.get_app(app_name)
    except ValueError:
        if writer_credentials_path:
            cred = fb_credentials.Certificate(writer_credentials_path)
            app = firebase_admin.initialize_app(cred, name=app_name)
        else:
            app = firebase_admin.initialize_app(name=app_name)

    db = fb_firestore.client(app=app)
    t0 = time.perf_counter()
    started_dt = datetime.now(timezone.utc)

    created_ids: list[str] = []
    updated_ids: list[str] = []
    skipped_existing_ids: list[str] = []

    for entry in bundle["approved_entries"]:
        collection = entry["collection"]
        doc_id = entry["document_id"]
        if doc_id in EXCLUDED_FIRESTORE_DOC_IDS:
            raise ValueError(f"Blocked forbidden document ID {doc_id!r}")

        doc_ref = db.collection(collection).document(doc_id)
        existing = doc_ref.get()
        if existing.exists and not allow_idempotent_update:
            skipped_existing_ids.append(f"{collection}/{doc_id}")
            continue

        payload = dict(entry["payload"])
        for ts_field in ("created_at", "updated_at", "last_verified_at"):
            parsed_dt = parse_iso_timestamp(payload.get(ts_field))
            if parsed_dt is None:
                raise ValueError(f"Invalid timestamp {ts_field} for {collection}/{doc_id}")
            payload[ts_field] = parsed_dt

        doc_ref.set(payload, merge=False)
        if existing.exists:
            updated_ids.append(f"{collection}/{doc_id}")
        else:
            created_ids.append(f"{collection}/{doc_id}")

    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
    completed_dt = datetime.now(timezone.utc)
    loaded_count = len(created_ids) + len(updated_ids)

    return {
        "database_writes_executed": True,
        "created_documents": created_ids,
        "updated_documents": updated_ids,
        "skipped_existing_documents": skipped_existing_ids,
        "etl_logs_record": {
            "pipeline_name": "firestore_educational_catalog_etl",
            "source_file": bundle["etl_logs_audit_contract"]["post_load_row_template"]["source_file"],
            "source_format": "json",
            "target_store": "firestore",
            "records_read": bundle["records_read"],
            "records_valid": bundle["records_approved_for_load"],
            "records_loaded": loaded_count,
            "records_rejected": bundle["records_read"] - bundle["records_approved_for_load"],
            "processing_duration_ms": duration_ms,
            "status": "success" if loaded_count == bundle["records_read"] else "partial",
            "started_at": started_dt.isoformat(),
            "completed_at": completed_dt.isoformat(),
        },
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m etl.controlled_firestore_loader",
        description=(
            "Controlled SafeStride Firestore loader for the 5 educational collections. "
            "Runs strictly in dry-run validation mode by default; requires human verification "
            "fields and explicit opt-in flags + writer credentials for live execution."
        ),
    )
    parser.add_argument(
        "--resources-dir",
        default=str(DEFAULT_RESOURCES_DIR),
        help="Directory containing <collection>.json files (default: etl/resources).",
    )
    parser.add_argument(
        "--plan-out",
        default=None,
        help="Optional path to save the combined controlled loading & audit plan JSON.",
    )
    parser.add_argument(
        "--execute-approved-load",
        action="store_true",
        help="Execute Firestore writes locally AFTER human verification (requires SAFESTRIDE_ALLOW_CONTROLLED_FIRESTORE_LOAD=true).",
    )
    parser.add_argument(
        "--writer-credentials",
        default=None,
        help="Path to human-authorized ETL writer service account JSON (never safestride-api-reader).",
    )
    parser.add_argument(
        "--allow-idempotent-update",
        action="store_true",
        help="Update existing deterministic documents instead of skipping them.",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    res_dir = Path(args.resources_dir)

    collection_files: dict[str, Path] = {}
    for col in DEFAULT_COLLECTION_ORDER:
        candidate = res_dir / f"{col}.json"
        if not candidate.is_file():
            print(json.dumps({"error": f"Missing resource file: {candidate}"}), file=sys.stderr)
            return 2
        collection_files[col] = candidate

    bundle = prepare_firestore_batch_loading_bundle(collection_files)

    if args.plan_out:
        out_path = Path(args.plan_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(bundle, indent=2), encoding="utf-8")

    if not args.execute_approved_load:
        print(json.dumps(bundle, indent=2))
        return 0

    try:
        result = execute_approved_firestore_load(
            bundle,
            writer_credentials_path=args.writer_credentials,
            allow_idempotent_update=bool(args.allow_idempotent_update),
        )
    except Exception as exc:
        print(json.dumps({"error": str(exc), "database_writes_executed": False}), file=sys.stderr)
        return 2

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
