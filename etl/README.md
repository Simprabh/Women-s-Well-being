# SafeStride Multi-Source ETL Pipeline (Local Dry-Run Mode)

This directory contains SafeStride's modular Python and Pandas ETL pipeline for profiling, standardizing, and validating multi-source external datasets and generating reviewable controlled PostgreSQL loading plans strictly in **local dry-run mode** (`records_loaded = 0`).

---

## 1. Architecture Overview

| Module | Responsibility |
| --- | --- |
| `etl/models.py` | Shared PostgreSQL length bounds (`PG_MAX_LEN`), schema constants, collection rules, workbook inspection models, and reconciled 7-counter `EtlRunReport` dataclasses. |
| `etl/extract.py` | CSV, Excel (`.xlsx` sheet/header/type/missing/duplicate inspection plus 1-indexed worksheet row preservation), and JSON extraction using `pandas` + `openpyxl` (with stdlib fallback). |
| `etl/transform.py` | Deterministic column standardization, numeric parsing, missing/duplicate counting, URL canonicalization, and collision-resistant Firestore document ID generation. |
| `etl/validate.py` | Strict validation for reporting years (`1990..2100`), measurement units (`percentage`, `rate_per_100k`, `count`, `index_score`), `percentage <= 100`, PostgreSQL `VARCHAR` bounds, full `public.etl_logs` CHECK constraints, HTTPS non-IP URLs, helpline phone/`text_line` formats, and human-verification gates. |
| `etl/load_plan.py` | Validates complete `db_payload` integrity (`verified_sources`, `gbv_indicators`, `etl_logs`, `gbv_statistics`, `NUMERIC(12,4)`, FKs, natural keys) and builds single-transaction SQL templates (`--loading-plan-out`) without executing any DB writes. |
| `etl/report.py` | Privacy-safe JSON serialization, dataset-level 7-counter conservation reconciliation, and strict `public.etl_logs` compatibility checks (never marking local-only or dry-run runs as DB-compatible). |
| `etl/adapters/world_bank_gbv.py` | Dataset A (`violence.csv` + `Metadata.csv`). Supports exact-code relevance allowlists (`--approved-indicators` / `--use-priority-indicators`), unambiguous rate/demographic unit mappings preserving `sex_scope` & `age_group`, review routing for unmapped units, configurable geography classification, and exclusion of `Contextual_Indicators.csv`. |
| `etl/adapters/unodc_crime.py` | Dataset B (`data_cts_violent_and_sexual_crime.xlsx`). Enforces 7-field approval `(Indicator, Dimension, Category, Sex, Age, Unit of measurement, Source)`, victim vs. offence separation, overlap blocking across Sex/Age/Category/Source, actual Excel worksheet row references, and SHA-256 audited `.xlsx` -> `.csv` staging. |
| `etl/adapters/pcos_clinical.py` | Dataset C (`PCOS_data_without_infertility.csv`). Enforces provenance/reuse attestation, feature allowlist + stronger identifier stripping, anonymization disclaimer, `< 5` small-cell suppression, missing vs. malformed numeric separation, and zero clinical value leakage. |
| `etl/adapters/pcos_supplementary.py` | Dataset D (`PCOS_Clinical_Data.xlsx`). Normalizes HTML/Excel formatting tags (`<b>`, `<br>`, `_x000D_`, newlines) in column headers only without mutating values or imputing missing p-values; kept strictly isolated and never imported. |
| `etl/adapters/firestore_resources.py` | JSON validation (Stage 1 technical checks + Stage 2/3 human-verification gates) and deterministic ID preparation for the 5 Firestore collections (`awareness_articles`, `self_defence_resources`, `pcos_resources`, `gbv_support_resources`, `helplines`). |
| `etl/controlled_firestore_loader.py` | Combined dry-run/controlled batch loader for `etl/resources/*.json`, preserving deterministic IDs, duplicate prevention, `demo_awareness_001` isolation, separate ETL writer IAM enforcement, and `public.etl_logs` audit payloads. |
| `etl/cli.py` | Dry-run CLI entry point enforcing zero database writes (`--execute-writes` is rejected). |

---

## 2. Local Setup (Windows & Linux/macOS)

From the repository root:

**Windows (PowerShell / Command Prompt):**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r etl\requirements.txt
```

**Linux / macOS:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r etl/requirements.txt
```

---

## 3. Running Dry-Run Pipelines & Preparing Controlled Loading Plans

All raw datasets remain inside Git-ignored `data/raw/`, and local reports/loading plans are written inside Git-ignored `etl/reports/` or `data/processed/`.

