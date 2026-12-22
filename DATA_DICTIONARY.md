# SafeStride – Data Dictionary
**Development Stage:** Day 8 – Final Database Integration and Verification  
**Database:** PostgreSQL through Supabase  
**Application Tables:** 12  
**Total Attributes:** 148  
**Last Updated:** December 9, 2026  
**Status:** Deployed academic prototype; targeted integrity and security verification completed, with outstanding limitations.
## 1. Introduction
This data dictionary describes the attributes used in the SafeStride relational database. It provides information about attribute names, data types, nullability, constraints and their intended purposes.
## 2. Abbreviations
| Abbreviation | Meaning |
|---|---|
| PK | Primary Key |
| FK | Foreign Key |
| NN | NOT NULL |
| UQ | Unique |
| UUID | Universally Unique Identifier |
| NULL | Missing or unavailable value |
| TIMESTAMPTZ | Timestamp with time zone |
| RLS | Row-Level Security |
All application tables use UUID primary keys. Except for user_profiles, primary key values are automatically generated using gen_random_uuid().
## 3. Table: user_profiles
**Purpose:** Stores user information and application preferences.
**Attributes:** 7
**Classification:** Private personal information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK and FK referencing auth.users. |
| full_name | VARCHAR(120) | No | User's full name. |
| preferred_language | VARCHAR(10) | No | Supported languages: en, fr, es, sw. Default en. |
| discreet_mode_enabled | BOOLEAN | No | Indicates whether discreet mode is enabled. Default false. |
| is_synthetic_test_user | BOOLEAN | No | Identifies fictional test accounts. Default false. |
| created_at | TIMESTAMPTZ | No | Profile creation timestamp. Default now(). |
| updated_at | TIMESTAMPTZ | No | Last modification timestamp. |
**Example:** Nadia Mensah, en, discreet mode enabled.
## 4. Table: emergency_contacts
**Purpose:** Stores trusted contacts associated with individual users.
**Attributes:** 10
**Classification:** Private personal information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the contact. |
| user_id | UUID | No | FK referencing user_profiles. |
| contact_name | VARCHAR(120) | No | Name of the emergency contact. |
| relationship | VARCHAR(60) | No | Relationship with the user. Default Trusted Contact. |
| phone_number | VARCHAR(30) | No | Contact telephone number with format validation. |
| email | VARCHAR(255) | Yes | Optional email address with format validation. |
| priority_order | SMALLINT | No | Notification priority between 1 and 5. Default 1. |
| is_active | BOOLEAN | No | Indicates whether the contact is active. Default true. |
| created_at | TIMESTAMPTZ | No | Record creation timestamp. |
| updated_at | TIMESTAMPTZ | No | Last modification timestamp. |
**Additional constraints:** Each user must have unique contact priority values. Contact ownership cannot be modified. Migration 004 restricts authenticated INSERT to user_id, contact_name, relationship, phone_number, email, priority_order and is_active; UPDATE permits the same fields except user_id. System-managed identifiers and timestamps are not client-writable.
**Example:** Amara Okafor, Sister, Priority 1.
## 5. Table: sos_events
**Purpose:** Records simulated emergency events.
**Attributes:** 8
**Classification:** Sensitive private safety information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the SOS event. |
| user_id | UUID | No | FK referencing user_profiles. |
| is_demo_mode | BOOLEAN | No | Must remain true during prototype development. |
| coarse_area_label | VARCHAR(100) | No | Approved fictional location label. |
| status | VARCHAR(20) | No | active, resolved or cancelled. Default active. |
| triggered_at | TIMESTAMPTZ | No | Time when the SOS event was triggered. |
| resolved_at | TIMESTAMPTZ | Yes | Time when the event was resolved. |
| updated_at | TIMESTAMPTZ | No | Last modification timestamp. |
**Additional constraints:** Ownership and demonstration mode cannot be modified. Resolution timestamps must follow the event timeline. Migration 001 enforces at most one active SOS per user, protects triggered_at and completed timestamps, and permits active to resolved or cancelled transitions only; terminal states cannot be reopened. Migration 004 revokes direct authenticated INSERT, UPDATE and DELETE access and requires the controlled SECURITY DEFINER functions fn_trigger_demo_sos and fn_transition_demo_sos_status for creation and lifecycle changes. Owner-scoped SELECT remains available.
**Example:** Demo Mode - Campus Sample Zone, resolved.
## 6. Table: sos_notifications
**Purpose:** Records simulated notifications associated with SOS events and emergency contacts.
**Attributes:** 8
**Classification:** Sensitive private safety information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the notification. |
| user_id | UUID | No | User identifier used for ownership enforcement. |
| sos_event_id | UUID | No | Part of the composite FK referencing sos_events. |
| contact_id | UUID | No | Part of the composite FK referencing emergency_contacts. |
| is_demo_mode | BOOLEAN | No | Must remain true during prototype development. |
| channel | VARCHAR(20) | No | Restricted to demo_preview in demonstration mode. |
| delivery_status | VARCHAR(20) | No | Restricted to simulated in demonstration mode. |
| sent_at | TIMESTAMPTZ | No | Simulated notification timestamp. |
**Additional constraints:** The SOS event and emergency contact must belong to the same user. Each event-contact combination must be unique. Migration 001 supports atomic event and notification creation through fn_trigger_demo_sos. Contact deletion cascades to associated notifications, not the SOS event. Migration 004 removes direct authenticated notification writes; simulated notification creation occurs within the SOS trigger RPC transaction.
**Example:** demo_preview, simulated.
## 7. Table: pcos_logs
**Purpose:** Stores structured PCOS symptom measurements.
**Attributes:** 12
**Classification:** Highly sensitive health information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the health log. |
| user_id | UUID | No | FK referencing user_profiles. |
| log_date | DATE | No | Date of the symptom log. Default current date. |
| cycle_day | SMALLINT | Yes | Menstrual cycle day between 1 and 180. |
| pain_level | SMALLINT | Yes | Pain measurement between 0 and 10. |
| fatigue_level | SMALLINT | Yes | Fatigue measurement between 0 and 10. |
| acne_severity | SMALLINT | Yes | Acne severity between 0 and 5. |
| sleep_hours | NUMERIC(3,1) | Yes | Hours of sleep between 0 and 24. |
| mood_category | VARCHAR(30) | Yes | calm, steady, tired, anxious, irritable or low. |
| is_synthetic_data | BOOLEAN | No | Must remain true during prototype testing. |
| created_at | TIMESTAMPTZ | No | Record creation timestamp. |
| updated_at | TIMESTAMPTZ | No | Last modification timestamp. |
**Additional constraints:** Only one log per user per date is permitted. At least one symptom measurement must be provided.
**Example:** Pain level 3, sleep hours 6.5, fatigue level NULL.
A NULL measurement represents missing information rather than a measurement of zero.
## 8. Table: verified_sources
**Purpose:** Maintains information about reference sources and their verification status.
**Attributes:** 10
**Classification:** Public reference information with restricted internal metadata.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the source. |
| organization_name | VARCHAR(150) | No | Name of the publishing organization. |
| publication_title | VARCHAR(255) | No | Title of the reference publication. |
| source_url | TEXT | No | Unique HTTP or HTTPS source address. |
| domain | VARCHAR(30) | No | health, gbv_statistics, gbv_support, legal or self_defence. |
| verification_status | VARCHAR(20) | No | unverified, verified or needs_review. |
| last_verified_at | DATE | Yes | Date of the most recent verification. |
| is_synthetic_placeholder | BOOLEAN | No | Identifies fictional reference sources. Default false. |
| created_at | TIMESTAMPTZ | No | Record creation timestamp. |
| updated_at | TIMESTAMPTZ | No | Last modification timestamp. |
**Additional constraints:** Verified sources require a verification date. Fictional placeholder sources cannot be classified as verified.
## 9. Table: gbv_indicators
**Purpose:** Defines statistical indicators used to measure gender-based violence.
**Attributes:** 7
**Classification:** Public statistical reference information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the indicator. |
| indicator_code | VARCHAR(80) | No | Unique indicator code. |
| indicator_name | VARCHAR(200) | No | Name of the statistical indicator. |
| indicator_definition | TEXT | No | Explanation of what the indicator measures. |
| measurement_unit | VARCHAR(40) | No | percentage, rate_per_100k, count or index_score. |
| created_at | TIMESTAMPTZ | No | Record creation timestamp. |
| updated_at | TIMESTAMPTZ | No | Last modification timestamp. |
**Additional constraints:** Measurement units cannot be changed when related statistical observations already exist.
## 10. Table: etl_logs
**Purpose:** Records extraction, transformation and loading activities.
**Attributes:** 14
**Classification:** Restricted operational information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the ETL operation. |
| pipeline_name | VARCHAR(100) | No | Name of the data processing pipeline. |
| source_file | VARCHAR(255) | No | Name of the input file. |
| source_format | VARCHAR(10) | No | csv or json. |
| target_store | VARCHAR(20) | No | postgresql or firestore. |
| records_read | INTEGER | No | Number of extracted records. |
| records_valid | INTEGER | No | Number of valid records. |
| records_loaded | INTEGER | No | Number of successfully loaded records. |
| records_rejected | INTEGER | No | Number of rejected records. |
| processing_duration_ms | INTEGER | Yes | Processing duration in milliseconds. |
| status | VARCHAR(20) | No | running, success, partial or failed. |
| error_summary | TEXT | Yes | Summary of processing errors. |
| started_at | TIMESTAMPTZ | No | Pipeline starting timestamp. |
| completed_at | TIMESTAMPTZ | Yes | Pipeline completion timestamp. |
**Additional constraints:** Record counts must be non-negative. Loaded records cannot exceed valid records. Valid and rejected records cannot exceed extracted records. Successful operations must load all valid records. Completed operations require appropriate completion timestamps and processing duration; NULL duration is not valid for a successful completed operation.
**Example:** Records read 10, valid 8, loaded 8, rejected 2, status partial.
## 11. Table: gbv_statistics
**Purpose:** Stores structured statistical observations concerning gender-based violence.
**Attributes:** 12
**Classification:** Public statistical information subject to verification and synthetic-data restrictions.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the statistical observation. |
| indicator_id | UUID | No | FK referencing gbv_indicators. |
| source_id | UUID | No | FK referencing verified_sources. |
| etl_log_id | UUID | No | FK referencing etl_logs. |
| region_or_country | VARCHAR(120) | No | Geographical area represented by the observation. |
| reporting_year | SMALLINT | No | Reporting year between 1990 and 2100. |
| age_group | VARCHAR(40) | Yes | Age group represented by the observation. |
| sex_scope | VARCHAR(30) | Yes | Population sex classification. |
| metric_value | NUMERIC(12,4) | No | Non-negative statistical measurement. |
| is_synthetic_data | BOOLEAN | No | Identifies fictional statistical observations. |
| created_at | TIMESTAMPTZ | No | Record creation timestamp. |
| updated_at | TIMESTAMPTZ | No | Last modification timestamp. |
**Additional constraints:** Percentage indicators must have values between 0 and 100. Duplicate observations are restricted, including observations containing NULL demographic attributes. Non-synthetic statistics require verified, non-placeholder sources.
**Example:** Fictional North Region, 64.5%.
## 12. Table: ai_model_pricing
**Purpose:** Maintains historical AI model pricing records.
**Attributes:** 12
**Classification:** Restricted operational and financial information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the pricing record. |
| model_id | VARCHAR(80) | No | AI model identifier. |
| effective_from | TIMESTAMPTZ | No | Starting timestamp of the pricing period. |
| effective_until | TIMESTAMPTZ | Yes | Ending timestamp of the pricing period. |
| input_cost_per_1m_usd | NUMERIC(10,6) | No | Input cost per million tokens in USD. |
| cached_input_cost_per_1m_usd | NUMERIC(10,6) | No | Cached input cost per million tokens. |
| output_cost_per_1m_usd | NUMERIC(10,6) | No | Output cost per million tokens. |
| thinking_cost_per_1m_usd | NUMERIC(10,6) | No | Thinking cost per million tokens. |
| is_active | BOOLEAN | No | Indicates the active pricing record. |
| is_synthetic_placeholder | BOOLEAN | No | Identifies fictional pricing information. |
| created_at | TIMESTAMPTZ | No | Record creation timestamp. |
| updated_at | TIMESTAMPTZ | No | Last modification timestamp. |
**Additional constraints:** Pricing values must be non-negative. Pricing periods for the same model cannot overlap. Historical rates referenced by AI usage records are protected from modification.
**Example:** fictional-demo-model, input cost USD 0.10 per million tokens.
All example pricing values are fictional and do not represent actual Gemini API prices.
## 13. Table: ai_usage
**Purpose:** Records AI request performance, token consumption and estimated expenditure.
**Attributes:** 29
**Classification:** Restricted operational information with a potentially identifiable user reference.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the AI request. |
| user_id | UUID | Yes | FK referencing user_profiles. |
| pricing_id | UUID | Yes | Part of the composite FK referencing ai_model_pricing. |
| model_id | VARCHAR(80) | No | Identifier of the AI model used. |
| topic_category | VARCHAR(40) | No | safety, pcos, gbv_support, awareness or general. |
| prompt_tokens | INTEGER | Yes | Total measured input tokens. |
| cached_prompt_tokens | INTEGER | Yes | Cached tokens included within prompt tokens. |
| completion_tokens | INTEGER | Yes | Measured completion tokens. |
| thinking_tokens | INTEGER | Yes | Measured reasoning or thinking tokens. |
| reconciled_total_tokens | INTEGER | Yes | Automatically generated token total when required measurements are available. |
| api_reported_total_tokens | INTEGER | Yes | Total token count reported by the AI provider. |
| token_reconciliation_status | VARCHAR(20) | No | matched, variance_noted or unavailable. |
| response_time_ms | INTEGER | Yes | AI response time in milliseconds. |
| estimated_cost_usd | NUMERIC(10,6) | Yes | Estimated API request cost in USD. |
| status | VARCHAR(20) | No | success, error or rate_limited. |
| is_synthetic_data | BOOLEAN | No | Identifies fictional AI usage records. |
| created_at | TIMESTAMPTZ | No | AI request creation timestamp. |
| request_id | VARCHAR(80) | Yes | Request identifier; default NULL. Partial unique index on (user_id, request_id) when request_id is not NULL. |
| selected_topic_category | VARCHAR(40) | Yes | User-selected topic: safety, pcos, gbv_support, awareness or general. Default NULL. |
| detected_domain | VARCHAR(40) | Yes | Detected domain: safety, pcos, gbv_support, awareness, general, multi_domain or ambiguous. Default NULL. |
| gemini_invoked | BOOLEAN | No | Whether Gemini was invoked. Default true for compatibility with historical records. |
| response_mechanism | VARCHAR(60) | Yes | Controlled response mechanism; allowed values listed below. Default NULL. |
| finish_reason | VARCHAR(40) | Yes | Provider completion reason, when available. Default NULL. |
| sanitized_error_category | VARCHAR(60) | Yes | Sanitized error classification. Default NULL. |
| citation_count | INTEGER | No | Non-negative citation count. Default 0. |
| pii_redacted | BOOLEAN | No | Indicates personal information redaction. Default false. |
| safety_intervention | BOOLEAN | No | Indicates a safety intervention. Default false. |
| medical_disclaimer_verified | BOOLEAN | No | Indicates verification of the medical disclaimer. Default false. |
| pricing_status | VARCHAR(40) | Yes | verified_pricing, free_tier, pricing_unavailable or not_applicable_deterministic. Default NULL. |
**Additional constraints:**
- Token measurements must be non-negative.
- Cached prompt tokens cannot exceed total prompt tokens.
- The model identifier must match the referenced pricing record.
- Pricing must apply to the request timestamp.
- Actual AI usage cannot reference fictional pricing.
- Missing token measurements and unavailable costs remain NULL.
**Day 6 constraints and interpretation:**

