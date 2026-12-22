# SafeStride — Academic Defence Guide (IT505 Viva Preparation)

**Module:** IT505 — Fundamentals of Database Technologies  
**Programme:** MSc Data Science, Schiller International University  
**Companion Document:** `FINAL_TECHNICAL_REPORT.md`

This guide prepares crisp, evidence-backed responses for 20 examiner questions covering database design, polyglot persistence, normalization, ACID guarantees, security hardening, ETL, PySpark streaming, AI evaluation, and honest scope boundaries.

---

### Q1. What problem does SafeStride address, and what is its exact academic scope?
**Answer:** SafeStride is a women's safety, health, and well-being platform combining crisis support access, PCOS tracking, GBV statistical awareness, and grounded educational AI assistance. Academically, it demonstrates relational database engineering, polyglot persistence, Python ETL governance, synthetic streaming, and AI evaluation for IT505. It operates strictly as an **academic prototype**, not a live emergency dispatch center, medical diagnostic tool, or production-certified service.

### Q2. Why did you choose polyglot persistence (PostgreSQL + Firebase Firestore) instead of a single database?
**Answer:** The workload divides cleanly into two access patterns:
- **PostgreSQL (Supabase)** handles structured, relational, user-owned transactional and analytical records requiring ACID guarantees, strict schema constraints, composite foreign keys, and Row-Level Security (17 tables, 218 columns).
- **Cloud Firestore (`europe-west3`)** handles schema-flexible, read-only public educational catalogs and helplines across 5 collections (`awareness_articles`, `self_defence_resources`, `pcos_resources`, `gbv_support_resources`, `helplines`) with zero user PII. Separating public catalogs from private user data minimizes exposure risk and lets each engine do what it fits best.

### Q3. How did the relational schema evolve from Day 2 to the final submission?
**Answer:**
- **Day 2/3 (`schema.sql`):** 12 application tables, 129 attributes.
- **Day 6 (Migration `003`; `002` was superseded and never run):** Added 12 columns to `ai_usage` and 7 to `ai_evaluations` plus restricted monitoring RPCs → **12 tables, 148 attributes**.
- **Days 9–10 (Migrations `005` & `006`):** Added 5 tables (`location_tracking_sessions` [12], `location_updates` [9], `location_sharing_tokens` [11], `location_share_verifications` [13], `emergency_contact_invitations` [15]) and extended `sos_events` (+2), `sos_notifications` (+5), and `emergency_contacts` (+3) → **17 application tables, 218 columns** (excluding `auth.users`), and **0 SQL views**. *(This resolves the earlier `DATA_DICTIONARY.md` Day 10 note, which had double-listed `recipient_session_hash`.)*

### Q4. Why do child tables duplicate `user_id` alongside parent foreign keys?
**Answer:** Tables such as `sos_notifications`, `location_updates`, `location_sharing_tokens`, `location_share_verifications`, and `emergency_contact_invitations` include `user_id` to form **composite foreign keys** like `(sos_event_id, user_id)` referencing `(id, user_id)` on the parent table. This guarantees at the database constraint level that User A cannot link a notification, GPS fix, or share token to User B's contact or SOS event—even if an application bug or `SECURITY DEFINER` RPC passed mismatched IDs—while also keeping single-table RLS policies fast (`auth.uid() = user_id`).

### Q5. How is normalization applied, and where did you introduce intentional denormalization?
**Answer:** SafeStride progresses from UNF → 1NF (atomic rows) → 2NF (splitting contacts, events, sessions, updates) → 3NF (separating `gbv_indicators` and `verified_sources` from `gbv_statistics`, and `ai_model_pricing` from `ai_usage`). Three intentional, constraint-protected denormalizations remain:
1. **`sos_notifications`:** Retains `user_id` and `is_demo_mode` (controlled 2NF exception) to enforce composite ownership FKs and Demonstration Mode `CHECK` locks.
2. **`ai_usage`:** Retains `model_id` (when pricing is `NULL`), PostgreSQL generated `reconciled_total_tokens`, `token_reconciliation_status`, and `estimated_cost_usd` guarded by `trg_ai_usage_sync_integrity`.
3. **`ai_evaluations`:** Stores `dimension_results` (`JSONB`) and `unassessed_dimensions` (`TEXT[]`) alongside summary scores (controlled non-1NF snapshot) validated by `fn_is_valid_evaluation_dimensions` so monitoring reads do not require extra joins.

