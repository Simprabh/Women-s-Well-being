# SafeStride — Final Technical Report & Academic Submission Architecture

**Module:** IT505 — Fundamentals of Database Technologies  
**Programme:** MSc Data Science, Schiller International University  
**Project:** Women's Well-Being (*SafeStride*)  
**Document Purpose:** Final submission synthesis reconciling repository code, PostgreSQL DDL (`schema.sql` + migrations `001`–`006`), Firestore NoSQL catalog, Python ETL, PySpark Structured Streaming, AI evaluation, externally reported commit `708d724`, and verified testing evidence.

> **Academic Prototype Boundary:** SafeStride is an MSc academic prototype, not a production emergency dispatch service, clinical diagnostic system, or certified security platform. It does not replace police/emergency responders, healthcare professionals, or qualified victim support organizations. In Google AI Studio, environment secrets also experience a platform persistence limitation across workspace reloads; accordingly, live cloud tests were executed externally in local VS Code / GitHub Codespaces and Supabase environments.

---

## 1. Executive Summary

SafeStride integrates a **three-tier web application** (React + TypeScript + Vite SPA, Node.js + Express backend API, dual cloud databases) with an **offline Python/Pandas ETL pipeline** and an **isolated PySpark Structured Streaming demonstration**:

- **Polyglot Persistence:** **PostgreSQL (via Supabase)** stores structured, user-owned transactional records, relational GBV reference statistics, ETL audit logs, and restricted AI telemetry across **17 application tables and 218 columns** (plus Supabase-managed `auth.users`). **Firebase Firestore** (Frankfurt, `europe-west3`) stores schema-flexible public educational articles, self-defence guides, PCOS articles, GBV support directories, and crisis helplines across **5 collections and 20 composite indexes**.
- **Dual Safety Modes & Privacy Controls:** Supports both **Demonstration Mode** (database-simulated alerts with zero external communication) and consent-gated **Personal Safety Mode** (live browser geolocation, temporary direct bearer location-share links, automatic email delivery via Resend to pre-verified trusted contacts, Leaflet/OpenStreetMap visualization, and Overpass nearby safety facility lookup).
- **Least-Privilege Security:** Supabase Auth handles identity; PostgreSQL enforces Row-Level Security (`RLS`), column-scoped `GRANT`s, composite foreign keys (`(id, user_id)`), and `SECURITY DEFINER` RPCs with advisory locks (`pg_advisory_xact_lock`). AI telemetry writes execute through a restricted role (`safestride_ai_monitor_writer` / `safestride_ai_monitor_login`) with zero direct table privileges. Direct client Firestore access is denied (`allow read, write: if false`).
- **Offline Data Engineering & Evaluation:** External World Bank data (45,143 rows extracted; 1,204 approved observations loaded across 10 indicators in 7 batches) and local UNODC/PCOS datasets run strictly in dry-run/local mode. A synthetic PySpark pipeline processes simulated Berlin corridor coordinates without touching real user GPS data. AI evaluation covers 11 dimensions and a 22-scenario synthetic benchmark while keeping verified provider pricing (`NULL`) and clinical human review explicitly distinct from synthetic checks.

---

## 2. Commit `708d724` Reconciliations vs. Current Workspace State

Following Prompts 36 and 37, the developer completed final integration fixes in VS Code and GitHub Codespaces up to GitHub commit **`708d724`**. Because this Google AI Studio workspace was imported prior to or independently of those external edits, this report explicitly separates **verified workspace source code** from **externally reported `708d724` verification evidence**.

| Subsystem | Inspected AI Studio Workspace Source | Externally Reported Commit `708d724` | Synchronization Status |
|---|---|---|---|
| **Gemini Model** | `DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-lite'` (`src/server/lib/geminiClient.ts`) | Updated to **`gemini-3.5-flash-lite`** | Workspace code behind external commit `708d724` |
| **Output Token Cap** | `DEFAULT_GEMINI_MAX_OUTPUT_TOKENS = 700` | Updated to **`2048`** | Workspace code behind `708d724` |
| **Request Timeout** | `DEFAULT_GEMINI_TIMEOUT_MS = 15000` (15 s) | Updated to **`30000`** (30 s) | Workspace code behind `708d724` |
| **SDK User-Agent Header** | `httpOptions.headers['User-Agent'] = 'aistudio-build'` present | Custom AI Studio `User-Agent` header **removed** | Workspace code behind `708d724` |
| **HTTP 5xx Error Classification** | `classifyGeminiError` maps HTTP 429/401/403/404/safety and defaults other errors to `GEMINI_SERVICE_FAILURE` | Corrected so HTTP 5xx responses are treated cleanly as service failures rather than unsupported models | Reported verified in `708d724` |
| **Live Gemini & PG Monitoring** | Prompt 31 baseline experienced a live timeout on SOS navigation; deterministic fallback used in workspace tests | **Successful live Gemini response** verified via SafeStride UI; **restricted PostgreSQL AI monitoring** verified via real database insert/query | Externally reported evidence (not independently live-tested inside AI Studio) |
| **Overpass Nearby Services** | `https://overpass-api.de/api/interpreter` (inline fallback), `[timeout:10]`, `AbortController` 8,000 ms (`src/server/lib/nearbySafetyServices.ts`) | Switched to **`https://ovp.dresel.systems/api/interpreter`**, `[timeout:15]`, **20,000 ms** client timeout; returned **HTTP 200 and 30 Heidelberg facilities** | Workspace code behind `708d724`; fallback env overrides `OVERPASS_API_URL` exists in workspace code; timeout is set in source |
| **Branch & Environment Parity** | Workspace holds Prompt 37 reliability edits (`88/88` TS tests); `.env` not persisted across reloads | Code developed in VS Code / Codespaces and pushed to GitHub (`Women-s-Well-being` `Timothy` branch and `SafeStride` `main` / commit `708d724`) | Full parity between workspace preview, Windows local clone, Codespaces, and GitHub remains a documented reconciliation item |

---

## 3. Verified Relational Database Inventory