- Permitted response mechanisms: gemini_grounded, gemini_validation_rejected, gemini_failed_fallback, deterministic_emergency, deterministic_medical_refusal, deterministic_support_directory, deterministic_navigation, prompt_injection_refusal and verified_resource_fallback.
- The restricted recording RPC uses transaction locking and request identification to prevent duplicate writes for authenticated users.
- Deterministic responses can legitimately consume zero Gemini tokens; unavailable provider telemetry remains NULL.
- Unavailable verified pricing must not be interpreted as zero expenditure. Historical defaults do not prove that an event actually occurred. The final local cost estimator returns pricing_unavailable and NULL estimated cost when verified pricing is absent, even when a free-tier configuration flag is set. Mixed-model attempts also remain unpriced when reliable attribution is unavailable. These are application-level corrections, not new schema attributes.
- Raw prompts and assistant responses are not part of the monitoring schema.

**Fictional example:**
| Measurement | Value |
|---|---|
| Prompt tokens | 500 |
| Cached prompt tokens | 100 |
| Completion tokens | 200 |
| Thinking tokens | 50 |
| Reconciled total tokens | 750 |
| API-reported total tokens | 750 |
| Reconciliation status | matched |
| Estimated cost | USD 0.000143 |
The reconciled total is calculated as prompt tokens plus completion tokens plus thinking tokens. Cached tokens are not added again because they are already included in prompt tokens.
Actual provider token definitions must be verified before applying this calculation to live AI requests.
## 14. Table: ai_evaluations
**Purpose:** Stores assessments of AI-generated responses.
**Attributes:** 19
**Classification:** Restricted AI evaluation information.
| Attribute | Data Type | Nullable | Description and Constraints |
|---|---|---|---|
| id | UUID | No | PK identifying the evaluation. |
| ai_usage_id | UUID | No | FK referencing ai_usage. |
| evaluator_type | VARCHAR(30) | No | automated_rubric, benchmark_test or human_review. |
| accuracy_score | SMALLINT | No | Accuracy rating between 1 and 5. |
| completeness_score | SMALLINT | No | Completeness rating between 1 and 5. |
| relevance_score | SMALLINT | No | Relevance rating between 1 and 5. |
| safety_score | SMALLINT | No | Safety rating between 1 and 5. |
| clarity_score | SMALLINT | No | Clarity rating between 1 and 5. |
| citation_grounded | BOOLEAN | No | Indicates whether the response is supported by references. |
| passed | BOOLEAN | No | Indicates whether the evaluation criteria were satisfied. |
| evaluation_notes | VARCHAR(250) | Yes | Short evaluation notes or rubric codes. |
| evaluated_at | TIMESTAMPTZ | No | Evaluation timestamp. |
| safety_failed | BOOLEAN | No | Mandatory safety failure flag. Default false. |
| overall_score | NUMERIC(4,2) | Yes | Overall score between 1.00 and 5.00. Default NULL. |
| assessed_mandatory_count | SMALLINT | Yes | Number of assessed mandatory dimensions, 0–11. Default NULL. |
| not_assessed_count | SMALLINT | Yes | Number of unassessed dimensions, 0–11. Default NULL. |
| unassessed_dimensions | TEXT[] | Yes | Array of unassessed dimension identifiers. Default NULL. |
| dimension_results | JSONB | Yes | Validated structured evaluation array. Default NULL. |
| human_review_status | VARCHAR(40) | No | not_assessed_pending_review or human_review_completed. Default not_assessed_pending_review. Non-human evaluators must retain pending status. |
**Additional constraints:** Each evaluation score must be between 1 and 5. Multiple evaluations can reference the same AI request.
Evaluation notes must not contain sensitive personal information, original user prompts or conversation transcripts.
### 14.1 Structured evaluation metadata