### Dataset A — World Bank GBV Statistics (Full Profile vs. Priority Selection)
```powershell
python -m etl.cli --dataset world_bank_gbv --input data/raw/violence.csv --metadata data/raw/Metadata.csv --report-out etl/reports/world_bank_dry_run.json
```
Controlled selection + reviewable loading plan:
```powershell
python -m etl.cli --dataset world_bank_gbv --input data/raw/violence.csv --metadata data/raw/Metadata.csv --approved-indicators etl/config/wb_allowlist.json --indicator-manifest etl/config/wb_manifest.json --human-source-verified --license-verified --verification-date 2026-12-06 --report-out etl/reports/world_bank_controlled_dry_run.json --loading-plan-out etl/reports/world_bank_loading_plan.json
```

### Dataset B — UNODC Violent and Sexual Crime (`.xlsx`)
```powershell
python -m etl.cli --dataset unodc_crime --input data/raw/data_cts_violent_and_sexual_crime.xlsx --stage-csv-out data/processed/unodc_staged.csv --report-out etl/reports/unodc_dry_run.json
```
*(Provide `--approved-combinations <json>` with 7-field objects including `source` plus `--human-source-verified --license-verified --verification-date YYYY-MM-DD` and `--loading-plan-out` to generate a staged SQL loading plan.)*

### Dataset C — PCOS Clinical Research (Local Privacy-Safe Profiler Only)
```powershell
python -m etl.cli --dataset pcos_clinical --input data/raw/PCOS_data_without_infertility.csv --confirm-provenance --confirm-reuse-permission --report-out etl/reports/pcos_clinical_profile.json
```

### Dataset D — Supplementary PCOS Research (Reference Only)
```powershell
python -m etl.cli --dataset pcos_supplementary --input data/raw/PCOS_Clinical_Data.xlsx --report-out etl/reports/pcos_supplementary_profile.json
```

### Dataset E — Firestore Educational & Helpline Candidate JSONs (`etl/resources/`)

Stage 1 technical validation dry-run (keeps unverified/unpublished resources gated until human sign-off):
```bash
python -m etl.cli --dataset firestore_resources --collection awareness_articles --input etl/resources/awareness_articles.json --report-out etl/reports/firestore_awareness_dry_run.json
python -m etl.cli --dataset firestore_resources --collection self_defence_resources --input etl/resources/self_defence_resources.json --report-out etl/reports/firestore_self_defence_dry_run.json
python -m etl.cli --dataset firestore_resources --collection pcos_resources --input etl/resources/pcos_resources.json --report-out etl/reports/firestore_pcos_dry_run.json
python -m etl.cli --dataset firestore_resources --collection gbv_support_resources --input etl/resources/gbv_support_resources.json --report-out etl/reports/firestore_gbv_support_dry_run.json
python -m etl.cli --dataset firestore_resources --collection helplines --input etl/resources/helplines.json --report-out etl/reports/firestore_helplines_dry_run.json
```

Combined Stage 1 + controlled-load dry-run review across all 5 files:
```bash
python -m etl.controlled_firestore_loader --resources-dir etl/resources --plan-out etl/reports/firestore_batch_loading_plan.json
```

After Stage 2 human review verifies each source URL, phone number, disclaimer, and text, update `verification_status: "verified"`, `is_published: true`, `human_verified: true`, and `last_verified_at: "<ISO-8601 UTC>"` in the approved JSON files, then run the controlled loader using a **separate** human-authorized ETL writer identity (never `safestride-api-reader`):
```bash
SAFESTRIDE_ALLOW_CONTROLLED_FIRESTORE_LOAD=true python -m etl.controlled_firestore_loader --resources-dir etl/resources --writer-credentials /secure/path/safestride-etl-writer.json --execute-approved-load
```
Then execute the generated `public.etl_logs` audit SQL (`target_store = 'firestore'`, `source_format = 'json'`) in PostgreSQL using the actual `records_loaded` count returned.

---

## 4. Running Automated ETL Tests

```powershell
python -m unittest discover -s etl/tests -v
```

---

## 5. Prompt 38 – Final Academic Submission Reference

For the consolidated ETL workflow diagram, verified dataset outcomes (World Bank: `45,143` extracted → `40,100` structurally valid → `1,204` loaded across 10 indicators and 7 batches; UNODC `34,974` local; PCOS clinical `541 + 15` local-only; `16/16` ETL unit tests), and generic Firestore loader caveats, see `FINAL_TECHNICAL_REPORT.md` (§9, §15) and `ACADEMIC_DEFENCE_GUIDE.md` (§Q12–Q13).