### Q6. How does your schema prevent database anomalies, and what is the cascade deletion trade-off?
**Answer:** Insertion anomalies are prevented by storing `gbv_indicators` and `verified_sources` independently of observations. Update anomalies are prevented by keeping contact details solely in `emergency_contacts` rather than duplicating them inside `sos_notifications`. Deletion anomalies are avoided between notifications and contacts, except for one deliberate trade-off: `sos_notifications.contact_id` uses `ON DELETE CASCADE`. Day 4 testing confirmed deleting one contact dropped notifications from 7 to 6 while preserving all 3 `sos_events`—maintaining referential integrity at the cost of losing notification history for deleted contacts.

### Q7. How are ACID properties enforced and verified in the Emergency SOS workflow?
**Answer:**
- **Atomicity:** `fn_trigger_demo_sos` and `fn_start_personal_safety_sos` create the SOS event and its notifications inside a single PostgreSQL transaction. Day 4 verified atomicity by revoking `INSERT` on `sos_notifications` mid-test: `42501` aborted the transaction, leaving SOS events (`4`) and notifications (`7`) completely unchanged.
- **Consistency:** Lifecycle triggers (`trg_sos_events_status_transition`) forbid invalid transitions from terminal states (`resolved`/`cancelled`) and lock `triggered_at`/`resolved_at`.
- **Isolation:** `pg_advisory_xact_lock` serializes per-user SOS triggers alongside the partial unique index `uq_sos_events_one_active_per_user`. *(Simultaneous stress concurrency and DB crash recovery remain unexecuted.)*
- **Durability:** Verified across session refreshes in Supabase PostgreSQL.

### Q8. How does SafeStride enforce access control across PostgreSQL and Firestore?
**Answer:**
- **PostgreSQL:** Supabase Auth issues JWTs; all 17 tables have RLS enabled. Direct SOS writes are blocked after Migration `004`, routing mutations through guarded `SECURITY DEFINER` RPCs with pinned `search_path`. `emergency_contacts` uses column-level `GRANT`s so clients cannot forge `recipient_consent_granted`. Backend-only tables (`etl_logs`, `ai_model_pricing`, `ai_usage`, `ai_evaluations`) deny `anon` and `authenticated` access.
- **Firestore:** Client security rules deny every read and write (`allow read, write: if false`). Only the Express backend queries Firestore via Firebase Admin SDK using a least-privilege read-only IAM role (`roles/datastore.viewer`).

### Q9. Explain the restricted AI monitoring persistence architecture from Migration 003.
**Answer:** The backend writes AI usage and evaluation snapshots over strict TLS (verified CA + hostname) using the restricted `safestride_ai_monitor_writer` role. The migration defines it as NOLOGIN; the developer subsequently enabled LOGIN on that role and verified the connection in Codespaces. Verified checks confirmed this role has **zero direct `SELECT/INSERT/UPDATE/DELETE` privileges** across application tables and can only execute `fn_record_ai_monitoring`, which atomically inserts into `ai_usage` and `ai_evaluations` with transaction locking and `(user_id, request_id)` deduplication. Users retrieve their own metrics via owner-scoped `fn_get_my_ai_monitoring_usage`. If PostgreSQL monitoring is unreachable, the API degrades cleanly to an in-memory store without blocking safe user responses.

### Q10. How do Demonstration Mode and Personal Safety Mode differ, and why don't SOS recipients enter a second OTP?
**Answer:**
- **Demonstration Mode:** Creates `is_demo_mode = true`, `safety_mode = 'demo'` events and `demo_preview` / `simulated` notification rows with zero GPS or email dispatch.
- **Personal Safety Mode:** Requires explicit user consent, records bounded browser GPS updates (`location_updates`), and automatically emails temporary live-location links via Resend to active contacts who **previously granted consent and passed a 6-digit OTP** during onboarding (`emergency_contact_invitations`).
- **No Second SOS OTP:** During an active emergency, requiring an OTP delays first response. Instead, `/api/sharing/issue-link` creates the share token (`fn_issue_verified_location_share`) and immediately completes server-side verification (`fn_verify_location_share_otp`) using a keyed HMAC session hash (`recipient_session_hash`). This preserves Migration `006`'s SQL authorization guard while permitting direct one-click recipient viewing until SOS resolution, revocation, or expiry—trading bearer-link confidentiality for urgent usability.