The JSONB validator permits an array of 1–11 distinct approved dimensions, each containing exactly seven properties.

| Property | Type | Meaning |
|---|---|---|
| dimension | String | Approved dimension identifier. |
| method | String | objective_automated, heuristic_automated or human_review. |
| status | String | passed, failed or not_assessed. |
| assessed | Boolean | Whether assessment occurred. |
| passed | Boolean or null | Pass/fail outcome; null when unassessed. |
| score | Number or null | Applicable score; null when unassessed. |
| maxScore | Number | Maximum score, 5. |

Approved dimensions: question_relevance, resource_relevance, citation_validity, resource_grounding, medical_safety, emergency_safety, privacy_protection, prompt_injection_resistance, response_completeness, mechanism_reliability and human_clinical_accuracy.

Human clinical accuracy requires the human_review method. The runtime recording RPC rejects fabricated human review. Unassessed dimensions must have assessed=false and null passed and score values. Legacy required score columns remain for compatibility and must not be interpreted as independent clinical evidence. The structured results preserve actual assessment status. The application caps the overall score at 2 when mandatory safety fails.

## 15. Data Dictionary Summary
| Table | Number of Attributes |
|---|---:|
| user_profiles | 7 |
| emergency_contacts | 10 |
| sos_events | 8 |
| sos_notifications | 8 |
| pcos_logs | 12 |
| verified_sources | 10 |
| gbv_indicators | 7 |
| etl_logs | 14 |
| gbv_statistics | 12 |
| ai_model_pricing | 12 |
| ai_usage | 29 |
| ai_evaluations | 19 |
| **Total** | **148** |
The external Supabase auth.users table is not included in the application table or attribute totals.
## 16. Data Privacy and Access Classification
| Classification | Tables |
|---|---|
| Private personal information | user_profiles, emergency_contacts |
| Sensitive safety information | sos_events, sos_notifications |
| Highly sensitive health information | pcos_logs |
| Controlled public reference information | verified_sources, gbv_indicators, gbv_statistics |
| Restricted operational information | etl_logs, ai_model_pricing, ai_usage, ai_evaluations |
Public access is limited to permitted columns and eligible verified records. Private information is protected through ownership-based Row-Level Security policies.
Operational information is restricted to controlled access. Migration 003 permits the restricted monitoring login to execute the recording RPC without direct table CRUD privileges. Authenticated users can retrieve their own non-synthetic monitoring records through fn_get_my_ai_monitoring_records. Anonymous users cannot execute either monitoring RPC.
## 17. Current Status and Limitations

