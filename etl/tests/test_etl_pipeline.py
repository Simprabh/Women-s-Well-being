from __future__ import annotations

import csv
import hashlib
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

from etl.adapters.firestore_resources import run_firestore_resources_dry_run
from etl.adapters.pcos_clinical import profile_pcos_clinical_dataset
from etl.adapters.pcos_supplementary import inspect_pcos_supplementary_workbook
from etl.adapters.unodc_crime import (
    inspect_unodc_workbook,
    run_unodc_crime_dry_run,
    stage_unodc_xlsx_to_csv,
)
from etl.adapters.world_bank_gbv import (
    DEFAULT_PRIORITY_GBV_INDICATOR_CODES,
    run_world_bank_gbv_dry_run,
)
from etl.cli import main as cli_main
from etl.controlled_firestore_loader import (
    _assert_not_reader_service_account,
    execute_approved_firestore_load,
    prepare_firestore_batch_loading_bundle,
)
from etl.load_plan import (
    build_controlled_firestore_loading_plan,
    build_controlled_postgres_loading_plan,
    validate_db_payload_integrity,
)
from etl.report import reconcile_etl_report, serialize_report
from etl.validate import (
    validate_etl_log_record,
    validate_measurement_unit,
    validate_reporting_year,
)


def _col_name(idx_0: int) -> str:
    letters = ""
    n = idx_0 + 1
    while n > 0:
        n, rem = divmod(n - 1, 26)
        letters = chr(65 + rem) + letters
    return letters