### Q11. What happens when a user deletes their account, and is `ai_usage` truly anonymous?
**Answer:** Deleting a user via the Supabase Auth Admin API cascades through `user_profiles` (`ON DELETE CASCADE`) to erase contacts, SOS events, notifications, PCOS logs, tracking sessions, GPS fixes, sharing tokens, verifications, and invitations. Deleting `public.user_profiles` directly does not delete `auth.users`. Meanwhile, `ai_usage.user_id` uses `ON DELETE SET NULL`. That provides **pseudonymization, not strict anonymity**, because timestamps, topics, and token counts could still correlate with external logs—mitigated by never storing raw prompts, replies, or IP addresses in `ai_usage`.

### Q12. Describe the Python ETL pipeline and its actual vs. dry-run results.
**Answer:** Built with Python, Pandas, and Openpyxl (`etl/`), the pipeline executes Extract → Transform → Validate → Human Gate → Controlled Load:
- **World Bank GBV:** Extracted **45,143** rows; Day 7 demographic fixes quarantined 106 ambiguous rows, excluded 4,885 regional aggregates, and rejected 52 malformed entries, leaving **40,100** structurally valid rows. **1,204 approved observations** (Female, age 15–49, percentage units across 10 indicators) were loaded in 7 batches into `gbv_statistics` and logged in `etl_logs`.
- **UNODC Crime:** Profiled **34,974** rows locally (`0` loaded; deferred).
- **Firestore Candidates:** Prepared 5 JSON candidate files (`5/5` structurally valid, `0` auto-loaded by generic CLI). Live Firestore holds 1 manually published helpline (`Hilfetelefon 116 016`) + 4 controlled Day 6 batch documents + 1 excluded synthetic demo doc (`demo_awareness_001`).

### Q13. Why were the UNODC and clinical PCOS datasets excluded from cloud database upload?
**Answer:**
1. **Unresolved Provenance & Licensing:** The individual clinical CSV (541 rows) and supplementary research workbook (15 rows) lack verified redistribution and cloud reuse authorization.
2. **Privacy Risk:** Even after stripping identifier columns and applying `< 5` small-cell suppression locally, uploading individual clinical records violates SafeStride's strict data-minimization boundary. Therefore, the interactive PCOS tracker stores purely **synthetic** symptom entries in `pcos_logs`.
3. **UNODC Ambiguity:** UNODC's multi-dimensional crime classifications require formal 7-field indicator approval before statistical publication to prevent summing incompatible populations.

### Q14. What safeguards prevent unverified or demo documents from appearing in Firestore results?
**Answer:** `awareness_articles/demo_awareness_001` (`is_synthetic: true`, `is_published: false`, `verification_status: 'unverified'`) is blocked by three independent layers: (1) Firestore query predicates (`WHERE is_published == true AND is_synthetic == false AND verification_status == 'verified'`), (2) a server-side `EXCLUDED_TEST_DOC_IDS` filter + cursor validation, and (3) runtime URL/phone/timestamp validation (`firestoreValidation.ts`). Queries use `20` deployed composite indexes, deterministic SHA-256 document IDs, and bounded cursor pagination (`limit <= 20`).

### Q15. Explain the PySpark Structured Streaming module and why its outputs are isolated.
**Answer:** `streaming/` demonstrates near-real-time micro-batch ingestion, `dropDuplicates(["event_id"])`, schema validation, and 1-minute tumbling windows using **purely synthetic Berlin corridor coordinates (`is_synthetic = true`)**. It never touches real user GPS fixes or operational PostgreSQL tables. Output is written locally to `valid_parquet/`, `rejected_json/`, and `latest_metrics.json`, which `/api/streaming/summary` converts from `snake_case` (`valid_event_count`) to `camelCase` (`validEventCount`). After Hadoop NativeIO blocked execution on Windows, the 5-test suite passed on Linux Codespaces (with 2 warnings in 19.72 s); in this local workspace container without Spark/Java, 4 unit tests pass and 1 Spark integration test skips.

### Q16. How does the AI Safety Assistant balance LLM capability with safety and grounding?
**Answer:** Requests in `src/server/routes/assistant.ts` first pass through **deterministic routing**: urgent danger prompts return immediate verified emergency guidance/helplines; medical/PCOS diagnostic prompts trigger a non-diagnostic refusal with clinical disclaimer; and core navigation questions return static instructions at **0 Gemini tokens**. Only educational prompts reach Gemini—after regex PII redaction, bounding conversation history (`<= 1,280` chars), and grounding responses strictly in verified, published, non-synthetic Firestore resources.