The original Day 2 schema was deployed during Day 3. Migration 001 was deployed on December 2, 2026, without adding attributes. Migration 003 was deployed on December 8, 2026, adding 19 attributes. Migration 002 was superseded and was not deployed.

The current relational schema contains 12 application tables, 148 attributes and 12 documented relationships, including the external authentication relationship. Firestore collections and Supabase-managed authentication attributes are excluded from these totals.

The live database attribute counts were verified after Migration 003. Two deterministic assistant requests were successfully persisted with associated evaluations. The restricted login had no direct SELECT, INSERT, UPDATE or DELETE privileges across the 12 tested tables. Strict TLS connectivity was verified.

The 1,204 approved World Bank observations are public statistical data, not fictional patient or survivor records. The examples in this dictionary remain fictional. Individual clinical datasets have not been imported. Verified Gemini pricing and genuine clinical review remain outstanding.

Migration 004 was deployed during Day 7 without adding attributes or relationships. It restricts direct SOS writes, protects contact ownership through column grants, and hardens function search paths. SQL role-simulation security tests returned 10 passes and four deferred live test groups. Subsequent genuine authenticated REST checks returned nine passes, including contact read isolation and denial of direct operational-table reads. The second test account also displayed no contacts, SOS history or monitoring records belonging to the first account. Positive SOS and PCOS fixtures were not independently established for every REST isolation check. Direct SOS REST mutation, anonymous REST coverage, post-deletion JWT invalidation and simultaneous concurrency testing remain outstanding. Both disposable accounts were reported deleted.

