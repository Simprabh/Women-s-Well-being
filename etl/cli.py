from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Sequence

from etl.adapters.firestore_resources import run_firestore_resources_dry_run
from etl.adapters.pcos_clinical import profile_pcos_clinical_dataset
from etl.adapters.pcos_supplementary import inspect_pcos_supplementary_workbook
from etl.adapters.unodc_crime import run_unodc_crime_dry_run
from etl.adapters.world_bank_gbv import (
    DEFAULT_PRIORITY_GBV_INDICATOR_CODES,
    run_world_bank_gbv_dry_run,
)
from etl.load_plan import (
    build_controlled_firestore_loading_plan,
    build_controlled_postgres_loading_plan,
)
from etl.models import FIRESTORE_COLLECTIONS
from etl.report import serialize_report, write_privacy_safe_report


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m etl.cli",
        description=(
            "SafeStride Multi-Source ETL Dry-Run Pipeline. "
            "Operates strictly in local dry-run mode (zero PostgreSQL or Firestore writes)."
        ),
    )
    parser.add_argument(
        "--dataset",
        required=True,
        choices=[
            "world_bank_gbv",
            "unodc_crime",
            "pcos_clinical",
            "pcos_supplementary",
            "firestore_resources",
        ],
        help="Target dataset adapter to profile/validate in dry-run mode.",
    )
    parser.add_argument(
        "--input",
        required=True,
        help="Relative path to the primary input CSV, XLSX, or JSON file.",
    )
    parser.add_argument(
        "--metadata",
        default=None,
        help="Optional relative path to World Bank Metadata.csv (world_bank_gbv only).",
    )
    parser.add_argument(
        "--approved-indicators",
        default=None,
        help="Optional JSON/CSV allowlist of exact World Bank indicator codes.",
    )
    parser.add_argument(
        "--use-priority-indicators",
        action="store_true",
        help="Filter World Bank observations to confirmed priority GBV indicator codes (SG.VAW.1549.ME.ZS, SG.VAW.1549.LT.ME.ZS).",
    )
    parser.add_argument(
        "--country-classification",
        default=None,
        help="Optional CSV/JSON mapping country_code -> country|aggregate for world_bank_gbv.",
    )
    parser.add_argument(
        "--indicator-manifest",
        default=None,
        help="Optional JSON manifest for indicator-level source/license verification (world_bank_gbv).",
    )
    parser.add_argument(
        "--sheet",
        default=None,
        help="Optional Excel worksheet name for unodc_crime.",
    )
    parser.add_argument(
        "--header-row",
        type=int,
        default=None,
        help="Optional 1-indexed header row number for Excel extraction.",
    )
    parser.add_argument(
        "--approved-combinations",
        default=None,
        help="Optional JSON file of 7-field UNODC combinations (indicator, dimension, category, sex, age, unit_of_measurement, source).",
    )
    parser.add_argument(
        "--stage-csv-out",
        default=None,
        help="Optional local path for audited Excel-to-CSV staging export (unodc_crime only).",
    )
    parser.add_argument(
        "--loading-plan-out",
        default=None,
        help="Optional local JSON output path for a reviewable PostgreSQL or Firestore loading plan (no DB writes).",
    )
    parser.add_argument(
        "--confirm-provenance",
        action="store_true",
        help="Confirm dataset provenance attestation (required for pcos_clinical).",
    )
    parser.add_argument(
        "--confirm-reuse-permission",
        action="store_true",
        help="Confirm ethical/licensing reuse permission (required for pcos_clinical).",
    )
    parser.add_argument(
        "--collection",
        choices=sorted(FIRESTORE_COLLECTIONS),
        default=None,
        help="Target Firestore collection for firestore_resources.",
    )
    parser.add_argument(
        "--human-source-verified",
        action="store_true",
        help="Confirm human authenticity verification of institutional source.",
    )
    parser.add_argument(
        "--license-verified",
        action="store_true",
        help="Confirm human verification of dataset reuse licensing.",
    )
    parser.add_argument(
        "--verification-date",
        default=None,
        help="ISO date (YYYY-MM-DD) when source/licensing were human-verified.",
    )
    parser.add_argument(
        "--report-out",
        default=None,
        help="Optional relative path (e.g. etl/reports/world_bank_report.json) for privacy-safe JSON report.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        default=True,
        help="Run locally without any cloud database writes (always enabled).",
    )
    parser.add_argument(
        "--execute-writes",
        action="store_true",
        help="Disallowed safety guard flag; live database writes are prohibited.",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.execute_writes:
        print(
            json.dumps({
                "error": "Live database writes are disabled in SafeStride ETL. Run strictly in local dry-run mode.",
                "dry_run_enforced": True,
            }),
            file=sys.stderr,
        )
        return 2

    input_path = Path(args.input)
    bundle: dict[str, Any] | None = None
    firestore_docs: dict[str, dict[str, Any]] | None = None

    if args.dataset == "world_bank_gbv":
        approved_codes: Any = None
        if args.approved_indicators:
            approved_codes = Path(args.approved_indicators)
        elif args.use_priority_indicators:
            approved_codes = DEFAULT_PRIORITY_GBV_INDICATOR_CODES

        report, bundle = run_world_bank_gbv_dry_run(
            violence_csv_path=input_path,
            metadata_csv_path=Path(args.metadata) if args.metadata else None,
            approved_indicator_codes=approved_codes,
            country_classification=Path(args.country_classification) if args.country_classification else None,
            approved_indicator_manifest=Path(args.indicator_manifest) if args.indicator_manifest else None,
            human_source_verified=bool(args.human_source_verified),
            license_verified=bool(args.license_verified),
            verification_date_iso=args.verification_date,
        )
    elif args.dataset == "unodc_crime":
        report, bundle = run_unodc_crime_dry_run(
            xlsx_path=input_path,
            sheet_name=args.sheet,
            header_row_1indexed=args.header_row,
            approved_combinations=Path(args.approved_combinations) if args.approved_combinations else None,
            staging_csv_out=Path(args.stage_csv_out) if args.stage_csv_out else None,
            human_source_verified=bool(args.human_source_verified),
            license_verified=bool(args.license_verified),
            verification_date_iso=args.verification_date,
        )
    elif args.dataset == "pcos_clinical":
        if not args.confirm_provenance or not args.confirm_reuse_permission:
            print(
                json.dumps({
                    "error": "PCOS clinical profiling requires both --confirm-provenance and --confirm-reuse-permission.",
                    "records_loaded": 0,
                }),
                file=sys.stderr,
            )
            return 2
        report = profile_pcos_clinical_dataset(
            input_path,
            provenance_confirmed=True,
            reuse_permission_confirmed=True,
        )
    elif args.dataset == "pcos_supplementary":
        report = inspect_pcos_supplementary_workbook(input_path)
    else:
        if not args.collection:
            parser.error("--collection is required when --dataset firestore_resources")
        report, firestore_docs = run_firestore_resources_dry_run(
            json_path=input_path,
            collection=args.collection,
        )

    if args.loading_plan_out:
        if args.dataset == "firestore_resources" and firestore_docs is not None and args.collection:
            try:
                plan = build_controlled_firestore_loading_plan(
                    args.collection,
                    firestore_docs,
                    pipeline_name=report.pipeline_name,
                    source_file=report.source_file,
                    records_read=report.records_read,
                    records_rejected=report.records_rejected,
                )
            except ValueError as exc:
                print(json.dumps({"error": str(exc)}), file=sys.stderr)
                return 2
        elif args.dataset in {"world_bank_gbv", "unodc_crime"} and bundle is not None:
            load_source_file = report.source_file
            load_source_format = report.source_format
            if args.dataset == "unodc_crime":
                staging = bundle["staging_metadata"].get("excel_to_csv_staging")
                if not staging or not staging.get("staged_csv_file"):
                    print(
                        json.dumps({
                            "error": "UNODC controlled loading plan requires --stage-csv-out so etl_logs.source_format satisfies ('csv', 'json')."
                        }),
                        file=sys.stderr,
                    )
                    return 2
                load_source_file = str(staging["staged_csv_file"])
                load_source_format = "csv"

            try:
                plan = build_controlled_postgres_loading_plan(
                    bundle["db_payload"],
                    pipeline_name=report.pipeline_name,
                    source_file=load_source_file,
                    source_format=load_source_format,
                    records_read=report.records_read,
                    records_rejected=report.records_rejected,
                )
            except ValueError as exc:
                print(json.dumps({"error": str(exc)}), file=sys.stderr)
                return 2
        else:
            print(
                json.dumps({"error": "--loading-plan-out is only supported for world_bank_gbv, staged unodc_crime, and firestore_resources."}),
                file=sys.stderr,
            )
            return 2

        plan_path = Path(args.loading_plan_out)
        plan_path.parent.mkdir(parents=True, exist_ok=True)
        plan_path.write_text(json.dumps(plan, indent=2), encoding="utf-8")

    if args.report_out:
        write_privacy_safe_report(report, Path(args.report_out))

    print(json.dumps(serialize_report(report), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