def _write_minimal_xlsx(path: Path, sheets: dict[str, list[list[object]]]) -> None:
    """Create a valid OOXML .xlsx test fixture without requiring external packages."""
    sheet_names = list(sheets.keys())
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        content_types = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>',
            '<Default Extension="xml" ContentType="application/xml"/>',
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
        ]
        for idx in range(1, len(sheet_names) + 1):
            content_types.append(
                f'<Override PartName="/xl/worksheets/sheet{idx}.xml" '
                'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            )
        content_types.append("</Types>")
        zf.writestr("[Content_Types].xml", "".join(content_types))

        zf.writestr(
            "_rels/.rels",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            "</Relationships>",
        )

        wb_sheets = "".join(
            f'<sheet name="{escape(name)}" sheetId="{i}" r:id="rId{i}"/>'
            for i, name in enumerate(sheet_names, start=1)
        )
        zf.writestr(
            "xl/workbook.xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            f"<sheets>{wb_sheets}</sheets></workbook>",
        )

        wb_rels = "".join(
            f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{i}.xml"/>'
            for i in range(1, len(sheet_names) + 1)
        )
        zf.writestr(
            "xl/_rels/workbook.xml.rels",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            f"{wb_rels}</Relationships>",
        )

        for idx, name in enumerate(sheet_names, start=1):
            rows_xml: list[str] = []
            for r_idx, row in enumerate(sheets[name], start=1):
                cells_xml: list[str] = []
                for c_idx, val in enumerate(row):
                    if val is None:
                        continue
                    ref = f"{_col_name(c_idx)}{r_idx}"
                    if isinstance(val, bool):
                        cells_xml.append(f'<c r="{ref}" t="b"><v>{1 if val else 0}</v></c>')
                    elif isinstance(val, (int, float)):
                        cells_xml.append(f'<c r="{ref}"><v>{val}</v></c>')
                    else:
                        cells_xml.append(
                            f'<c r="{ref}" t="inlineStr"><is><t>{escape(str(val))}</t></is></c>'
                        )
                rows_xml.append(f'<row r="{r_idx}">{"".join(cells_xml)}</row>')

            zf.writestr(
                f"xl/worksheets/sheet{idx}.xml",
                '<?xml version="1.0" encoding="UTF-8"?>'
                '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                f'<sheetData>{"".join(rows_xml)}</sheetData></worksheet>',
            )


class SafeStrideEtlTests(unittest.TestCase):
    def test_reporting_year_and_measurement_unit_validation(self) -> None:
        self.assertEqual(validate_reporting_year(1989)[0], False)
        self.assertEqual(validate_reporting_year("1990")[0], True)
        self.assertEqual(validate_reporting_year(2101)[0], False)
        self.assertEqual(validate_measurement_unit(None)[2], "missing_measurement_unit")
        self.assertEqual(validate_measurement_unit("scale 1-7")[2], "unsupported_measurement_unit")
        self.assertEqual(validate_measurement_unit("1=yes;0=no")[2], "unsupported_measurement_unit")
        self.assertEqual(validate_measurement_unit("percentage"), (True, "percentage", None))

    def test_world_bank_gbv_csv_extraction_validation_and_gates(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            violence_path = tmp_dir / "violence.csv"
            metadata_path = tmp_dir / "Metadata.csv"
            contextual_path = tmp_dir / "Contextual_Indicators.csv"
            contextual_path.write_text("col\n1\n", encoding="utf-8")

            with metadata_path.open("w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Indicator Code", "Indicator Name", "Long Definition", "Unit of Measure", "License Type"])
                w.writerow(["SG.VAW.1549.ZS", "Women experiencing violence (%)", "Survey prevalence of physical or sexual violence.", "percentage", "CC BY-4.0"])
                w.writerow(["SG.NO.UNIT", "Indicator without unit", "Missing measurement unit test indicator.", "", "CC BY-4.0"])

            with violence_path.open("w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Indicator Name", "Indicator Code", "Country Name", "Country Code", "Year", "Value"])
                # Valid row
                w.writerow(["Women experiencing violence (%)", "SG.VAW.1549.ZS", "Kenya", "KEN", "2022", "34.2"])
                # Duplicate of valid row
                w.writerow(["Women experiencing violence (%)", "SG.VAW.1549.ZS", "Kenya", "KEN", "2022", "34.2"])
                # Regional aggregate
                w.writerow(["Women experiencing violence (%)", "SG.VAW.1549.ZS", "World", "WLD", "2022", "27.0"])
                # Pre-1990 year
                w.writerow(["Women experiencing violence (%)", "SG.VAW.1549.ZS", "Ghana", "GHA", "1988", "22.0"])
                # Percentage > 100
                w.writerow(["Women experiencing violence (%)", "SG.VAW.1549.ZS", "Peru", "PER", "2021", "112.5"])
                # Non-numeric value
                w.writerow(["Women experiencing violence (%)", "SG.VAW.1549.ZS", "Chile", "CHL", "2021", "not_a_num"])
                # Missing measurement unit -> awaiting human review (not invalid data)
                w.writerow(["Indicator without unit", "SG.NO.UNIT", "Kenya", "KEN", "2022", "10.0"])

            with self.assertRaises(ValueError):
                run_world_bank_gbv_dry_run(
                    violence_path,
                    metadata_path,
                    contextual_csv_path=contextual_path,
                )

            report_unverified, bundle_unverified = run_world_bank_gbv_dry_run(
                violence_path,
                metadata_path,
            )
            self.assertEqual(report_unverified.records_extracted, 7)
            self.assertEqual(report_unverified.records_structurally_valid, 1)
            self.assertEqual(report_unverified.records_rejected_data_quality, 4)
            self.assertEqual(report_unverified.records_excluded_by_policy, 1)
            self.assertEqual(report_unverified.records_awaiting_human_review, 2)
            self.assertEqual(report_unverified.records_prepared_for_loading, 0)
            self.assertEqual(report_unverified.records_loaded, 0)
            self.assertEqual(bundle_unverified["db_payload"]["verified_sources"], [])
            self.assertTrue(reconcile_etl_report(report_unverified)["reconciled"])

            report_verified, bundle_verified = run_world_bank_gbv_dry_run(
                violence_path,
                metadata_path,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-06",
            )
            self.assertEqual(report_verified.records_prepared_for_loading, 1)
            self.assertEqual(report_verified.records_loaded, 0)
            self.assertTrue(reconcile_etl_report(report_verified)["reconciled"])
            stat = bundle_verified["db_payload"]["gbv_statistics"][0]
            self.assertNotIn("country_code", stat)
            self.assertEqual(stat["sex_scope"], "Female")
            self.assertIsNone(stat["age_group"])

    def test_world_bank_corrected_units_demographics_and_indicator_relevance_allowlist(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            violence_path = tmp_dir / "violence.csv"
            metadata_path = tmp_dir / "Metadata.csv"

            with metadata_path.open("w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Indicator Code", "Indicator Name", "Long Definition", "Unit of Measure", "License Type"])
                w.writerow(["SG.VAW.1549.ME.ZS", "Women experiencing partner violence (%)", "Priority intimate partner violence indicator definition.", "% of women ages 15-49", "CC BY-4.0"])
                w.writerow(["SG.VAW.1549.LT.ME.ZS", "Lifetime partner violence (%)", "Priority lifetime intimate partner violence indicator.", "% of women ages 20-24", "CC BY-4.0"])
                w.writerow(["SH.HOM.FE", "Female homicide rate", "Verified female homicide rate per 100,000 female population.", "Per 100,000 female population", "CC BY-4.0"])
                w.writerow(["SH.HOM.MA", "Male homicide rate", "Verified male homicide rate per 100,000 male population.", "Per 100,000 male population", "CC BY-4.0"])
                w.writerow(["VC.IHR.PSRC.P5", "Intentional homicide rate", "General intentional homicide rate per 100,000 population.", "Rate per 100,000 population", "CC BY-4.0"])
                w.writerow(["SG.ATT.SUICIDE", "Suicide mortality (non-GBV)", "General mortality measure excluded from GBV allowlist.", "Per 100,000 population", "CC BY-4.0"])
                w.writerow(["SG.UNKNOWN.UNIT", "Unknown unit indicator", "Has an unsupported unit awaiting human review.", "Years of schooling", "CC BY-4.0"])

            with violence_path.open("w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Indicator Name", "Indicator Code", "Country Name", "Country Code", "Year", "Value"])
                w.writerow(["Women experiencing partner violence (%)", "SG.VAW.1549.ME.ZS", "Kenya", "KEN", "2022", "24.5"])
                w.writerow(["Lifetime partner violence (%)", "SG.VAW.1549.LT.ME.ZS", "Kenya", "KEN", "2022", "38.1"])
                w.writerow(["Female homicide rate", "SH.HOM.FE", "Kenya", "KEN", "2022", "2.3"])
                w.writerow(["Male homicide rate", "SH.HOM.MA", "Kenya", "KEN", "2022", "5.1"])
                w.writerow(["Intentional homicide rate", "VC.IHR.PSRC.P5", "Kenya", "KEN", "2022", "4.0"])
                w.writerow(["Suicide mortality (non-GBV)", "SG.ATT.SUICIDE", "Kenya", "KEN", "2022", "6.2"])
                w.writerow(["Unknown unit indicator", "SG.UNKNOWN.UNIT", "Kenya", "KEN", "2022", "9.5"])

            # 1. Full unit check without relevance filter: all 5 rate/percentage units map cleanly,
            #    while "Years of schooling" goes to awaiting_human_review (NOT data quality)
            report_all, bundle_all = run_world_bank_gbv_dry_run(
                violence_path,
                metadata_path,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-06",
            )
            self.assertEqual(report_all.records_rejected_data_quality, 0)
            self.assertEqual(report_all.records_awaiting_human_review, 1)
            self.assertEqual(
                report_all.validation_failure_categories["unsupported_measurement_unit_requires_review"],
                1,
            )
            self.assertEqual(report_all.records_prepared_for_loading, 6)
            stats_by_code = {s["indicator_code"]: s for s in bundle_all["db_payload"]["gbv_statistics"]}
            self.assertEqual(stats_by_code["SG.VAW.1549.ME.ZS"]["sex_scope"], "Female")
            self.assertEqual(stats_by_code["SG.VAW.1549.ME.ZS"]["age_group"], "15-49")
            self.assertEqual(stats_by_code["SG.VAW.1549.LT.ME.ZS"]["sex_scope"], "Female")
            self.assertEqual(stats_by_code["SG.VAW.1549.LT.ME.ZS"]["age_group"], "20-24")
            self.assertEqual(stats_by_code["SH.HOM.FE"]["sex_scope"], "Female")
            self.assertEqual(stats_by_code["SH.HOM.MA"]["sex_scope"], "Male")

            # 2. Controlled relevance filter to prioritized GBV indicator codes only:
            #    out-of-scope rows are policy exclusions, not invalid data
            report_prio, bundle_prio = run_world_bank_gbv_dry_run(
                violence_path,
                metadata_path,
                approved_indicator_codes=DEFAULT_PRIORITY_GBV_INDICATOR_CODES,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-06",
            )
            self.assertEqual(report_prio.records_rejected_data_quality, 0)
            self.assertEqual(report_prio.records_excluded_by_policy, 5)
            self.assertEqual(
                report_prio.validation_failure_categories["indicator_excluded_by_relevance_policy"],
                5,
            )
            self.assertEqual(report_prio.records_prepared_for_loading, 2)
            self.assertTrue(reconcile_etl_report(report_prio)["reconciled"])
            self.assertEqual(
                {s["indicator_code"] for s in bundle_prio["db_payload"]["gbv_statistics"]},
                {"SG.VAW.1549.ME.ZS", "SG.VAW.1549.LT.ME.ZS"},
            )

    def test_world_bank_unit_frequency_conflict_fallback_and_configurable_geography(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            violence_path = tmp_dir / "violence.csv"
            metadata_path = tmp_dir / "Metadata.csv"

            with metadata_path.open("w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Indicator Code", "Indicator Name", "Long Definition", "Unit of Measure", "License Type"])
                w.writerow(["SG.CONFLICT", "Conflict indicator (%)", "Valid long definition one.", "percentage", "CC BY-4.0"])
                w.writerow(["SG.CONFLICT", "Conflict indicator (%)", "Valid long definition two.", "count", "CC BY-4.0"])
                w.writerow(["SG.UNIT.MISMATCH", "Prevalence (%)", "Long valid definition for mismatch test.", "count", "CC BY-4.0"])
                w.writerow(["SG.NO.DEF", "Valid unit (%)", "", "percentage", "CC BY-4.0"])
                w.writerow(["SG.RESTRICTED", "Restricted (%)", "Valid definition with restricted license.", "percentage", "All Rights Reserved - Proprietary"])
                w.writerow(["SG.OK", "Clean indicator (%)", "Verified survey prevalence measure.", "percentage", "CC BY-4.0"])

            with violence_path.open("w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Indicator Name", "Indicator Code", "Country Name", "Country Code", "Year", "Value"])
                w.writerow(["Conflict indicator (%)", "SG.CONFLICT", "Kenya", "KEN", "2022", "12.0"])
                w.writerow(["Prevalence (%)", "SG.UNIT.MISMATCH", "Kenya", "KEN", "2022", "15.0"])
                w.writerow(["Valid unit (%)", "SG.NO.DEF", "Kenya", "KEN", "2022", "20.0"])
                w.writerow(["Restricted (%)", "SG.RESTRICTED", "Kenya", "KEN", "2022", "18.0"])
                w.writerow(["Clean indicator (%)", "SG.OK", "Unknownland", "ZZZ", "2022", "25.0"])
                w.writerow(["Clean indicator (%)", "SG.OK", "Custom Country", "CUS", "2022", "30.0"])

            report, bundle = run_world_bank_gbv_dry_run(
                violence_path,
                metadata_path,
                country_classification={"CUS": "country"},
                approved_indicator_manifest={
                    "SG.OK": {"source_verified": True, "license_verified": True},
                },
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-06",
            )
            self.assertEqual(report.validation_failure_categories["conflicting_indicator_metadata"], 1)
            self.assertEqual(report.validation_failure_categories["conflicting_indicator_unit_metadata"], 1)
            self.assertEqual(report.validation_failure_categories["missing_indicator_definition_requires_review"], 1)
            self.assertEqual(report.validation_failure_categories["license_restricted_excluded"], 1)
            self.assertEqual(report.validation_failure_categories["unclassified_geography_requires_review"], 1)
            self.assertEqual(report.records_prepared_for_loading, 1)
            self.assertEqual(bundle["db_payload"]["gbv_statistics"][0]["region_or_country"], "Custom Country")
            self.assertTrue(len(bundle["staging_metadata"]["measurement_unit_frequency_report"]) >= 5)
            self.assertTrue(reconcile_etl_report(report)["reconciled"])

    def test_world_bank_rejects_oversized_identifiers_without_truncation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            v_path = tmp_dir / "v.csv"
            m_path = tmp_dir / "m.csv"
            long_country = "C" * 130

            with m_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Code", "Indicator Name", "Long Definition", "Unit of Measure"],
                    ["SG.OK", "Clean (%)", "Valid long definition for length check.", "percentage"],
                ])
            with v_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Name", "Indicator Code", "Country Name", "Country Code", "Year", "Value"],
                    ["Clean (%)", "SG.OK", long_country, "KEN", "2022", "10.0"],
                ])

            report, bundle = run_world_bank_gbv_dry_run(
                v_path,
                m_path,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-06",
            )
            self.assertEqual(report.records_rejected_data_quality, 1)
            self.assertEqual(report.records_prepared_for_loading, 0)
            self.assertEqual(bundle["db_payload"]["gbv_statistics"], [])
            self.assertIn("exceeds_postgres_column_length_gbv_statistics.region_or_country", report.validation_failure_categories)

    def test_unodc_seven_field_source_approval_row_refs_overlap_and_staging(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            xlsx_path = tmp_dir / "synthetic_unodc.xlsx"
            staged_csv = tmp_dir / "unodc_staged.csv"
            _write_minimal_xlsx(
                xlsx_path,
                {
                    "CrimeStats": [
                        ["UNODC Synthetic Test Export"],
                        [None],
                        ["Country", "Indicator", "Dimension", "Category", "Sex", "Age", "Unit of measurement", "Source", "Year", "Value"],
                        # Row 4: Approved Female Sexual Violence Victims (Source CTS)
                        ["Kenya", "Victims of sexual violence", "Victims", "Sexual violence", "Female", "Total", "Rate per 100,000 population", "CTS", 2021, 14.5],
                        # Row 5: Exact same 6 fields EXCEPT different Source="National Police" -> MUST NOT be approved
                        ["Kenya", "Victims of sexual violence", "Victims", "Sexual violence", "Female", "Total", "Rate per 100,000 population", "National Police", 2021, 15.1],
                        # Row 6: Overlapping Sex=Total from Source=CTS -> blocked against double counting
                        ["Kenya", "Victims of sexual violence", "Victims", "Sexual violence", "Total", "Total", "Rate per 100,000 population", "CTS", 2021, 16.0],
                        # Row 7: Unapproved Robbery
                        ["Kenya", "Violent offences", "Recorded offences", "Robbery", "Total", "Total", "Counts", "CTS", 2021, 100],
                    ]
                },
            )

            inspection = inspect_unodc_workbook(xlsx_path)
            self.assertEqual(inspection.sheet_names, ["CrimeStats"])
            self.assertEqual(inspection.sheets[0].detected_header_row, 3)

            # Reject incomplete 6-field approval tuple
            with self.assertRaises(ValueError):
                run_unodc_crime_dry_run(
                    xlsx_path,
                    approved_combinations={("Victims of sexual violence", "Victims", "Sexual violence", "Female", "Total", "Rate per 100,000 population")},
                )

            approved_7 = {
                ("Victims of sexual violence", "Victims", "Sexual violence", "Female", "Total", "Rate per 100,000 population", "CTS"),
                ("Victims of sexual violence", "Victims", "Sexual violence", "Total", "Total", "Rate per 100,000 population", "CTS"),
            }
            report_approved, bundle_approved = run_unodc_crime_dry_run(
                xlsx_path,
                approved_combinations=approved_7,
                staging_csv_out=staged_csv,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-06",
            )
            # Only Row 4 (Source='CTS') is prepared; Row 5 (Source='National Police') & Row 7 await review; Row 6 is policy-blocked
            self.assertEqual(report_approved.records_prepared_for_loading, 1)
            self.assertEqual(report_approved.records_excluded_by_policy, 1)
            self.assertEqual(report_approved.records_awaiting_human_review, 2)
            self.assertEqual(report_approved.records_loaded, 0)
            self.assertTrue(reconcile_etl_report(report_approved)["reconciled"])
            self.assertTrue(any(s.row_reference == "excel_row_5" for s in report_approved.rejected_samples))
            self.assertTrue(any(s.row_reference == "excel_row_6" for s in report_approved.rejected_samples))
            self.assertIn("Victims", bundle_approved["db_payload"]["gbv_indicators"][0]["indicator_name"])

            staging = bundle_approved["staging_metadata"]["excel_to_csv_staging"]
            self.assertTrue(staged_csv.is_file())
            self.assertEqual(
                staging["original_workbook_sha256"],
                hashlib.sha256(xlsx_path.read_bytes()).hexdigest(),
            )
            self.assertEqual(
                staging["staged_csv_sha256"],
                hashlib.sha256(staged_csv.read_bytes()).hexdigest(),
            )
            self.assertEqual(staging["header_row_1indexed"], 3)
            self.assertEqual(stage_unodc_xlsx_to_csv(xlsx_path, staged_csv)["staged_row_count"], 4)

    def test_controlled_postgres_loading_plan_validation_and_fk_resolution(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            v_path = tmp_dir / "violence.csv"
            m_path = tmp_dir / "Metadata.csv"
            plan_out = tmp_dir / "plan.json"

            with m_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Code", "Indicator Name", "Long Definition", "Unit of Measure"],
                    ["SG.VAW.1549.ME.ZS", "Partner violence (%)", "Intimate partner violence prevalence among women aged 15-49.", "% of women ages 15-49"],
                ])
            with v_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Name", "Indicator Code", "Country Name", "Country Code", "Year", "Value"],
                    ["Partner violence (%)", "SG.VAW.1549.ME.ZS", "Kenya", "KEN", "2022", "24.5"],
                ])

            # 1. Unverified payload cannot generate a loading plan
            report_unver, bundle_unver = run_world_bank_gbv_dry_run(v_path, m_path)
            with self.assertRaises(ValueError):
                build_controlled_postgres_loading_plan(
                    bundle_unver["db_payload"],
                    pipeline_name=report_unver.pipeline_name,
                    source_file=report_unver.source_file,
                    source_format=report_unver.source_format,
                    records_read=report_unver.records_read,
                )

            # 2. Verified payload passes integrity checks & generates atomic BEGIN/COMMIT SQL template
            report_ver, bundle_ver = run_world_bank_gbv_dry_run(
                v_path,
                m_path,
                approved_indicator_codes={"SG.VAW.1549.ME.ZS"},
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-06",
            )
            ok, errs = validate_db_payload_integrity(
                bundle_ver["db_payload"],
                pipeline_name=report_ver.pipeline_name,
                source_file=report_ver.source_file,
                source_format="csv",
            )
            self.assertTrue(ok, errs)

            # 3. Broken FK indicator_code fails validation immediately
            broken_payload = json.loads(json.dumps(bundle_ver["db_payload"]))
            broken_payload["gbv_statistics"][0]["indicator_code"] = "MISSING.CODE"
            ok_broken, errs_broken = validate_db_payload_integrity(
                broken_payload,
                pipeline_name=report_ver.pipeline_name,
                source_file=report_ver.source_file,
                source_format="csv",
            )
            self.assertFalse(ok_broken)
            self.assertTrue(any("unresolved_fk_indicator_code" in e for e in errs_broken))

            # 4. CLI emits reviewable loading plan without modifying records_loaded=0
            rc = cli_main([
                "--dataset", "world_bank_gbv",
                "--input", str(v_path),
                "--metadata", str(m_path),
                "--use-priority-indicators",
                "--human-source-verified",
                "--license-verified",
                "--verification-date", "2026-12-06",
                "--loading-plan-out", str(plan_out),
            ])
            self.assertEqual(rc, 0)
            saved_plan = json.loads(plan_out.read_text(encoding="utf-8"))
            self.assertFalse(saved_plan["database_writes_executed"])
            self.assertTrue(saved_plan["schema_validation_passed"])
            self.assertIn("BEGIN;", saved_plan["sql_template"])
            self.assertIn("uq_gbv_statistics_natural_key", saved_plan["sql_template"])
            self.assertIn("GET DIAGNOSTICS v_row_inserted = ROW_COUNT", saved_plan["sql_template"])
            self.assertIn("COMMIT;", saved_plan["sql_template"])

    def test_etl_logs_compatibility_blocks_local_only_and_dry_runs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pcos_csv = Path(tmp) / "PCOS_data_without_infertility.csv"
            with pcos_csv.open("w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Sl. No", "Patient File No.", "PCOS (Y/N)"])
                for i in range(6):
                    w.writerow([str(i + 1), f"PAT-{i}", "1"])

            report = profile_pcos_clinical_dataset(
                pcos_csv,
                provenance_confirmed=True,
                reuse_permission_confirmed=True,
            )
            serialized = serialize_report(report)
            compat = serialized["etl_logs_compatibility"]
            self.assertFalse(compat["eligible_for_etl_logs"])
            self.assertFalse(compat["database_compatible"])
            self.assertIsNone(compat["candidate_row"])

            ok_bad, errs_bad = validate_etl_log_record({
                "pipeline_name": "pcos_local",
                "source_file": "x.xlsx",
                "source_format": "xlsx",
                "target_store": "local_only",
                "records_read": 5,
                "records_valid": 5,
                "records_loaded": 0,
                "records_rejected": 0,
                "processing_duration_ms": 10,
                "status": "success",
                "started_at": "2026-12-06T00:00:00Z",
                "completed_at": "2026-12-06T00:00:01Z",
            })
            self.assertFalse(ok_bad)
            self.assertIn("chk_etl_logs_source_format_violation", errs_bad)
            self.assertIn("chk_etl_logs_target_store_violation", errs_bad)
            self.assertIn("chk_etl_logs_completion_counts_success_violation", errs_bad)

    def test_pcos_clinical_privacy_gates_and_supplementary_html_bold_normalization(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pcos_csv = Path(tmp) / "PCOS_data_without_infertility.csv"
            with pcos_csv.open("w", encoding="utf-8", newline="") as f:
                w = csv.writer(f)
                w.writerow(["Sl. No", "Patient File No.", "Hospital Name", "PCOS (Y/N)", "AMH(ng/mL)", "Age (yrs)", ""])
                w.writerow(["1", "PAT-999123", "ClinicA", "1", "2.1", "28", ""])
                w.writerow(["2", "PAT-999124", "ClinicA", "1", "2.2", "29", ""])
                w.writerow(["3", "PAT-999125", "ClinicA", "1", "2.3", "30", ""])
                w.writerow(["4", "PAT-999126", "ClinicA", "1", "2.4", "31", ""])
                w.writerow(["5", "PAT-999127", "ClinicA", "1", "2.5", "32", ""])
                w.writerow(["6", "PAT-999128", "ClinicB", "0", "3.4", "27", ""])
                w.writerow(["7", "PAT-999129", "ClinicB", "0", "3.5", "26", ""])
                w.writerow(["8", "PAT-999130", "ClinicB", "1", "1.99.", "25", ""])
                w.writerow(["9", "PAT-999131", "ClinicB", "", "4.0", "", ""])

            with self.assertRaises(PermissionError):
                profile_pcos_clinical_dataset(pcos_csv)

            report = profile_pcos_clinical_dataset(
                pcos_csv,
                provenance_confirmed=True,
                reuse_permission_confirmed=True,
            )
            serialized = json.dumps(serialize_report(report))

            self.assertEqual(report.records_extracted, 9)
            self.assertEqual(report.records_rejected_data_quality, 2)
            self.assertEqual(report.records_excluded_by_policy, 7)
            self.assertEqual(report.records_prepared_for_loading, 0)
            self.assertEqual(report.records_loaded, 0)
            self.assertTrue(reconcile_etl_report(report)["reconciled"])
            self.assertTrue(report.lineage["diagnosis_label_summary"]["small_cell_suppression_applied"])
            self.assertNotIn("PAT-999123", serialized)
            self.assertNotIn("ClinicA", serialized)
            self.assertNotIn("1.99.", serialized)

            # Supplementary workbook HTML bold-tag normalization + unimputed p-values
            supp_xlsx = Path(tmp) / "PCOS_Clinical_Data.xlsx"
            _write_minimal_xlsx(
                supp_xlsx,
                {
                    "Summary": [
                        ["<b>Variable</b>", "<b>Control</b>", "<b>PCOS</b>", "<b>p value</b>"],
                        ["Age", "26.5", "28.9", None],
                        ["BMI", "22.1", "26.4", "0.004"],
                    ]
                },
            )
            supp_report = inspect_pcos_supplementary_workbook(supp_xlsx)
            self.assertEqual(supp_report.records_prepared_for_loading, 0)
            self.assertEqual(supp_report.records_loaded, 0)
            self.assertFalse(supp_report.lineage["combined_with_individual_clinical_data"])
            self.assertFalse(supp_report.lineage["p_value_imputation_performed"])
            self.assertEqual(supp_report.lineage["missing_p_value_cells_count"], 1)
            self.assertEqual(
                supp_report.lineage["sheets"][0]["original_column_names"],
                ["<b>Variable</b>", "<b>Control</b>", "<b>PCOS</b>", "<b>p value</b>"],
            )
            self.assertEqual(
                supp_report.lineage["sheets"][0]["normalized_column_names"],
                ["Variable", "Control", "PCOS", "p value"],
            )
            self.assertTrue(reconcile_etl_report(supp_report)["reconciled"])

    def test_firestore_json_validation_deterministic_ids_and_reconciliation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            json_path = Path(tmp) / "awareness.json"
            items = [
                {
                    "title": "Online Privacy Checklist",
                    "summary": "Practical digital safety measures.",
                    "content": "Review account recovery settings.",
                    "category": "digital_safety",
                    "source_name": "UN Women",
                    "source_url": "https://www.unwomen.org/en/digital-safety-1",
                    "language": "en",
                    "tags": ["digital_safety"],
                    "verification_status": "verified",
                    "is_published": True,
                    "is_synthetic": False,
                    "human_verified": True,
                    "created_at": "2026-12-01T10:00:00Z",
                    "updated_at": "2026-12-01T10:00:00Z",
                    "last_verified_at": "2026-12-01T10:00:00Z",
                },
                {
                    "title": "Social Media Location Hygiene",
                    "summary": "Manage geolocation tags safely.",
                    "content": "Disable location metadata on camera uploads.",
                    "category": "digital_safety",
                    "source_name": "UN Women",
                    "source_url": "https://www.unwomen.org/en/digital-safety-2",
                    "language": "en",
                    "tags": ["privacy"],
                    "verification_status": "verified",
                    "is_published": True,
                    "is_synthetic": False,
                    "human_verified": True,
                    "created_at": "2026-12-01T10:00:00Z",
                    "updated_at": "2026-12-01T10:00:00Z",
                    "last_verified_at": "2026-12-01T10:00:00Z",
                },
                {
                    "id": "demo_awareness_001",
                    "title": "Demo",
                    "summary": "Demo",
                    "content": "Demo",
                    "category": "personal_safety",
                    "source_name": "SafeStride Demo",
                    "source_url": "https://www.unwomen.org/",
                    "language": "en",
                    "tags": ["safety"],
                    "verification_status": "verified",
                    "is_published": True,
                    "is_synthetic": False,
                    "human_verified": True,
                    "created_at": "2026-12-01T10:00:00Z",
                    "updated_at": "2026-12-01T10:00:00Z",
                    "last_verified_at": "2026-12-01T10:00:00Z",
                },
                {
                    "title": "Unchecked Guide",
                    "summary": "Unchecked",
                    "content": "Unchecked",
                    "category": "digital_safety",
                    "source_name": "Org",
                    "source_url": "https://www.unwomen.org/unchecked",
                    "language": "en",
                    "tags": ["safety"],
                    "verification_status": "verified",
                    "is_published": True,
                    "is_synthetic": False,
                    "created_at": "2026-12-01T10:00:00Z",
                    "updated_at": "2026-12-01T10:00:00Z",
                    "last_verified_at": "2026-12-01T10:00:00Z",
                },
            ]
            json_path.write_text(json.dumps(items), encoding="utf-8")

            report, docs = run_firestore_resources_dry_run(json_path, "awareness_articles")
            self.assertEqual(report.records_extracted, 4)
            self.assertEqual(report.records_excluded_by_policy, 1)
            self.assertEqual(report.records_awaiting_human_review, 1)
            self.assertEqual(report.records_prepared_for_loading, 2)
            self.assertEqual(report.records_loaded, 0)
            self.assertEqual(len(docs), 2)
            self.assertNotIn("demo_awareness_001", docs)
            self.assertTrue(reconcile_etl_report(report)["reconciled"])

    def test_cli_blocks_unsafe_flags_and_runs_dry_run(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pcos_csv = Path(tmp) / "pcos.csv"
            pcos_csv.write_text("PCOS (Y/N)\n1\n0\n", encoding="utf-8")
            report_out = Path(tmp) / "report.json"

            exit_blocked = cli_main([
                "--dataset",
                "pcos_clinical",
                "--input",
                str(pcos_csv),
                "--confirm-provenance",
                "--confirm-reuse-permission",
                "--execute-writes",
            ])
            self.assertEqual(exit_blocked, 2)

            exit_no_prov = cli_main([
                "--dataset",
                "pcos_clinical",
                "--input",
                str(pcos_csv),
            ])
            self.assertEqual(exit_no_prov, 2)

            exit_ok = cli_main([
                "--dataset",
                "pcos_clinical",
                "--input",
                str(pcos_csv),
                "--confirm-provenance",
                "--confirm-reuse-permission",
                "--report-out",
                str(report_out),
            ])
            self.assertEqual(exit_ok, 0)
            saved = json.loads(report_out.read_text(encoding="utf-8"))
            self.assertEqual(saved["dry_run"], True)
            self.assertEqual(saved["records_loaded"], 0)
            self.assertEqual(saved["reconciliation"]["reconciled"], True)
            self.assertEqual(saved["etl_logs_compatibility"]["database_compatible"], False)

    def test_prompt19_official_firestore_resource_candidates_and_controlled_load_gates(self) -> None:
        res_dir = Path("etl/resources")
        collections = (
            "awareness_articles",
            "self_defence_resources",
            "pcos_resources",
            "gbv_support_resources",
            "helplines",
        )
        # Isolate approval-state tests from the mutable production resource files.
        fixture_dir = tempfile.TemporaryDirectory()
        self.addCleanup(fixture_dir.cleanup)
        collection_files: dict[str, Path] = {}
        for col in collections:
            source = res_dir / f"{col}.json"
            self.assertTrue(source.is_file(), f"Missing {source}")
            items = json.loads(source.read_text(encoding="utf-8"))
            self.assertEqual(len(items), 1, col)
            items[0]["verification_status"] = "unverified"
            items[0]["is_published"] = False
            items[0]["human_verified"] = False
            items[0]["last_verified_at"] = None
            fixture_path = Path(fixture_dir.name) / f"{col}.json"
            fixture_path.write_text(json.dumps(items), encoding="utf-8")
            collection_files[col] = fixture_path

        # 1. Each isolated resource fixture passes Stage 1 validation yet remains unpublished/unverified
        first_ids: dict[str, str] = {}
        for col, json_path in collection_files.items():
            self.assertTrue(json_path.is_file(), f"Missing {json_path}")
            report, docs = run_firestore_resources_dry_run(json_path, col)
            self.assertEqual(report.records_extracted, 1, col)
            self.assertEqual(report.records_structurally_valid, 1, col)
            self.assertEqual(report.records_rejected_data_quality, 0, col)
            self.assertEqual(report.records_awaiting_human_review, 1, col)
            self.assertEqual(report.records_prepared_for_loading, 0, col)
            self.assertEqual(report.records_loaded, 0, col)
            self.assertEqual(docs, {}, col)
            self.assertTrue(reconcile_etl_report(report)["reconciled"], col)

            candidates = report.lineage["stage1_candidate_ids"]
            self.assertEqual(len(candidates), 1, col)
            doc_id = candidates[0]["deterministic_doc_id"]
            self.assertNotEqual(doc_id, "demo_awareness_001")
            first_ids[col] = doc_id

            # CLI refuses loading plan generation while resource is unverified
            rc_blocked = cli_main([
                "--dataset", "firestore_resources",
                "--collection", col,
                "--input", str(json_path),
                "--loading-plan-out", str(json_path.parent / f"_unused_{col}.json"),
            ])
            self.assertEqual(rc_blocked, 2)

        # 2. Combined batch bundle stays blocked prior to human approval
        unapproved_bundle = prepare_firestore_batch_loading_bundle(collection_files)
        self.assertFalse(unapproved_bundle["database_writes_executed"])
        self.assertFalse(unapproved_bundle["ready_for_approved_load"])
        self.assertEqual(unapproved_bundle["records_read"], 5)
        self.assertEqual(unapproved_bundle["records_stage1_valid"], 5)
        self.assertEqual(unapproved_bundle["records_rejected_data_quality"], 0)
        self.assertEqual(unapproved_bundle["records_approved_for_load"], 0)
        self.assertEqual(unapproved_bundle["records_blocked_or_unapproved"], 5)

        with self.assertRaises(PermissionError):
            execute_approved_firestore_load(unapproved_bundle, writer_credentials_path=None)

        # 3. Simulated post-human-approval copies in temp dir generate valid controlled loading plans
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            approved_files: dict[str, Path] = {}
            for col, src_path in collection_files.items():
                items = json.loads(src_path.read_text(encoding="utf-8"))
                items[0]["verification_status"] = "verified"
                items[0]["is_published"] = True
                items[0]["human_verified"] = True
                items[0]["last_verified_at"] = "2026-12-07T14:35:00Z"
                dst_path = tmp_dir / f"{col}.json"
                dst_path.write_text(json.dumps(items), encoding="utf-8")
                approved_files[col] = dst_path

            approved_bundle = prepare_firestore_batch_loading_bundle(approved_files)
            self.assertFalse(approved_bundle["database_writes_executed"])
            self.assertTrue(approved_bundle["ready_for_approved_load"])
            self.assertEqual(approved_bundle["records_approved_for_load"], 5)
            self.assertTrue(approved_bundle["etl_logs_audit_contract"]["valid"])
            self.assertEqual(
                approved_bundle["etl_logs_audit_contract"]["post_load_row_template"]["target_store"],
                "firestore",
            )

            # Deterministic IDs remain identical before & after human approval
            for entry in approved_bundle["approved_entries"]:
                self.assertEqual(entry["document_id"], first_ids[entry["collection"]])
                self.assertNotIn("human_verified", entry["payload"])

            # Duplicate prevention rejects identical duplicate resource in same collection
            dup_helpline_path = tmp_dir / "helplines_dup.json"
            hl_items = json.loads(approved_files["helplines"].read_text(encoding="utf-8"))
            dup_helpline_path.write_text(json.dumps([hl_items[0], hl_items[0]]), encoding="utf-8")
            dup_report, dup_docs = run_firestore_resources_dry_run(dup_helpline_path, "helplines")
            self.assertEqual(dup_report.records_rejected_data_quality, 1)
            self.assertEqual(len(dup_docs), 1)
            self.assertEqual(dup_report.duplicate_counts["duplicate_deterministic_doc_ids"], 1)

            # Single-collection build_controlled_firestore_loading_plan generates valid SQL & preserves reader isolation
            plan = build_controlled_firestore_loading_plan(
                "helplines",
                dup_docs,
                pipeline_name="firestore_educational_catalog_etl",
                source_file="helplines.json",
                records_read=1,
            )
            self.assertTrue(plan["security_constraints"]["api_reader_service_account_remains_read_only"])
            self.assertIn("INSERT INTO public.etl_logs", plan["etl_logs_audit_sql_template"])

            # Reader service account email is strictly refused for controlled writer execution
            reader_cred = tmp_dir / "reader_sa.json"
            reader_cred.write_text(
                json.dumps({"client_email": "safestride-api-reader@safestride.iam.gserviceaccount.com"}),
                encoding="utf-8",
            )
            with self.assertRaises(PermissionError):
                _assert_not_reader_service_account(str(reader_cred))

    def test_prompt28_fgm_sex_scope_classification_and_non_inference(self) -> None:
        from etl.adapters.world_bank_gbv import _extract_demographic_cues

        # Subject-only FGM without population cue must NOT guess Female
        sex_subj, age_subj, _, conflict_subj = _extract_demographic_cues(
            "Prevalence of female genital mutilation (%)"
        )
        self.assertIsNone(sex_subj)
        self.assertIsNone(age_subj)
        self.assertIsNone(conflict_subj)

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            v_path = tmp_dir / "violence.csv"
            m_path = tmp_dir / "Metadata.csv"

            m_path.write_text(
                "\n".join([
                    "Indicator Code,Indicator Name,Long Definition,Unit of Measure,License Type",
                    'SH.FGM.MALE.ATT,"Men who believe female genital mutilation should continue (%)","Attitudinal FGM indicator among men respondents.",%,CC BY-4.0',
                    'SH.FGM.BOYS.ATT,"Female genital mutilation beliefs among boys (%)","Attitudinal FGM indicator among boys and men.",% of men ages 15-49,CC BY-4.0',
                    'SH.STA.FGMS.ZS,"Women who underwent female genital mutilation (%)","Female genital mutilation prevalence among women 15-49.",% of women ages 15-49,CC BY-4.0',
                    'SG.VAW.BOTH,"Violence awareness among both sexes (%)","Survey awareness covering both sexes ages 18-34.",% of both sexes ages 18-34,CC BY-4.0',
                    'SG.VAW.W_M,"Partner attitudes among women and men (%)","Survey covering women and men explicitly.",% of women and men,CC BY-4.0',
                    'SG.VAW.ALLPOP,"Community safety perception (%)","Survey across total population ages 65+.",% of total population ages 65+,CC BY-4.0',
                    'SG.FGM.UNSPEC,"Female genital mutilation prevalence (%)","Subject-only FGM without population sex specified.",%,CC BY-4.0',
                ]) + "\n",
                encoding="utf-8",
            )
            v_path.write_text(
                "\n".join([
                    "Indicator Name,Indicator Code,Country Name,Country Code,Year,Value",
                    '"Men who believe female genital mutilation should continue (%)",SH.FGM.MALE.ATT,Kenya,KEN,2022,18.4',
                    '"Female genital mutilation beliefs among boys (%)",SH.FGM.BOYS.ATT,Kenya,KEN,2022,14.2',
                    '"Women who underwent female genital mutilation (%)",SH.STA.FGMS.ZS,Kenya,KEN,2022,14.8',
                    '"Violence awareness among both sexes (%)",SG.VAW.BOTH,Kenya,KEN,2022,55.0',
                    '"Partner attitudes among women and men (%)",SG.VAW.W_M,Kenya,KEN,2022,61.0',
                    '"Community safety perception (%)",SG.VAW.ALLPOP,Kenya,KEN,2022,49.5',
                    '"Female genital mutilation prevalence (%)",SG.FGM.UNSPEC,Kenya,KEN,2022,15.0',
                ]) + "\n",
                encoding="utf-8",
            )

            report, bundle = run_world_bank_gbv_dry_run(
                v_path,
                m_path,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-08",
            )
            self.assertEqual(report.records_prepared_for_loading, 7)
            self.assertEqual(report.records_awaiting_human_review, 0)
            self.assertTrue(reconcile_etl_report(report)["reconciled"])

            stats_by_code = {s["indicator_code"]: s for s in bundle["db_payload"]["gbv_statistics"]}
            self.assertEqual(stats_by_code["SH.FGM.MALE.ATT"]["sex_scope"], "Male")
            self.assertEqual(stats_by_code["SH.FGM.BOYS.ATT"]["sex_scope"], "Male")
            self.assertEqual(stats_by_code["SH.FGM.BOYS.ATT"]["age_group"], "15-49")
            self.assertEqual(stats_by_code["SH.STA.FGMS.ZS"]["sex_scope"], "Female")
            self.assertEqual(stats_by_code["SH.STA.FGMS.ZS"]["age_group"], "15-49")
            self.assertEqual(stats_by_code["SG.VAW.BOTH"]["sex_scope"], "Both sexes")
            self.assertEqual(stats_by_code["SG.VAW.BOTH"]["age_group"], "18-34")
            self.assertEqual(stats_by_code["SG.VAW.W_M"]["sex_scope"], "Both sexes")
            self.assertEqual(stats_by_code["SG.VAW.ALLPOP"]["sex_scope"], "All")
            self.assertEqual(stats_by_code["SG.VAW.ALLPOP"]["age_group"], "65+")
            self.assertIsNone(stats_by_code["SG.FGM.UNSPEC"]["sex_scope"])

    def test_prompt28_age_group_extraction_open_ended_ranges_and_missing(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            v_path = tmp_dir / "violence.csv"
            m_path = tmp_dir / "Metadata.csv"

            with m_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Code", "Indicator Name", "Long Definition", "Unit of Measure", "License Type"],
                    ["AG.ELDER.65P.EOS", "Elder support access (%)", "Open-ended 65+ at end of unit string.", "% of population ages 65+", "CC BY-4.0"],
                    ["AG.ELDER.65P.MID", "Women aged 65+ reporting safety (%)", "Open-ended 65+ followed by punctuation.", "percentage", "CC BY-4.0"],
                    ["AG.ELDER.65P.TXT", "Abuse prevalence among adults 65 years and older (%)", "Textual 65+ older-adult phrasing.", "percentage", "CC BY-4.0"],
                    ["AG.ADULT.15P", "Population ages 15+ reporting violence (%)", "Open-ended 15+ youth/adult scope.", "% of female population ages 15+", "CC BY-4.0"],
                    ["AG.RANGE.1834", "Young women safety (%)", "Standard age bracket 18-34.", "% of women ages 18-34", "CC BY-4.0"],
                    ["AG.UNSPEC", "General GBV indicator (%)", "No age range or open-ended group provided.", "percentage", "CC BY-4.0"],
                ])

            with v_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Name", "Indicator Code", "Country Name", "Country Code", "Year", "Value"],
                    ["Elder support access (%)", "AG.ELDER.65P.EOS", "Kenya", "KEN", "2022", "31.0"],
                    ["Women aged 65+ reporting safety (%)", "AG.ELDER.65P.MID", "Kenya", "KEN", "2022", "42.5"],
                    ["Abuse prevalence among adults 65 years and older (%)", "AG.ELDER.65P.TXT", "Kenya", "KEN", "2022", "11.2"],
                    ["Population ages 15+ reporting violence (%)", "AG.ADULT.15P", "Kenya", "KEN", "2022", "19.8"],
                    ["Young women safety (%)", "AG.RANGE.1834", "Kenya", "KEN", "2022", "28.0"],
                    ["General GBV indicator (%)", "AG.UNSPEC", "Kenya", "KEN", "2022", "22.0"],
                ])

            report, bundle = run_world_bank_gbv_dry_run(
                v_path,
                m_path,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-08",
            )
            self.assertEqual(report.records_prepared_for_loading, 6)
            self.assertTrue(reconcile_etl_report(report)["reconciled"])
            stats_by_code = {s["indicator_code"]: s for s in bundle["db_payload"]["gbv_statistics"]}
            self.assertEqual(stats_by_code["AG.ELDER.65P.EOS"]["age_group"], "65+")
            self.assertIsNone(stats_by_code["AG.ELDER.65P.EOS"]["sex_scope"])
            self.assertEqual(stats_by_code["AG.ELDER.65P.MID"]["age_group"], "65+")
            self.assertEqual(stats_by_code["AG.ELDER.65P.MID"]["sex_scope"], "Female")
            self.assertEqual(stats_by_code["AG.ELDER.65P.TXT"]["age_group"], "65+")
            self.assertEqual(stats_by_code["AG.ADULT.15P"]["age_group"], "15+")
            self.assertEqual(stats_by_code["AG.ADULT.15P"]["sex_scope"], "Female")
            self.assertEqual(stats_by_code["AG.RANGE.1834"]["age_group"], "18-34")
            self.assertIsNone(stats_by_code["AG.UNSPEC"]["age_group"])

    def test_prompt28_ambiguous_demographics_quarantined_for_human_review(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            v_path = tmp_dir / "violence.csv"
            m_path = tmp_dir / "Metadata.csv"

            with m_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Code", "Indicator Name", "Long Definition", "Unit of Measure", "License Type"],
                    ["AMB.UNIT.SEX", "Men who support helpline access (%)", "Sex conflict between Metadata unit and Indicator Name.", "% of women ages 15-49", "CC BY-4.0"],
                    ["AMB.MIXED.TEXT", "Men who support shelters for women (%)", "Mixed un-paired female and male mentions in name.", "%", "CC BY-4.0"],
                    ["AMB.AGE.CONFLICT", "Partner violence among women ages 65+ (%)", "Age conflict between unit 15-49 and name 65+.", "% of women ages 15-49", "CC BY-4.0"],
                    ["AMB.CSV.CONFLICT", "Women experiencing violence (%)", "CSV row sex_scope disagrees with metadata.", "% of women ages 15-49", "CC BY-4.0"],
                ])

            with v_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Name", "Indicator Code", "Country Name", "Country Code", "Year", "Value", "Sex Scope", "Age Group"],
                    ["Men who support helpline access (%)", "AMB.UNIT.SEX", "Kenya", "KEN", "2022", "30.0", "", ""],
                    ["Men who support shelters for women (%)", "AMB.MIXED.TEXT", "Kenya", "KEN", "2022", "45.0", "", ""],
                    ["Partner violence among women ages 65+ (%)", "AMB.AGE.CONFLICT", "Kenya", "KEN", "2022", "12.0", "", ""],
                    ["Women experiencing violence (%)", "AMB.CSV.CONFLICT", "Kenya", "KEN", "2022", "20.0", "Male", "15-49"],
                ])

            report, bundle = run_world_bank_gbv_dry_run(
                v_path,
                m_path,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-08",
            )
            self.assertEqual(report.records_extracted, 4)
            self.assertEqual(report.records_awaiting_human_review, 4)
            self.assertEqual(report.records_prepared_for_loading, 0)
            self.assertEqual(report.records_rejected_data_quality, 0)
            self.assertEqual(
                report.validation_failure_categories["ambiguous_demographic_metadata_requires_review"],
                4,
            )
            self.assertEqual(bundle["db_payload"]["gbv_statistics"], [])
            self.assertTrue(reconcile_etl_report(report)["reconciled"])

    def test_prompt28_numeric_boundaries_missing_vs_zero_duplicates_and_approved_preservation(self) -> None:
        from etl.validate import validate_gbv_metric_value

        # Boundary unit assertions
        self.assertEqual(validate_gbv_metric_value(0, "percentage"), (True, 0.0, None))
        self.assertEqual(validate_gbv_metric_value("0.0", "percentage"), (True, 0.0, None))
        self.assertEqual(validate_gbv_metric_value(100, "percentage"), (True, 100.0, None))
        self.assertEqual(validate_gbv_metric_value(100.1, "percentage")[2], "percentage_exceeds_100")
        self.assertEqual(validate_gbv_metric_value(-0.01, "percentage")[2], "negative_metric_value")
        self.assertEqual(validate_gbv_metric_value("", "percentage")[2], "missing_or_invalid_numeric_value")
        self.assertEqual(validate_gbv_metric_value(None, "percentage")[2], "missing_or_invalid_numeric_value")
        self.assertEqual(validate_gbv_metric_value("inf", "rate_per_100k")[2], "missing_or_invalid_numeric_value")
        self.assertEqual(validate_gbv_metric_value(250.5, "rate_per_100k"), (True, 250.5, None))
        self.assertEqual(validate_gbv_metric_value(1500, "count"), (True, 1500.0, None))
        self.assertEqual(validate_gbv_metric_value(120.0, "index_score"), (True, 120.0, None))

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            v_path = tmp_dir / "violence.csv"
            m_path = tmp_dir / "Metadata.csv"

            with m_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Code", "Indicator Name", "Long Definition", "Unit of Measure", "License Type"],
                    ["SG.VAW.1549.ME.ZS", "Partner violence (%)", "Existing approved IPV prevalence indicator.", "% of women ages 15-49", "CC BY-4.0"],
                    ["SG.VAW.1549.LT.ME.ZS", "Lifetime partner violence (%)", "Existing approved lifetime IPV indicator.", "% of women ages 20-24", "CC BY-4.0"],
                    ["SH.HOM.FE", "Female homicide rate", "Verified female homicide rate per 100k.", "Per 100,000 female population", "CC BY-4.0"],
                    ["SH.HOM.MA", "Male homicide rate", "Verified male homicide rate per 100k.", "Per 100,000 male population", "CC BY-4.0"],
                    ["VC.IHR.PSRC.P5", "Intentional homicide rate", "Rate per 100,000 population exceeding 100 permitted.", "Rate per 100,000 population", "CC BY-4.0"],
                    ["SG.NULL.DUP", "Unspecified demographics prevalence (%)", "Tests NULL demographic natural key deduplication.", "percentage", "CC BY-4.0"],
                ])

            with v_path.open("w", encoding="utf-8", newline="") as f:
                csv.writer(f).writerows([
                    ["Indicator Name", "Indicator Code", "Country Name", "Country Code", "Year", "Value"],
                    # Preserved approved priority indicators (including genuine 0)
                    ["Partner violence (%)", "SG.VAW.1549.ME.ZS", "Kenya", "KEN", "2022", "0"],
                    ["Lifetime partner violence (%)", "SG.VAW.1549.LT.ME.ZS", "Kenya", "KEN", "2022", "38.1"],
                    ["Female homicide rate", "SH.HOM.FE", "Kenya", "KEN", "2022", "105.5"],
                    ["Male homicide rate", "SH.HOM.MA", "Kenya", "KEN", "2022", "210.0"],
                    ["Intentional homicide rate", "VC.IHR.PSRC.P5", "Kenya", "KEN", "2022", "142.5"],
                    # Missing numeric value (blank) -> rejected cleanly (must not become 0)
                    ["Partner violence (%)", "SG.VAW.1549.ME.ZS", "Ghana", "GHA", "2022", ""],
                    # Duplicate with NULL age_group & NULL sex_scope -> first kept, second rejected
                    ["Unspecified demographics prevalence (%)", "SG.NULL.DUP", "Kenya", "KEN", "2022", "12.0"],
                    ["Unspecified demographics prevalence (%)", "SG.NULL.DUP", "Kenya", "KEN", "2022", "12.0"],
                ])

            report, bundle = run_world_bank_gbv_dry_run(
                v_path,
                m_path,
                human_source_verified=True,
                license_verified=True,
                verification_date_iso="2026-12-08",
            )
            self.assertEqual(report.records_extracted, 8)
            self.assertEqual(report.records_prepared_for_loading, 6)
            self.assertEqual(report.records_rejected_data_quality, 2)
            self.assertEqual(report.validation_failure_categories["missing_or_invalid_numeric_value"], 1)
            self.assertEqual(report.validation_failure_categories["duplicate_observation"], 1)
            self.assertEqual(report.duplicate_counts["natural_key_duplicates"], 1)
            self.assertTrue(reconcile_etl_report(report)["reconciled"])

            # All prepared observations must remain non-synthetic and pass DB schema checks
            stats_by_code = {s["indicator_code"]: s for s in bundle["db_payload"]["gbv_statistics"]}
            self.assertEqual(stats_by_code["SG.VAW.1549.ME.ZS"]["metric_value"], 0.0)
            self.assertEqual(stats_by_code["SH.HOM.FE"]["metric_value"], 105.5)
            self.assertEqual(stats_by_code["SH.HOM.MA"]["metric_value"], 210.0)
            self.assertEqual(stats_by_code["VC.IHR.PSRC.P5"]["metric_value"], 142.5)
            self.assertIsNone(stats_by_code["SG.NULL.DUP"]["age_group"])
            self.assertIsNone(stats_by_code["SG.NULL.DUP"]["sex_scope"])
            self.assertTrue(all(s["is_synthetic_data"] is False for s in bundle["db_payload"]["gbv_statistics"]))

            ok_db, db_errs = validate_db_payload_integrity(
                bundle["db_payload"],
                pipeline_name=report.pipeline_name,
                source_file=report.source_file,
                source_format="csv",
            )
            self.assertTrue(ok_db, db_errs)


if __name__ == "__main__":
    unittest.main()