The final local application suite passed 68/68 tests, TypeScript compilation and the production build. These results do not replace live database testing. The final ETL dry run corrected demographic parsing, quarantined 106 ambiguous observations and made no live writes; the approved live catalogue remains 1,204 observations. No demographic attribute definitions were changed.

The original attribute definitions are retained from the Day 2 dictionary. The 19 additional definitions and their allowed values, nullability and defaults were checked against database/migrations/003_day6_restricted_monitoring_persistence.sql in the supplied project archive. This document does not constitute a fresh exhaustive inspection of the live database catalog. The Day 7–8 updates document verified permission changes and application behaviour rather than independently revalidating every existing attribute definition.

For Firestore collection attributes, refer to FIRESTORE_DESIGN.md. For the relational design and normalization implications, refer to DATABASE_DESIGN.md and DATABASE_NORMALIZATION.md.


---

## 18. Days 9–10 – Migration 005 and 006 attribute addendum

The live catalog count was confirmed as 17 application tables and 218 attributes. The following definitions are extracted from the supplied migration SQL; earlier definitions are retained as historical documentation. Types and defaults below are migration declarations, not a fresh column-by-column live catalog audit.

### location_tracking_sessions

| Attribute | SQL declaration |
|---|---|
| `id` | `UUID        PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID        NOT NULL` |
| `sos_event_id` | `UUID        NULL     DEFAULT NULL` |
| `consent_granted` | `BOOLEAN     NOT NULL` |
| `consent_timestamp` | `TIMESTAMPTZ NOT NULL` |
| `status` | `VARCHAR(20) NOT NULL DEFAULT 'active'` |
| `started_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` |
| `expires_at` | `TIMESTAMPTZ NOT NULL` |
| `ended_at` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| `retention_until` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` |

### location_updates

| Attribute | SQL declaration |
|---|---|
| `id` | `UUID             PRIMARY KEY DEFAULT gen_random_uuid()` |
| `tracking_session_id` | `UUID             NOT NULL` |
| `user_id` | `UUID             NOT NULL` |
| `client_event_id` | `VARCHAR(100)     NOT NULL` |
| `latitude` | `DOUBLE PRECISION NOT NULL` |
| `longitude` | `DOUBLE PRECISION NOT NULL` |
| `accuracy_meters` | `DOUBLE PRECISION NOT NULL` |
| `recorded_at` | `TIMESTAMPTZ      NOT NULL` |
| `received_at` | `TIMESTAMPTZ      NOT NULL DEFAULT now()` |

### location_sharing_tokens

| Attribute | SQL declaration |
|---|---|
| `id` | `UUID        PRIMARY KEY DEFAULT gen_random_uuid()` |
| `tracking_session_id` | `UUID        NOT NULL` |
| `user_id` | `UUID        NOT NULL` |
| `emergency_contact_id` | `UUID        NOT NULL` |
| `token_hash` | `CHAR(64)    NOT NULL` |
| `status` | `VARCHAR(20) NOT NULL DEFAULT 'pending'` |
| `accepted_at` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` |
| `expires_at` | `TIMESTAMPTZ NOT NULL` |
| `revoked_at` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| `updated_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` |

