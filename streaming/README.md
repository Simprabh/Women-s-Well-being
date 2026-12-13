# SafeStride Near-Real-Time Synthetic Streaming Module (PySpark)

This directory contains an **isolated, synthetic-only** PySpark Structured Streaming demonstration module for SafeStride.

## Strict Privacy & Architectural Boundary

- Processes **only synthetic JSON micro-batches** (`is_synthetic = true`) in fictional Berlin corridor coordinates.
- Does **not** ingest live user GPS fixes from the web application and does **not** mutate operational Supabase/PostgreSQL user tables.
- Outputs summary metrics solely to `streaming/output/latest_metrics.json`, which can be inspected inside the authenticated **Technical & AI Evaluation → Monitoring & Token Cost** view.

## Prerequisites (Windows PowerShell Example)

- Python 3.10–3.12
- Java 11 or Java 17 (set `JAVA_HOME` cleanly)
- `winutils.exe` / `HADOOP_HOME` configured on Windows if running Spark local Hadoop filesystem sinks

```powershell
# 1. Create and activate virtual environment from repository root
python -m venv .venv_spark
.\.venv_spark\Scripts\Activate.ps1

# 2. Install PySpark
pip install -r streaming\requirements.txt

# 3. Verify synthetic validation & producer unit tests
python -m unittest discover -s streaming\tests -v
```

## Running the End-to-End Synthetic Stream

In Terminal 1, generate synthetic micro-batches (includes deliberate duplicates, out-of-range latitude, negative accuracy, and future timestamps to verify rejection handling):

```powershell
python -m streaming.producer --batches 3 --interval-seconds 2
```

In Terminal 2 (or after generating batches with `--available-now`), run the Structured Streaming processor:

```powershell
python -m streaming.stream_processor --available-now
```

Outputs created under `streaming/output/`:
- `valid_parquet/` — Validated, deduplicated synthetic events in Parquet format
- `rejected_json/` — Rejected malformed/invalid events with validation reason codes
- `latest_metrics.json` — Aggregate counts and 1-minute tumbling window metrics read by `/api/streaming/summary`


---

## Day 10 – Verified Linux test environment

The integration suite passed in GitHub Codespaces with Python 3.14.2, OpenJDK 25 and PySpark 4.3.0. These are observed test versions, not a general compatibility guarantee. Windows failed at Hadoop NativeIO; Linux is the verified alternative for this checkpoint.

```bash
python -m venv /tmp/safestride-venv
source /tmp/safestride-venv/bin/activate
python -m pip install -r streaming/requirements.txt pytest
python -m pytest streaming/tests/test_streaming_pipeline.py -v
```

Result: 5 passed, 2 warnings in 19.72 seconds. The integration assertion now reads valid_event_count from latest_metrics.json; the backend exposes validEventCount. No production stream or real location ingestion was tested.

---

## Prompt 38 – Workspace Parity & Architecture Reference

In the Google AI Studio workspace container (without PySpark/Java installed), local validation runs **4 passed, 1 skipped** (`streaming/tests/test_streaming_pipeline.py`), while full execution remains verified on Linux Codespaces (`5 passed, 2 warnings`). See `FINAL_TECHNICAL_REPORT.md` (§11, §15) for the PySpark Structured Streaming Mermaid diagram and `ACADEMIC_DEFENCE_GUIDE.md` (§Q15).