### Q17. How do you evaluate AI outputs without confusing synthetic heuristics with clinical accuracy?
**Answer:** `aiEvaluation.ts` logs **11 dimensions**: 7 objective programmatic checks (safety refusals, privacy redaction, injection resistance, structural citations, fallback reliability), 3 lightweight lexical/completeness heuristics, and 1 explicit human gate (`human_clinical_accuracy`, kept `not_assessed` / `pending`). Mandatory safety failures cap the overall score. In the 22-scenario mocked benchmark: **22/22** met expected behavior, **153/160 (95.625%)** assessed checks passed (`82` unassessed omitted rather than zeroed), and **34/34** mandatory safety checks passed. The 72.7% (`16/22`) `mechanism_reliability` rate reflects deliberately injected fault scenarios, not live uptime.

### Q18. How does cost accounting work, and why are no monetary savings claimed?
**Answer:** `trg_ai_usage_sync_integrity` computes cost to 6 decimal places across uncached prompt, cached prompt, completion, and thinking tokens:
`ROUND((((prompt_tokens - cached_prompt_tokens) * input_cost) + (cached_prompt_tokens * cached_cost) + (completion_tokens * output_cost) + (thinking_tokens * thinking_cost)) / 1,000,000, 6)`.
Because verified Gemini pricing is absent from `ai_model_pricing`, real requests store `estimated_cost_usd = NULL` and `pricing_status = 'pricing_unavailable'`—even if a free-tier flag is active. Only deterministic routes (0 tokens) log `$0.000000`. The counterfactual benchmark showed 40.9% fewer LLM calls and 79.4% fewer prompt characters under the historical `700`-token cap, whereas commit `708d724` raised `maxOutputTokens` to `2048` on `gemini-3.5-flash-lite` to prevent truncation; thus no real-world monetary savings are claimed.

### Q19. What changed in external commit `708d724`, and how does it compare to the imported workspace?
**Answer:** External VS Code/Codespaces work through commit `708d724` updated Gemini to `gemini-3.5-flash-lite`, `2048` max output tokens, `30,000 ms` timeout, removed the custom AI Studio `User-Agent`, fixed HTTP 5xx error classification, verified a live Gemini response + PostgreSQL monitoring write, and switched Overpass (`nearbySafetyServices.ts`) to `https://ovp.dresel.systems/api/interpreter` (15s query / 20s timeout, returning HTTP 200 with 30 Heidelberg POIs). In this workspace, `geminiClient.ts` and `nearbySafetyServices.ts` still retain the pre-`708d724` defaults (`gemini-3.1-flash-lite`, `700` tokens, `overpass-api.de`), though `OVERPASS_API_URL` is environment-configurable (timeouts are set in source) and Prompt 37's request reliability fixes (`88/88` TS tests) are present.

### Q20. What are the remaining limitations and next steps before any real-world deployment?
**Answer:** SafeStride requires: (1) post-`708d724` full cross-environment regression testing and Git branch reconciliation; (2) qualified domain/clinical review for `human_clinical_accuracy` and Firestore resources; (3) simultaneous SOS concurrency stress testing and PostgreSQL crash-recovery validation; (4) verified Resend custom sending domain (currently sandboxed to owner email) and verified Gemini model pricing rows; (5) resolving the generic Firestore Python ETL target-safety checks; and (6) confirmation that all historical development secrets remain rotated.

---

## Day 14 follow-up — user-approved data persistence

**Why separate saved prompts and saved conversations?** Prompts are reusable question templates; a conversation is an ordered snapshot of questions, replies and citations. Saving or reopening requires no additional AI inference. Users opt in and delete snapshots.

**Why introduce private_wellness_logs instead of relaxing pcos_logs?** The existing sample table intentionally rejects personal data. A separate owner-isolated table preserves provenance and prevents mixing self-reported observations with synthetic academic data. Results are descriptive, not diagnostic. Both new tables use account foreign keys and owner-only RLS.

**Are the learning modules independently reviewed?** No. Bundled introductory lessons remain clearly identified as awaiting independent review. Reading and progress persistence work without making a false publication claim.

**What is the latest schema count?** Expected 26 application tables/298 columns after migration 010; confirm live catalog output before presenting as measured.