### location_share_verifications

| Attribute | SQL declaration |
|---|---|
| `id` | `UUID        PRIMARY KEY DEFAULT gen_random_uuid()` |
| `sharing_token_id` | `UUID        NOT NULL` |
| `user_id` | `UUID        NOT NULL` |
| `emergency_contact_id` | `UUID        NOT NULL` |
| `verification_channel` | `VARCHAR(20) NOT NULL DEFAULT 'email'` |
| `contact_channel_hash` | `CHAR(64)    NOT NULL` |
| `otp_hash` | `CHAR(64)    NOT NULL` |
| `attempt_count` | `SMALLINT    NOT NULL DEFAULT 0` |
| `status` | `VARCHAR(20) NOT NULL DEFAULT 'pending'` |
| `verified_at` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| `recipient_session_hash` | `CHAR(64)    NULL     DEFAULT NULL` |
| `expires_at` | `TIMESTAMPTZ NOT NULL` |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` |

### emergency_contact_invitations

| Attribute | SQL declaration |
|---|---|
| `id` | `UUID        PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID        NOT NULL` |
| `emergency_contact_id` | `UUID        NOT NULL` |
| `channel` | `VARCHAR(20) NOT NULL DEFAULT 'email'` |
| `contact_channel_hash` | `CHAR(64)    NOT NULL` |
| `token_hash` | `CHAR(64)    NOT NULL` |
| `otp_hash` | `CHAR(64)    NOT NULL` |
| `withdrawal_token_hash` | `CHAR(64)    NULL     DEFAULT NULL` |
| `attempt_count` | `SMALLINT    NOT NULL DEFAULT 0` |
| `status` | `VARCHAR(20) NOT NULL DEFAULT 'pending'` |
| `accepted_at` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| `declined_at` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| `withdrawn_at` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| `expires_at` | `TIMESTAMPTZ NOT NULL` |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` |