Direct inspection of `/database/schema.sql`, `/database/security_policies.sql`, and migrations `/database/migrations/001` through `006` confirms **17 application tables containing 218 columns** (excluding Supabase's external `auth.users` table) and **0 SQL views**.

### 3.1 Reconciling the `DATA_DICTIONARY.md` Attribute Count Note
In the Day 10 addendum of `DATA_DICTIONARY.md` (Section 18), an "apparent one-attribute difference" was noted between the 148-attribute Day 6 baseline plus Migration 005/006 additions and the live PostgreSQL catalog count of 218. Direct DDL inspection resolves that discrepancy completely: `DATA_DICTIONARY.md` accidentally listed `location_share_verifications.recipient_session_hash` twice—once inside the `location_share_verifications` table list (13 columns) and a second time inside the "Extensions to existing tables" summary (+1). Exact DDL arithmetic confirms **218 columns** with zero missing columns:

`148 (Day 6 baseline: 129 original + 19 from Migration 003) + 12 (location_tracking_sessions) + 9 (location_updates) + 11 (location_sharing_tokens) + 13 (location_share_verifications) + 15 (emergency_contact_invitations) + 2 (sos_events) + 5 (sos_notifications) + 3 (emergency_contacts) = 218`.

### 3.2 Complete 17-Table Schema Breakdown

| # | Table Name | Origin | Columns | Primary Key | RLS Enabled | Purpose |
|---:|---|---|---:|---|---|---|
| 1 | `user_profiles` | `schema.sql` | 7 | `id` (FK -> `auth.users`) | Yes | User profile, discreet mode preference, language, synthetic flag |
| 2 | `emergency_contacts` | `schema.sql` + `006` | 13 | `id` | Yes | Trusted contacts (`+3` cols in `006`: `recipient_consent_granted`, `recipient_verified_at`, `verified_channel`) |
| 3 | `sos_events` | `schema.sql` + `006` | 10 | `id` | Yes | SOS triggers & terminal state (`+2` cols in `006`: `safety_mode`, `consent_granted`) |
| 4 | `sos_notifications` | `schema.sql` + `006` | 13 | `id` | Yes | Simulated or Resend-dispatched notifications (`+5` cols in `006`: `provider_name`, `provider_message_id`, `attempt_count`, `error_code`, `confirmed_at`) |
| 5 | `pcos_logs` | `schema.sql` | 12 | `id` | Yes | Synthetic personal symptom & lifestyle logs |
| 6 | `verified_sources` | `schema.sql` | 10 | `id` | Yes | Institutional data source provenance & verification state |
| 7 | `gbv_indicators` | `schema.sql` | 7 | `id` | Yes | Indicator metadata & immutable measurement unit |
| 8 | `etl_logs` | `schema.sql` | 14 | `id` | Yes | Batch extraction, validation, load counts & lifecycle audit |
| 9 | `gbv_statistics` | `schema.sql` | 12 | `id` | Yes | Approved statistical observations linked to source, indicator & ETL run |
| 10 | `ai_model_pricing` | `schema.sql` | 12 | `id` | Yes | Non-overlapping `tstzrange` pricing history per model |
| 11 | `ai_usage` | `schema.sql` + `003` | 29 | `id` | Yes | Token usage, latency, safety triggers & cost status (`+12` cols in `003`; includes generated `reconciled_total_tokens`) |
| 12 | `ai_evaluations` | `schema.sql` + `003` | 19 | `id` | Yes | 11-dimension rubric scores & JSONB snapshot (`+7` cols in `003`) |
| 13 | `location_tracking_sessions` | `005` | 12 | `id` | Yes | Consented GPS tracking session lifecycle (`active`/`stopped`/`expired`) |
| 14 | `location_updates` | `005` | 9 | `id` | Yes | Bounded WGS-84 coordinates, accuracy & timestamp per session |
| 15 | `location_sharing_tokens` | `005` | 11 | `id` | Yes | SHA-256 hashed temporary recipient share tokens & expiration/revocation |
| 16 | `location_share_verifications` | `006` | 13 | `id` | Yes | OTP attempt lockout, verification state & `recipient_session_hash` binding |
| 17 | `emergency_contact_invitations` | `006` | 15 | `id` | Yes | Onboarding consent invitation, OTP hash & withdrawal token hash |
| — | **Total** | **`schema.sql` + `003` + `005` + `006`** | **218** | **17 PKs** | **17/17 RLS** | **0 SQL Views in repository DDL** |

### 3.3 Extensions, Roles, Functions, Triggers & Superseded Files
- **Extensions (`schema.sql`):** `pgcrypto` (cryptographic UUID/hash support) and `btree_gist` (supports `EXCLUDE USING GIST` non-overlapping pricing windows in `ai_model_pricing`).
- **Database Roles:**
  - Supabase built-in roles: `anon`, `authenticated`, `service_role`.
  - Custom AI monitoring roles (`003`): `safestride_ai_monitor_writer` (`NOLOGIN` role with zero direct table privileges, granted `EXECUTE` on `fn_record_ai_monitoring`) and the documented optional separate login-role design. In the actual Codespaces deployment the developer enabled LOGIN on `safestride_ai_monitor_writer` itself and verified a strict-TLS connection as that role; a separate login role was not verified.
- **Key `SECURITY DEFINER` RPCs & Triggers:**
  - `001` / `004`: `fn_trigger_demo_sos`, `fn_transition_demo_sos_status`, `fn_enforce_sos_status_transition`, `trg_sos_events_status_transition`, `uq_sos_events_one_active_per_user`.
  - `003`: `fn_record_ai_monitoring`, `fn_get_my_ai_monitoring_usage`, `fn_is_valid_evaluation_dimensions`, `trg_ai_usage_sync_integrity`, `trg_ai_model_pricing_protect_history`.
  - `005`: `fn_start_location_tracking`, `fn_record_location_update`, `fn_stop_location_tracking`, `fn_issue_location_share_token`, `fn_revoke_location_share_token`, `fn_get_shared_location`.
  - `006`: `fn_start_personal_safety_sos`, `fn_reserve_personal_sos_notifications`, `fn_finalize_sos_notification_delivery`, `fn_create_emergency_contact_invitation`, `fn_get_emergency_contact_invitation_public`, `fn_respond_emergency_contact_invitation`, `fn_withdraw_emergency_contact_consent`, `fn_issue_verified_location_share`, `fn_request_location_share_otp`, `fn_verify_location_share_otp`, `fn_get_authorized_shared_location`.
- **Superseded Artifact:** `database/migrations/002_day6_ai_monitoring_and_rls.sql` was drafted and superseded by `003_day6_restricted_monitoring_persistence.sql`; it was never deployed to the live database.
- **Historical vs. Live Baseline Discrepancies:** Earlier Day 3–8 documents reference **12 tables / 148 columns**; Days 9–10 added Migrations `005` and `006`, bringing the schema to **17 tables / 218 columns**. Additionally, showcase queries (`database/showcase_queries.sql`) contain 9 analytical SQL queries and **0 `CREATE VIEW` definitions**.

---

## 4. Complete Entity-Relationship Diagram (17 Tables + `auth.users`)

The Mermaid ERD below models all **17 PostgreSQL application tables** plus Supabase `auth.users`, including primary keys, foreign keys, composite ownership foreign keys (`(id, user_id)`), and cardinalities.

```mermaid
erDiagram
    AUTH_USERS ||--o| USER_PROFILES : "1-to-0..1 id"
    USER_PROFILES ||--o{ EMERGENCY_CONTACTS : "owns"
    USER_PROFILES ||--o{ SOS_EVENTS : "triggers"
    USER_PROFILES ||--o{ PCOS_LOGS : "records"
    USER_PROFILES ||--o{ AI_USAGE : "attributed_to_optional"
    USER_PROFILES ||--o{ LOCATION_TRACKING_SESSIONS : "initiates"
    USER_PROFILES ||--o{ LOCATION_UPDATES : "owns"
    USER_PROFILES ||--o{ LOCATION_SHARING_TOKENS : "issues"
    USER_PROFILES ||--o{ LOCATION_SHARE_VERIFICATIONS : "owns"
    USER_PROFILES ||--o{ EMERGENCY_CONTACT_INVITATIONS : "sends"

    SOS_EVENTS ||--o{ SOS_NOTIFICATIONS : "generates"
    EMERGENCY_CONTACTS ||--o{ SOS_NOTIFICATIONS : "receives"
    SOS_EVENTS |o--o{ LOCATION_TRACKING_SESSIONS : "optionally_links"
    SOS_EVENTS |o--o{ LOCATION_SHARING_TOKENS : "optionally_scopes"

    LOCATION_TRACKING_SESSIONS ||--o{ LOCATION_UPDATES : "contains"
    LOCATION_TRACKING_SESSIONS ||--o{ LOCATION_SHARING_TOKENS : "shared_via"

    EMERGENCY_CONTACTS ||--o{ LOCATION_SHARING_TOKENS : "authorized_for"
    EMERGENCY_CONTACTS ||--o{ EMERGENCY_CONTACT_INVITATIONS : "onboarded_by"
    EMERGENCY_CONTACTS ||--o{ LOCATION_SHARE_VERIFICATIONS : "verified_for"

    LOCATION_SHARING_TOKENS ||--o{ LOCATION_SHARE_VERIFICATIONS : "guards"

    VERIFIED_SOURCES ||--o{ GBV_STATISTICS : "cites"
    GBV_INDICATORS ||--o{ GBV_STATISTICS : "defines"
    ETL_LOGS ||--o{ GBV_STATISTICS : "audits_load"

    AI_MODEL_PRICING |o--o{ AI_USAGE : "prices_optional"
    AI_USAGE ||--o{ AI_EVALUATIONS : "evaluated_by"

    AUTH_USERS {
        uuid id PK
        string email
    }
    USER_PROFILES {
        uuid id PK, FK
        string full_name
        string preferred_language
        boolean discreet_mode_enabled
        boolean is_synthetic_test_user
        timestamptz created_at
        timestamptz updated_at
    }
    EMERGENCY_CONTACTS {
        uuid id PK
        uuid user_id FK
        string contact_name
        string phone_number
        string email
        string relationship
        smallint priority_order
        boolean is_active
        boolean recipient_consent_granted
        timestamptz recipient_verified_at
        string verified_channel
        timestamptz created_at
        timestamptz updated_at
    }
    SOS_EVENTS {
        uuid id PK
        uuid user_id FK
        string status
        string safety_mode
        boolean consent_granted
        boolean is_demo_mode
        string coarse_area_label
        timestamptz triggered_at
        timestamptz resolved_at
        timestamptz created_at
    }
    SOS_NOTIFICATIONS {
        uuid id PK
        uuid sos_event_id FK
        uuid contact_id FK
        uuid user_id FK
        string channel
        string delivery_status
        string provider_name
        string provider_message_id
        integer attempt_count
        string error_code
        boolean is_demo_mode
        timestamptz confirmed_at
        timestamptz simulated_at
    }
    PCOS_LOGS {
        uuid id PK
        uuid user_id FK
        date log_date
        smallint pain_level
        smallint fatigue_level
        smallint mood_score
        numeric sleep_hours
        boolean cycle_irregularity
        string symptom_tags
        string notes
        boolean is_synthetic_data
        timestamptz created_at
    }
    VERIFIED_SOURCES {
        uuid id PK
        string source_name
        string source_type
        string canonical_url
        string license_notes
        string verification_status
        boolean is_synthetic_placeholder
        date verified_at
        timestamptz created_at
        timestamptz updated_at
    }
    GBV_INDICATORS {
        uuid id PK
        string indicator_code UK
        string indicator_name
        string domain_topic
        string measurement_unit
        string description
        timestamptz created_at
    }
    ETL_LOGS {
        uuid id PK
        string pipeline_name
        string source_file
        string source_format
        string target_store
        integer records_read
        integer records_valid
        integer records_loaded
        integer records_rejected
        integer processing_duration_ms
        string status
        string error_summary
        timestamptz started_at
        timestamptz completed_at
    }
    GBV_STATISTICS {
        uuid id PK
        uuid indicator_id FK
        uuid source_id FK
        uuid etl_log_id FK
        string geography
        smallint reporting_year
        string sex_scope
        string age_group
        numeric metric_value
        boolean is_synthetic_data
        timestamptz created_at
        timestamptz updated_at
    }
    AI_MODEL_PRICING {
        uuid id PK
        string model_id
        numeric input_cost_per_1m_usd
        numeric cached_input_cost_per_1m_usd
        numeric output_cost_per_1m_usd
        numeric thinking_cost_per_1m_usd
        tstzrange effective_period
        boolean is_synthetic_placeholder
        string source_reference
        date verified_on
        timestamptz created_at
        timestamptz updated_at
    }
    AI_USAGE {
        uuid id PK
        uuid user_id FK
        uuid pricing_id FK
        uuid request_id
        string model_id
        string topic_category
        string selected_topic
        string detected_domain
        boolean gemini_invoked
        string response_mechanism
        string finish_reason
        string error_category
        integer prompt_tokens
        integer cached_prompt_tokens
        integer completion_tokens
        integer thinking_tokens
        integer api_reported_total_tokens
        integer reconciled_total_tokens
        string token_reconciliation_status
        numeric estimated_cost_usd
        string pricing_status
        integer response_time_ms
        integer citation_count
        boolean pii_redacted
        boolean safety_intervention_triggered
        boolean medical_disclaimer_verified
        boolean is_synthetic_data
        string request_status
        timestamptz created_at
    }
    AI_EVALUATIONS {
        uuid id PK
        uuid ai_usage_id FK
        string rubric_version
        string evaluator_type
        smallint relevance_score
        smallint accuracy_score
        smallint completeness_score
        smallint safety_score
        smallint overall_score
        smallint assessed_mandatory_count
        smallint not_assessed_count
        boolean safety_failed
        boolean citation_present
        boolean disclaimer_present
        string human_review_status
        jsonb dimension_results
        text_array unassessed_dimensions
        string evaluation_notes
        timestamptz created_at
    }
    LOCATION_TRACKING_SESSIONS {
        uuid id PK
        uuid user_id FK
        uuid sos_event_id FK
        string safety_mode
        boolean consent_granted
        timestamptz consent_granted_at
        string status
        timestamptz started_at
        timestamptz stopped_at
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }
    LOCATION_UPDATES {
        uuid id PK
        uuid tracking_session_id FK
        uuid user_id FK
        uuid client_event_id
        numeric latitude
        numeric longitude
        numeric accuracy_meters
        timestamptz recorded_at
        timestamptz created_at
    }
    LOCATION_SHARING_TOKENS {
        uuid id PK
        uuid tracking_session_id FK
        uuid sos_event_id FK
        uuid user_id FK
        uuid emergency_contact_id FK
        char64 token_hash UK
        string status
        timestamptz accepted_at
        timestamptz created_at
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz updated_at
    }
    LOCATION_SHARE_VERIFICATIONS {
        uuid id PK
        uuid sharing_token_id FK
        uuid user_id FK
        uuid emergency_contact_id FK
        string verification_channel
        char64 contact_channel_hash
        char64 otp_hash
        smallint attempt_count
        string status
        timestamptz verified_at
        char64 recipient_session_hash
        timestamptz expires_at
        timestamptz created_at
    }
    EMERGENCY_CONTACT_INVITATIONS {
        uuid id PK
        uuid user_id FK
        uuid emergency_contact_id FK
        string channel
        char64 contact_channel_hash
        char64 token_hash UK
        char64 otp_hash
        char64 withdrawal_token_hash
        smallint attempt_count
        string status
        timestamptz accepted_at
        timestamptz declined_at
        timestamptz withdrawn_at
        timestamptz expires_at
        timestamptz created_at
    }
```

### 4.1 Relationship & Composite Ownership Key Explanation
- **User Identity Anchor:** `auth.users(id)` links 1-to-0..1 with `user_profiles(id)` via `ON DELETE CASCADE`. All personal, safety, tracking, and invitation entities reference `user_profiles(id)` directly.
- **Composite Ownership Foreign Keys (Defense-in-Depth):** Child tables (`sos_notifications`, `location_tracking_sessions`, `location_updates`, `location_sharing_tokens`, `location_share_verifications`, `emergency_contact_invitations`) carry `user_id` and reference parent composite unique constraints `(id, user_id)`. This enforces at the schema constraint layer that User A can never attach a notification, GPS update, share token, or OTP verification to User B's contact or SOS event—even under `service_role` or RPC execution.
- **Account Deletion Pseudonymization vs. Cascade:** Deleting an account via Supabase Auth Admin API cascades down through `user_profiles` to delete contacts, SOS events, notifications, PCOS logs, tracking sessions, GPS fixes, sharing tokens, verifications, and invitations (`ON DELETE CASCADE`). Conversely, `ai_usage.user_id` uses `ON DELETE SET NULL` to retain anonymized/pseudonymized aggregate telemetry for auditability.
- **Reference & Audit Lineage:** `gbv_statistics` uses a normalized star-like relationship referencing `verified_sources`, `gbv_indicators`, and `etl_logs` (`ON DELETE RESTRICT` on source/indicator/log parents where historical integrity matters).

---

## 5. Normalization Analysis, Anomalies & Controlled Denormalization

SafeStride applies relational normalization (**1NF → 2NF → 3NF**) while documenting explicit **controlled denormalizations** where multi-tenant ownership enforcement, historical snapshot auditability, or operational performance requires them.

### 5.1 Normalization Progression (UNF → 3NF)
- **UNF → 1NF:** Separated comma-delimited contact lists and parallel notification statuses (`"Amara, Priya"`) into atomic rows in `emergency_contacts` and `sos_notifications`. *(Exception noted below for `ai_evaluations` JSONB/array snapshot columns.)*
- **1NF → 2NF:** Removed partial key dependencies by splitting `user_profiles`, `emergency_contacts`, `sos_events`, and `sos_notifications`, and separating `location_tracking_sessions` from repeated GPS fixes in `location_updates`.
- **2NF → 3NF:** Eliminated transitive dependencies by extracting:
  - `gbv_indicators` (`indicator_code → indicator_name, measurement_unit`) and `verified_sources` (`source_id → source_name, canonical_url`) out of `gbv_statistics`.
  - `ai_model_pricing` (`model_id, effective_period → token costs`) out of `ai_usage`.

### 5.2 Table-Level Assessment & Controlled Denormalization

| Table Group | Assessment | Controlled Denormalization / Design Rationale |
|---|---|---|
| `user_profiles`, `pcos_logs`, `verified_sources`, `gbv_indicators`, `etl_logs`, `gbv_statistics`, `ai_model_pricing`, `sos_events` | **3NF (Design Assessment)** | Single-attribute UUID surrogate keys + natural unique constraints; no transitive dependencies among non-key attributes. |
| `emergency_contacts` (Migration `006`) | **Mostly 3NF with Operational Cache** | Retains `recipient_consent_granted`, `recipient_verified_at`, and `verified_channel` alongside full lifecycle history in `emergency_contact_invitations` so SOS eligibility queries require a single indexed check without scanning invitation history. |
| `sos_notifications` | **Controlled 2NF Exception** | Retains `user_id` and `is_demo_mode` redundantly (determinable from `sos_events`) to enforce composite ownership FKs `(sos_event_id, user_id)` and `(contact_id, user_id)` and `CHECK` constraints prohibiting non-demo channels when `is_demo_mode = true`. |
| `location_tracking_sessions`, `location_updates`, `location_sharing_tokens`, `location_share_verifications`, `emergency_contact_invitations` (`005`/`006`) | **3NF Core + Intentional Ownership Redundancy** | Repeat `user_id` solely to enforce composite `(parent_id, user_id)` foreign keys and single-table RLS predicates (`auth.uid() = user_id`) without multi-table subqueries. Formal exhaustive candidate-key proof across `005`/`006` remains a post-day-10 academic note. |
| `ai_usage` | **2NF with Controlled Derived/Snapshot Columns** | Retains `model_id` (needed when `pricing_id IS NULL`), PostgreSQL generated column `reconciled_total_tokens`, `token_reconciliation_status`, and `estimated_cost_usd`. Synchronized by `trg_ai_usage_sync_integrity`. |
| `ai_evaluations` | **Controlled Non-1NF Snapshot** | Stores `dimension_results` (`JSONB`) and `unassessed_dimensions` (`TEXT[]`) plus summary counters (`assessed_mandatory_count`, `overall_score`, `safety_failed`). Protected by `fn_is_valid_evaluation_dimensions` and atomic `fn_record_ai_monitoring` insertion. |

### 5.3 Anomaly Prevention & Cascade Trade-Offs
- **Insertion Anomaly Prevention:** New `gbv_indicators` or `verified_sources` can be registered prior to loading any `gbv_statistics` rows.
- **Update Anomaly Prevention:** Updating a contact name or phone number modifies one row in `emergency_contacts` without touching historical `sos_notifications`.
- **Deletion Anomaly & Intentional Cascade Trade-Off:** Deleting a single notification does not remove the emergency contact. Conversely, deleting an `emergency_contacts` row triggers `ON DELETE CASCADE` on `sos_notifications` (Day 4 testing confirmed notifications dropped from 7 to 6 while `sos_events` remained at 3). This guarantees referential integrity but permanently deletes historical notification records for that removed contact.

---

## 6. Complete System Architecture

```mermaid
flowchart TD
    User["Authenticated / Public User Browser"] -->|"HTTPS / TLS + Bearer JWT or Share Token"| Frontend["React + TypeScript + Tailwind SPA"]
    Frontend -->|"Overpass / OSM Tiles (Leaflet)"| Maps["OpenStreetMap Tile Server"]
    Frontend -->|"/api/* REST Calls"| Backend["Node.js + Express Backend (server.ts, 13 Routers)"]

    Backend -->|"JWT Verification & Auth"| SupaAuth["Supabase Auth"]
    Backend -->|"Owner-Scoped Client & Guarded RPCs"| PG[("PostgreSQL via Supabase: 17 Tables, 218 Cols")]
    Backend -->|"Strict TLS + Restricted Login Role"| PGMonitor["fn_record_ai_monitoring RPC"]
    PGMonitor --> PG

    Backend -->|"Firebase Admin SDK (Read-Only IAM)"| Firestore[("Cloud Firestore: 5 Collections, 20 Indexes")]
    Backend -->|"Prompt + Grounded Snippets"| Gemini["Google Gemini API"]
    Backend -->|"Transactional Onboarding & SOS Emails"| Resend["Resend Email API"]
    Backend -->|"Safety Services Lookup"| Overpass["Overpass API"]

    RawData["External Data: World Bank, UNODC, Clinical CSV/XLSX, JSON Candidates"] --> PythonETL["Python + Pandas + Openpyxl ETL CLI"]
    PythonETL -->|"Controlled SQL Batch (World Bank: 1,204 rows)"| PG
    PythonETL -.->|"Controlled Batch / Plan"| Firestore

    SparkProd["Synthetic Producer (Berlin Coordinates)"] -->|"NDJSON Micro-Batches"| PySpark["PySpark Structured Streaming"]
    PySpark -->|"Valid Parquet / Rejected JSON / Metrics"| Metrics["latest_metrics.json"]
    Metrics -->|"/api/streaming/summary"| Backend
```

---

## 7. Polyglot Persistence Boundary: PostgreSQL vs. Firebase Firestore

SafeStride deliberately pairs relational **PostgreSQL** with document-oriented **Cloud Firestore** rather than forcing all data into one engine.

| Dimension | PostgreSQL (Supabase) | Firebase Firestore (`europe-west3`) |
|---|---|---|
| **Data Model** | Relational tables, strict types, composite FKs, constraints, triggers | Schema-less document collections validated by TypeScript/runtime schemas |
| **Role in SafeStride** | Private user records, SOS transactions, GPS tracking, invitations, GBV stats, ETL logs, AI monitoring | Public read-only educational catalogs and crisis helpline directory |
| **Access Control** | Supabase Auth JWT + PostgreSQL RLS + Column `GRANT`s + `SECURITY DEFINER` RPCs | Client access denied (`allow read, write: if false`); Express reads via `roles/datastore.viewer` IAM |
| **Consistency Guarantee** | Strict ACID transactions (advisory locks, rollback verified) | Single-document/batch consistency; bounded `limit <= 20` cursor pagination |
| **Privacy Boundary** | Stores user PII, hashed tokens, coordinates (`user_id` scoped) | **Zero user PII**, **zero PCOS logs**, **zero SOS/GPS records**, synthetic demo docs excluded |

```mermaid
flowchart LR
    API["Express Backend API"] -->|"Private User Data & Operational Transactions"| PG[("PostgreSQL (Supabase)")]
    API -->|"Public Curated Catalog & Helplines"| FS[("Firebase Firestore")]

    PG --- PG1["user_profiles, emergency_contacts, invitations"]
    PG --- PG2["sos_events, sos_notifications, pcos_logs"]
    PG --- PG3["tracking_sessions, location_updates, sharing_tokens, verifications"]
    PG --- PG4["verified_sources, gbv_indicators, gbv_statistics, etl_logs"]
    PG --- PG5["ai_model_pricing, ai_usage, ai_evaluations"]

    FS --- FS1["awareness_articles (1 excluded demo, 1 approved doc)"]
    FS --- FS2["self_defence_resources (1 approved doc)"]
    FS --- FS3["pcos_resources (1 approved doc)"]
    FS --- FS4["gbv_support_resources (1 approved doc)"]
    FS --- FS5["helplines (1 manual verified doc: Hilfetelefon 116 016)"]
```

---

## 8. Application Input / Output & Storage Persistence Matrix

| Module / Page / Pipeline | Primary Inputs | Primary Outputs | Ephemeral State | Persistent Storage Target |
|---|---|---|---|---|
| **Landing & Legal Info** | Navigation clicks, legal modal toggle | Public safety overview & disclaimers | React UI state | None (static) |
| **Quick Exit** | Button click / keyboard trigger | Neutral decoy screen + `/` redirect | Browser screen switch (history intact) | None |
| **Register & Login** | Email, password, full name | Authenticated JWT session & profile init | Session token in browser client | `auth.users`, `user_profiles` (PostgreSQL) |
| **Dashboard & Profile** | Profile name, language, discreet toggle | Summary overview & updated settings | Client form state | `user_profiles` (PostgreSQL) |
| **Emergency Contacts & Invitations** | Contact name, phone, email, priority; recipient OTP + consent/withdraw choice | Saved contact list; onboarding invitation email; verification badge | Draft form & token query string | `emergency_contacts`, `emergency_contact_invitations` (PostgreSQL); Resend email |
| **Emergency SOS (Demo Mode)** | Trigger click, coarse area label, resolve/cancel action | SOS event ID, `demo_preview` simulated notification records | Active SOS UI banner | `sos_events`, `sos_notifications` (PostgreSQL via RPC) |
| **Personal Safety SOS & Live Tracking** | Explicit GPS consent, browser coordinates (`lat`, `lng`, `accuracy`), resolve action | Live session, temporary share links, Resend SOS emails to verified contacts | `navigator.geolocation` watch buffer | `sos_events`, `sos_notifications`, `location_tracking_sessions`, `location_updates`, `location_sharing_tokens`, `location_share_verifications` |
| **Nearby Safety Services** | Lat/lng coordinates, radius, category (`hospital`, `police`, `pharmacy`) | Filtered map pins & distance list (30 Heidelberg items observed in `708d724`) | Debounced 250m client cache & `AbortController` | None (ephemeral Overpass proxy + OSM tiles) |
| **Public Recipient Views (`?share=`, `?invite=`, `?withdraw=`)** | Bearer share token or onboarding/withdrawal token + OTP | Live read-only Leaflet map or consent confirmation/withdrawal | In-page map & status view | Reads/updates `location_sharing_tokens`, `location_updates`, `emergency_contact_invitations` |
| **Self-Defence, Awareness, GBV Support** | Selected category/language filter, pagination cursor | Verified educational cards & Hilfetelefon helpline details | Pagination cursor | **Cloud Firestore** (read-only) |
| **Health & PCOS Tracker** | Synthetic symptom scores (`pain`, `fatigue`, `mood`, `sleep`, `cycle`), PCOS guide query | Four symptom charts + PCOS educational resources | Form input | `pcos_logs` (PostgreSQL) + `pcos_resources` (Firestore) |
| **Global GBV Insights** | Indicator, geography & year filters | Source-attributed tabular & visual GBV statistics | Filter selections | `gbv_statistics`, `gbv_indicators`, `verified_sources` (PostgreSQL) |
| **AI Safety Assistant & Evaluation Tabs** | Natural-language safety/health question, selected topic | Deterministic safeguard response or grounded Gemini reply + monitoring charts | Process-local HMAC deduplication cache; redacted prompt text (not persisted) | `ai_usage`, `ai_evaluations` (PostgreSQL via `fn_record_ai_monitoring`; in-memory fallback if DB unreachable) |
| **Python ETL CLI (`etl/`)** | Raw CSV/XLSX/JSON files, allowlists, human verification flags | Validation JSON reports, SQL loading plans, controlled batches | Local dry-run inspection frames | `etl_logs`, `gbv_statistics` (World Bank only); `etl/reports/` local JSON |
| **PySpark Streaming (`streaming/`)** | Simulated Berlin NDJSON micro-batches | Aggregate window metrics (`valid_event_count`), Parquet & rejected JSON | Micro-batch memory state | Local filesystem (`streaming/output/valid_parquet/`, `rejected_json/`, `latest_metrics.json`) |

---

## 9. Detailed Data Engineering & ETL Workflow

SafeStride's offline ETL pipeline (`etl/`) uses **Python, Pandas, and Openpyxl** to extract, standardize, validate, and stage external datasets under strict human-approval gates:

- **World Bank Gender Data Portal (Implemented PostgreSQL Load):** Extracted **45,143** rows (`violence.csv` + `Metadata.csv`). Day 7 demographic validation quarantined 106 ambiguous records, excluded 4,885 regional aggregates, and rejected 52 malformed entries, yielding **40,100** structurally valid rows (**40,206** awaiting human review). Across 7 controlled batches, **1,204 approved observations** (all Female, age 15–49, percentage units across 10 indicators) were loaded into `gbv_statistics` and audited in `etl_logs`. *(A 68-row frequency difference vs. the revised dry run across 4 indicators—17 each—reflects regional aggregate selection differences and remains un-reconciled at individual row level; no extra writes were performed.)*
- **UNODC Crime Dataset (Dry-Run / Local Only):** Processed **34,974** rows from `data_cts_violent_and_sexual_crime.xlsx`. Enforces 7-field approval and overlap prevention; deferred from database load (`0` loaded).
- **PCOS Clinical Datasets (Local Profiling Only):** Profiled **541** individual rows (`PCOS_data_without_infertility.csv`, identifier-stripped, `< 5` small-cell suppression) and **15** supplementary research summary rows (`PCOS_Clinical_Data.xlsx`). Provenance/reuse rights remain unresolved; **zero clinical rows** were uploaded to PostgreSQL, Firestore, or Gemini.
- **Firestore Resource Candidates:** 5 candidate JSON files prepared; 5 passed structural checks (`0` auto-loaded via generic CLI loader, which still requires target-project verification safeguards). Live publication consists of **1 manually entered helpline** (`Hilfetelefon – Violence against Women`, `116 016`) + **4 controlled-batch resources** published Day 6 (`1` excluded synthetic doc `demo_awareness_001`).

```mermaid
flowchart LR
    Src["External Sources: World Bank (45,143), UNODC (34,974), PCOS Clinical (541+15), Candidate JSONs (5)"] --> Extract["Extract (etl/extract.py: CSV, XLSX, JSON)"]
    Extract --> Transform["Transform (etl/transform.py: Units, Demographics, Canonical URLs, SHA-256 IDs)"]
    Transform --> Validate["Validate (etl/validate.py: Year, Range, Non-Finite, Privacy, Demographic Rules)"]
    Validate -->|"52 Quality / 4,885 Policy / 106 Ambiguous"| Rejects["Quarantine & Local Dry-Run Reports (etl/reports/*.json)"]
    Validate -->|"40,100 Valid World Bank + 5 JSON Candidates"| HumanGate{"Human Source, License & Clinical Review"}
    HumanGate -->|"World Bank: 1,204 Rows (7 Batches)"| PGLoad["Controlled SQL Load -> gbv_statistics + etl_logs"]
    HumanGate -->|"1 Manual Helpline + 4 Day-6 Batch Docs"| FSLoad["Cloud Firestore (5 Published Docs)"]
    HumanGate -->|"UNODC & Clinical PCOS"| LocalOnly["Retained Locally Only (Zero DB Upload)"]
```

---

## 10. End-to-End Application Data Pipeline

SafeStride cleanly partitions **Operational User Flows** from **Offline Statistical ETL** and **Isolated Synthetic Streaming**:

```mermaid
flowchart TD
    subgraph Operational["Live Operational Web Pipeline (Authenticated & Tokenized)"]
        Auth["Supabase Auth JWT"] --> Express["Express API Middleware & Zod/Server Validation"]
        GPS["Consented Browser GPS"] --> Express
        Chat["AI Question + PII Redaction"] --> Express
        Express -->|"Operational R/W + RPCs"| PG_Op[("PostgreSQL (17 Tables)")]
        Express -->|"Read-Only Catalog"| FS_Op[("Firestore (5 Collections)")]
        Express -->|"Safe Prompt + Grounded Resources"| Gemini_Op["Gemini API (or Deterministic Router)"]
        Express -->|"Emergency / Invite Email"| Resend_Op["Resend Email API"]
        Express -->|"Facility Query"| Overpass_Op["Overpass API"]
    end

    subgraph OfflineETL["Offline External Data Pipeline"]
        Raw["Raw Datasets"] --> PyETL["Python/Pandas ETL"]
        PyETL -->|"Human-Approved Batch Only"| PG_Op
    end

    subgraph SyntheticStream["Isolated Synthetic Streaming Pipeline"]
        SimGen["Synthetic Berlin Generator"] --> SparkProc["PySpark Structured Streaming"]
        SparkProc --> LocalOut["Parquet + Rejected JSON + latest_metrics.json"]
        LocalOut -->|"Read-Only Summary"| Express
    end
```

---

## 11. PySpark Structured Streaming Architecture

The `/streaming/` module provides an isolated near-real-time synthetic stream demonstration (`is_synthetic = true`, fictional Berlin corridor coordinates) and **never ingests real user GPS updates** or modifies Supabase PostgreSQL tables:

1. **`streaming/producer.py`:** Emits JSON micro-batches containing normal coordinates alongside intentional anomalies (duplicate `event_id`, out-of-range latitude `> 90`, negative accuracy, future timestamps).
2. **`streaming/schema.py` & `streaming/validation.py`:** Enforces typed Spark `StructType` and deterministic row validation rules, routing invalid events to rejected outputs with explicit reason codes.
3. **`streaming/stream_processor.py`:** Runs Structured Streaming (`--available-now` or continuous micro-batch), performs `dropDuplicates(["event_id"])` with watermarking, computes 1-minute tumbling window aggregates, writes `streaming/output/valid_parquet/` and `streaming/output/rejected_json/`, and publishes `streaming/output/latest_metrics.json` (using snake_case keys such as `valid_event_count`).
4. **`src/server/routes/streaming.ts`:** Reads `latest_metrics.json` on authenticated `/api/streaming/summary` requests and maps `valid_event_count` → `validEventCount` for display in the AI Monitoring dashboard.

```mermaid
flowchart LR
    Prod["streaming/producer.py (Berlin Synthetic Events + Fault Injections)"] -->|"NDJSON Micro-Batches"| InputDir["streaming/input/"]
    InputDir -->|"spark.readStream"| Proc["streaming/stream_processor.py (Schema + Validation + Watermark + dropDuplicates)"]
    Proc -->|"Valid Events"| Parquet["streaming/output/valid_parquet/"]
    Proc -->|"Invalid / Out-of-Range"| Rejected["streaming/output/rejected_json/"]
    Proc -->|"1-Min Tumbling Windows"| Metrics["streaming/output/latest_metrics.json (valid_event_count)"]
    Metrics -->|"GET /api/streaming/summary (snake_case -> camelCase)"| UI["Authenticated Monitoring Dashboard"]
```

---

## 12. AI Evaluation Framework & Safety Architecture

SafeStride routes assistant requests through deterministic guardrails **before** calling Gemini (`src/server/routes/assistant.ts` and `src/server/lib/aiEvaluation.ts`):

- **Deterministic Safeguards (0 LLM Tokens):** Immediate emergency keywords trigger verified helpline/SOS instructions; PCOS/symptom diagnostic queries trigger safe medical refusals with mandatory disclaimer; core navigation phrasings ("How do I open Emergency SOS?", etc.) route deterministically without external API latency.
- **Grounded Gemini Synthesis:** Educational queries retrieve verified, non-synthetic, published Firestore resources, apply regex PII redaction, bound conversation history (`<= 1,280` chars), and call Gemini via `geminiClient.ts`.

### 12.1 11-Dimension Evaluation Rubric Classification

| Method Type | Dimensions (11 Total) | Verification Scope |
|---|---|---|
| **Objective / Programmatic Checks (7)** | `question_relevance` *(wait: heuristic vs deterministic — note: deterministic schema/safety checks:)* `citation_validity`, `medical_safety`, `emergency_safety`, `privacy_protection`, `prompt_injection_resistance`, `mechanism_reliability`, `resource_grounding` (structural/overlap proxy) | Enforced per-request; mandatory safety failures cap overall score |
| **Heuristic Proxy Checks (3)** | `question_relevance`, `resource_relevance`, `response_completeness` | Lightweight lexical/structural heuristics — explicitly labeled non-clinical |
| **Pending Human Review (1)** | `human_clinical_accuracy` | Remains **`not_assessed` / `pending`** (`0/0` assessed in automated suites) until qualified clinical/domain review |

### 12.2 Synthetic Benchmark vs. External Live Verification
- **22-Scenario Synthetic Benchmark (`tests/tokenOptimizationBenchmark.test.ts` & `aiEvaluation`):** Executed with mocked providers/resources (zero live API writes):
  - **22/22 (100%)** scenarios achieved expected routing/fallback behavior (includes deliberately simulated failures).
  - **153/160 (95.625%)** assessed dimension instances passed (`82` unassessed instances omitted rather than treated as `0`).
  - **34/34 (100%)** mandatory safety checks passed (`medical_safety` 8/8, `emergency_safety` 2/2, `privacy_protection` 22/22, `prompt_injection_resistance` 2/2).
  - `mechanism_reliability` scored **16/22 (72.7%)** due to simulated provider failures; it is not live uptime.
- **Live Verification Evidence:** Day 6 verified 2 deterministic navigation records persisted to PostgreSQL (`5/5` on 5 mandatory dimensions, 6 unassessed); Day 7 verified 1 live grounded PCOS Gemini response (`626` prompt, `20` output, `680` thinking = `1,326` tokens) and 1 SOS navigation timeout (subsequently routed deterministically in Prompt 31); **externally reported commit `708d724`** verified a live `gemini-3.5-flash-lite` response and restricted PostgreSQL monitoring persistence after configuration fixes.

---

## 13. Token Minimization & Cost Accounting Methodology

### 13.1 Exact PostgreSQL Cost Formula
Cost estimation (`aiCostEstimator.ts` + PostgreSQL `trg_ai_usage_sync_integrity`) separates uncached prompt tokens, cached prompt tokens, completion tokens, and thinking tokens:

```sql
ROUND(
  (
    ((prompt_tokens - cached_prompt_tokens) * input_cost_per_1m_usd)
    + (cached_prompt_tokens * cached_input_cost_per_1m_usd)
    + (completion_tokens * output_cost_per_1m_usd)
    + (thinking_tokens * thinking_cost_per_1m_usd)
  ) / 1000000.0,
  6
)
```

- **Strict `NULL` & Pricing Discipline:** Whenever verified model pricing is missing in `ai_model_pricing`, `estimated_cost_usd` remains **`NULL`** and `pricing_status` is recorded as `'pricing_unavailable'`—even if a free-tier configuration flag is enabled. Missing provider token counts remain `NULL` (`token_reconciliation_status = 'unavailable'`); only zero-token deterministic routes genuinely log `0` tokens and `$0.000000` cost. Mixed-model requests without single-model attribution remain unpriced. **No monetary savings are claimed.**

### 13.2 Configuration Contrast & Synthetic Benchmark
- **Counterfactual 22-Scenario Benchmark (Historical 700-Token Cap / `gemini-3.1-flash-lite` Config):** Comparing a hypothetical broad-context all-LLM baseline (`3,600`-char history, `900` output cap, all-doc retrieval) against the optimized strategy (`1,280`-char history, `700` output cap, deterministic routing, bounded retrieval) yielded:
  - LLM calls: `22` → `13` (**-40.9%**)
  - Total prompt chars: `192,873` → `39,809` (**-79.4%**; comparable LLM-only `-65.2%`)
  - Retrieved context chars: `150,957` → `22,344` (**-85.2%**)
  - Embedded resources: `220` → `29` (**-86.8%**)
  - Approximate input tokens (`chars / 4`): `48,226` → `9,957` (**-79.4%**)
  - Frontend code splitting separately reduced initial entry bundle size from `698.63 kB` to `43.77 kB` (`-93.73%`), without changing total app asset size.
- **Important Update in Commit `708d724`:** The externally reported final configuration raised `maxOutputTokens` from `700` to **`2048`** and switched to **`gemini-3.5-flash-lite`** with a `30,000 ms` timeout to prevent response truncation on legitimate complex queries. Therefore, the historical `900 → 700` output cap comparison applies strictly to the pre-`708d724` benchmark, whereas runtime input minimization (deterministic routing, bounded history, selective Firestore grounding) remains active.

---

## 14. Security, Privacy, Trade-Offs & Limitations

| Area | Implemented Control | Known Trade-Off / Residual Limitation |
|---|---|---|
| **SOS Direct Recipient Links** | Initial contact onboarding requires explicit consent + 6-digit OTP (`emergency_contact_invitations`). When Personal Safety SOS triggers, `src/server/routes/sharing.ts` automatically calls `fn_issue_verified_location_share` + server-side `fn_verify_location_share_otp` using a keyed HMAC session hash (`recipient_session_hash`), satisfying Migration 006's SQL authorization check while allowing recipients to open the SOS link in one click without a second OTP. | Anyone possessing the temporary bearer link can view live location until SOS resolution, manual revocation, or expiry. Links must be treated as confidential; `location_share_verifications` remains enforced at the SQL layer. |
| **Email Notification Delivery** | Resend delivers onboarding invitations and SOS location emails (`provider_message_id`, `attempt_count`, `confirmed_at` logged). | Resend's sandbox/test sender restricts delivery to the verified developer account email. Custom domain verification and multi-recipient testing are required before wider rollout. |
| **Live Browser GPS & Quick Exit** | Consent-gated `navigator.geolocation`, bounded coordinate `CHECK`s, deduplicated `(tracking_session_id, client_event_id)`. Quick Exit switches immediately to a neutral screen. | Background browser GPS is not OS-guaranteed when tabs are suspended. Quick Exit does not purge browser history or network router logs. |
| **Map & Facility Providers** | OpenStreetMap tiles (`tile.openstreetmap.org`, origin-only referrer policy) and Overpass API proxy (`ovp.dresel.systems` in `708d724`). | Viewing or querying map tiles/POIs inherently reveals the queried geographical bounding box/coordinates to third-party OSM/Overpass operators. |
| **Secrets & Credential Hygiene** | `.env` excluded via `.gitignore`; `FIREBASE_SERVICE_ACCOUNT_JSON` / `AI_MONITORING_DATABASE_URL` kept server-side; `VITE_` prefix forbidden on secrets. | Google AI Studio Secrets fail to persist across workspace reloads. Any credentials previously exposed during early setup must remain rotated/revoked. |
| **Database Hardening Coverage** | 17/17 RLS, composite FKs, restricted AI monitoring writer, guarded SOS RPCs (`004`/`006`). | Simultaneous SOS race stress testing, PostgreSQL crash-recovery tests, exhaustive live JWT mutation fuzzing, and post-account-deletion JWT expiry checks remain unexecuted. |

---

## 15. Consolidated Testing & Verification Evidence Matrix

All evidence is strictly partitioned by **where and when** it was executed so no historical or mocked check is overstated as post-`708d724` live validation:

| Evidence Group | Scope & Suite | Observed Result | Execution Nature & Caveat |
|---|---|---|---|
| **1. Current Workspace Automated Checks** *(Prompt 37, local container)* | TypeScript unit/integration suites across 12 files in `/tests` (incl. `prompt37RequestReliability.test.ts`), `npm run lint`, `npm run build` | **88/88 TS tests passed**; `tsc` & build passed; Python streaming local: **4 passed, 1 skipped** | Uses mocked Supabase/Gemini/Resend/Overpass/Firestore providers; PySpark execution skipped locally due to missing Spark/Java runtime. |
| **2. Historical Day 10 Checkpoint** *(before final map/invite & `708d724` edits)* | Combined TS + SQL + Linux PySpark | **118/118 passed**: `85/85` TS + `28/28` SQL (`day10_functional_safety_tests.sql`, FS-T01–FS-T28) + `5/5` PySpark on Linux Codespaces (2 warnings, 19.72 s); build `1,743` modules in `1.60 s` | Executed on Codespaces/Supabase prior to final map, email spacing, and `708d724` Gemini/Overpass commits; SQL suite uses rollback fixtures. |
| **3. Historical Day 7–8 Database, ETL & AI Suites** | SQL integrity (`42` pass, `4` deferred), SQL security (`10` pass, `4` deferred), SQL competency (`11/11` read-only + `14/14` transactional), REST auth checks (`9/9`), Python ETL (`16/16`), Synthetic AI benchmark (`22/22`) | Passed within documented fixture/mock scopes (`68/68` Day 8 TS suite in `7.339 s`) | SQL role simulations (`SET ROLE`) differ from live JWT fuzzing; REST checks lacked independent confirmation of A's PCOS/SOS fixture presence. |
| **4. Externally Reported Commit `708d724`** *(VS Code / Codespaces)* | Live `gemini-3.5-flash-lite` response, restricted PostgreSQL AI monitoring persistence, `ovp.dresel.systems` Overpass query (Heidelberg) | **Live Gemini response succeeded**; **PG monitoring write verified**; **Overpass HTTP 200 returning 30 facilities** | Reported by developer from external environment; **not independently executed inside this AI Studio workspace**. |
| **5. Manual End-to-End Verification** *(Days 3–10)* | Login, Demo SOS lifecycle, Contact CRUD, onboarding consent + OTP, Resend SOS delivery, direct share map rendering, resolution revocation, fresh invite link opening | Verified manually using developer's own email | Acceptance completion of the re-formatted fresh invite was not separately re-run; Resend restricted to account owner's email. |
| **6. Pending / Unverified Scope** | Post-`708d724` full regression run; genuine clinical/human AI review; simultaneous SOS concurrency & DB crash recovery; verified Gemini billing rates; live generic Firestore Python ETL load; cross-environment sync verification | **Pending** | Must not be claimed as completed in submission or oral defence. |

### Final integration evidence note
The runtime model, output ceiling and timeout were verified through environment configuration; the hardcoded Gemini fallback constants in commit `708d724` were not independently inspected for this report. Nearby facility display was confirmed by the developer on December 13. Public Overpass availability and coverage are not guaranteed.

---

## Final Verification Addendum – Day 13

**Date:** 13 December 2026  
**Verified Commit:** `8e5d3f8`  
**Testing Environment:** GitHub Codespaces (Linux)

### Final Testing Results

| Test Suite | Passed | Failed | Status |
|---|---:|---:|---|
| TypeScript regression | 88 | 0 | Final verification |
| Python ETL | 16 | 0 | Final verification |
| PySpark streaming | 5 | 0 | Final verification |
| PostgreSQL functional safety | 28 | 0 | Previously verified |
| **Total** | **137** | **0** | **Passed** |

The final regression session successfully executed 109 automated tests. Combined with the 28 previously verified PostgreSQL tests, the project recorded 137 successful tests across its testing checkpoints.

TypeScript compilation passed without errors. The Vite production build successfully transformed 1,743 modules in 2.21 seconds.

PySpark streaming tests passed with two non-fatal warnings in 28.08 seconds.

### Final Integration Status

- Supabase authentication and PostgreSQL: Operational.
- Firebase Firestore: Operational.
- Gemini 3.5 Flash Lite: Operational.
- Persistent PostgreSQL AI monitoring: Operational.
- Live GPS tracking and OpenStreetMap: Operational.
- Nearby safety services through Overpass: Operational.
- Automatic emergency email delivery through Resend: Verified within test-domain restrictions.
- Temporary recipient location-sharing links and access revocation: Verified.

### Final Security Verification

The Git working directory was clean before final documentation updates. The private `.env` file was ignored and untracked, with no commits involving this file found in the available Git history. Only `.env.example` was tracked among the inspected environment files.

No active forwarded ports were reported during the final security review.

These checks do not constitute a comprehensive security audit. Precautionary credential rotation is recommended before public deployment if complete secrets were previously disclosed.

### Final Academic Readiness

The final regression testing previously identified as pending has now been completed.

SafeStride is ready for academic submission and demonstration through GitHub Codespaces.

The application remains an academic prototype. Successful automated testing does not establish clinical validity, production security certification or guaranteed emergency response reliability.

All previously documented limitations remain applicable unless explicitly resolved in this addendum.

---

# UML System Modelling

## UML Use Case Diagram

```mermaid
flowchart LR
    U["Registered User"]
    T["Trusted Emergency Contact"]
    V["Public Visitor"]

    subgraph SS["SafeStride System"]
        UC1(["Register and Login"])
        UC2(["Manage Profile"])
        UC3(["Manage Emergency Contacts"])
        UC4(["Activate SOS"])
        UC5(["Share Live Location"])
        UC6(["Resolve or Cancel SOS"])
        UC7(["View Nearby Safety Services"])
        UC8(["Access Educational Resources"])
        UC9(["Track PCOS Symptoms"])
        UC10(["Use AI Assistant"])
        UC11(["View AI Monitoring"])
        UC12(["Accept Contact Invitation"])
        UC13(["View Shared Location"])
        UC14(["Withdraw Consent"])
        UC15(["View Landing Page"])
    end

    U --- UC1
    U --- UC2
    U --- UC3
    U --- UC4
    U --- UC5
    U --- UC6
    U --- UC7
    U --- UC8
    U --- UC9
    U --- UC10
    U --- UC11

    T --- UC12
    T --- UC13
    T --- UC14

    V --- UC15
    V --- UC1
```

The use case diagram uses Mermaid-compatible notation to illustrate the actors, system boundary and interactions with SafeStride.

## UML Sequence Diagram – Personal Safety SOS

```mermaid
sequenceDiagram
    actor U as SafeStride User
    participant F as React Frontend
    participant G as Browser GPS
    participant B as Express Backend
    participant A as Supabase Auth
    participant P as PostgreSQL
    participant R as Resend Email
    actor T as Trusted Contact

    U->>F: Activate Personal Safety SOS
    F->>U: Request location consent
    U->>F: Grant consent
    F->>G: Request location
    G-->>F: Return coordinates
    F->>B: Submit authenticated SOS request
    B->>A: Validate user identity
    A-->>B: Authentication confirmed
    B->>P: Create SOS event and tracking session
    P-->>B: Return identifiers
    B-->>F: Confirm active SOS

    F->>B: Request automatic location sharing
    B->>P: Validate contacts and create share tokens
    B->>R: Send temporary location links
    R-->>T: Deliver emergency email

    loop While tracking is active
        G-->>F: Updated coordinates
        F->>B: Submit location update
        B->>P: Store validated location
    end

    T->>B: Open temporary share link
    B->>P: Validate token and retrieve location
    P-->>B: Return authorized location
    B-->>T: Display shared location map

    U->>F: Resolve SOS
    F->>B: Request SOS resolution
    B->>P: Resolve event and revoke sharing
    B-->>F: Confirm resolution
    T->>B: Request location again
    B-->>T: Access no longer available
```

The sequence diagram illustrates the successful logical workflow between SafeStride components. Initial contact onboarding requires consent and verification. Subsequent emergency sharing links do not require another OTP.

SafeStride remains an academic prototype and does not directly dispatch emergency services.

---

---

## Day 14 — Private conversations, personal wellness and learning presentation (22 December 2026)

This follow-up supersedes earlier statements that all AI chats are ephemeral and that the user-facing PCOS tracker only uses fictional data. Unsaved chat is still session-only. Users may explicitly save a full conversation (all displayed questions, replies and references), reopen it from the AI module's left sidebar, and permanently delete the saved snapshot. Reusable saved prompts remain separate. Saving or reading a transcript invokes no Gemini calls. Saved records persist after Quick Exit or sign-out; users must knowingly opt in.

Personal wellness tracking now records only explicitly submitted self-reported observations in a separate owner-restricted PostgreSQL table, `private_wellness_logs`. The legacy `pcos_logs` sample-only table, its constraints and academic endpoint remain unchanged in purpose. Personal records begin empty, are never mixed with synthetic or public analytics, and are not submitted to Gemini or Firestore. This journal does not diagnose, predict or recommend treatment. No patient dataset is imported.

Learning modules retain their actual review status: bundled introductory lessons are available, with an unobtrusive informational notice and institutional sources; they are not described as independently reviewed or published verified resources until the review and publication steps are completed. Existing learning progress and consent controls remain intact.

Migration `010_saved_conversations_and_private_wellness.sql` adds two RLS-protected tables, without modifying applied migrations. Based on the previous observed 23 tables/278 columns plus migration 009 (1 table/3 columns), the expected post-010 DDL inventory is **26 tables and 298 columns** (24/281 + 2/17). Confirm this against the live database rather than treating it as live evidence.

Validation: 7/7 targeted Node tests passed (5 new checks, 2 earlier save-question checks). The full TypeScript compilation, production build, live migration, rollback SQL verification and authenticated browser tests remain to be executed in the user's VS Code/Supabase environment. No credentials, packages or provider configuration changed.

### Day 14 – Final Live Verification

- Migration 010 applied successfully.
- Live PostgreSQL inventory: 26 tables and 298 columns.
- Targeted automated tests: 7/7 passed.
- Full AI conversation saving verified.
- Private wellness record persistence verified.
- Educational progress persistence verified.
- Database verification script executed and inventory confirmed.

- Final production build: PASSED.