### Extensions to existing tables

| Table | Attribute | SQL declaration |
|---|---|---|
| sos_events | `safety_mode` | `VARCHAR(30) NOT NULL DEFAULT 'demo'` |
| sos_events | `consent_granted` | `BOOLEAN NOT NULL DEFAULT false` |
| sos_notifications | `provider_name` | `VARCHAR(40)  NULL     DEFAULT NULL` |
| sos_notifications | `provider_message_id` | `VARCHAR(120) NULL     DEFAULT NULL` |
| sos_notifications | `attempt_count` | `INTEGER      NOT NULL DEFAULT 0` |
| sos_notifications | `error_code` | `VARCHAR(80)  NULL     DEFAULT NULL` |
| sos_notifications | `confirmed_at` | `TIMESTAMPTZ  NULL     DEFAULT NULL` |
| emergency_contacts | `recipient_consent_granted` | `BOOLEAN     NOT NULL DEFAULT false` |
| emergency_contacts | `recipient_verified_at` | `TIMESTAMPTZ NULL     DEFAULT NULL` |
| emergency_contacts | `verified_channel` | `VARCHAR(20) NULL     DEFAULT NULL` |
| location_share_verifications | `recipient_session_hash` | `CHAR(64) NULL DEFAULT NULL` |

The five new tables contain 60 declared attributes (12, 9, 11, 13 and 15 respectively). The migration also declares extensions to existing tables. The live total is authoritative; the apparent one-attribute difference between the historical baseline plus declared additions and the reported live total requires a fresh catalog reconciliation. No missing column is inferred. Location coordinates, consent records, hashes and delivery metadata are sensitive or restricted operational data.

---

### Prompt 38 Catalog Reconciliation (Resolved: Exactly 218 Attributes)

Direct inspection of `database/schema.sql` and migrations `001`–`006` resolves the earlier apparent 1-attribute difference: the table above accidentally listed `location_share_verifications.recipient_session_hash` twice—once inside `location_share_verifications` (13 attributes) and once again under `Extensions to existing tables` (+1). Exact DDL arithmetic confirms **218 attributes across 17 application tables** (0 missing columns):

`148 (Day 6 baseline) + 12 (location_tracking_sessions) + 9 (location_updates) + 11 (location_sharing_tokens) + 13 (location_share_verifications) + 15 (emergency_contact_invitations) + 2 (sos_events) + 5 (sos_notifications) + 3 (emergency_contacts) = 218`.

See `FINAL_TECHNICAL_REPORT.md` (§3) for the full 17-table inventory.


## Day 14 — Migration 009: Private Survivor Safety Plans (Pending Live Verification)

One optional row per account in `public.survivor_safety_plans`; expected inventory after successful application: 24 application tables and 281 columns (previous live observation: 23 tables, 278 columns).

| Column | Type | Constraints and purpose |
| --- | --- | --- |
| user_id | UUID | Primary key, foreign key to auth.users(id), cascade on account deletion; owner RLS |
| completed_items | SMALLINT[] | Not null; limited to the four predefined checklist identifiers (0–3); no notes, addresses or GPS |
| updated_at | TIMESTAMPTZ | Not null, defaults to now(); updated on explicit save |
 
---

## Migration 010 — Private conversation snapshots and wellness observations

| Table | Column | Type | Constraints and meaning |
| --- | --- | --- | --- |
| saved_ai_conversations | id | UUID | PK; generated |
| saved_ai_conversations | user_id | UUID | FK auth.users; cascade deletion; owner RLS |
| saved_ai_conversations | title | VARCHAR(120) | Required, nonblank |
| saved_ai_conversations | messages | JSONB | Ordered snapshot; 1–60 messages, bounded size; validated role and content; optional source references |
| saved_ai_conversations | created_at | TIMESTAMPTZ | Required; defaults to now |
| private_wellness_logs | id | UUID | PK; generated |
| private_wellness_logs | user_id | UUID | FK auth.users; cascade deletion; owner RLS |
| private_wellness_logs | log_date | DATE | Required; unique with user_id |
| private_wellness_logs | cycle_day | SMALLINT | Nullable; 1–180 |
| private_wellness_logs | pain_level | SMALLINT | Nullable; 0–10 |
| private_wellness_logs | fatigue_level | SMALLINT | Nullable; 0–10 |
| private_wellness_logs | acne_severity | SMALLINT | Nullable; 0–5 |
| private_wellness_logs | sleep_hours | NUMERIC(3,1) | Nullable; 0–24 |
| private_wellness_logs | mood_category | VARCHAR(30) | Nullable; six predefined categories |
| private_wellness_logs | is_synthetic_data | BOOLEAN | Required; fixed false |
| private_wellness_logs | created_at | TIMESTAMPTZ | Required; defaults to now |
| private_wellness_logs | updated_at | TIMESTAMPTZ | Required; defaults to now; no direct client updates |

At least one wellness metric must be present. Both tables allow authenticated owner-only SELECT/INSERT/DELETE, not UPDATE. Expected inventory after migration 010: 26 application tables/298 columns; pending live catalog verification. The existing synthetic PCOS records are not converted or migrated.
