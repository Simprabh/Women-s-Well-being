# SafeStride Database Testing Plan (IT505 — Day 2)

> **Execution Status Notice:** No database is connected yet and no SQL scripts have been executed. Therefore, every test case below records **Actual Result: Not Yet Tested**.

---

## Privacy & Pseudonymization Note (`ai_usage`)

Setting `ai_usage.user_id = NULL` (either on unauthenticated/system events or via `ON DELETE SET NULL` when a user account is deleted) removes the direct foreign-key identifier (**pseudonymization**), **not true anonymity**. Indirect correlation against `created_at` timestamps, `topic_category`, `model_id`, token lengths, and `ai_evaluations.evaluation_notes`—when cross-referenced with application logs or user session timings—could still re-identify an individual request. To mitigate this risk, `ai_usage` intentionally excludes prompt/response text, IP addresses, and free-text evaluation prose, and `ai_usage` / `ai_evaluations` remain completely inaccessible to `anon` and `authenticated` roles.

---

## Test Suite (`DB-T01` to `DB-T17`)

| Test ID | Test Objective | Prerequisites | Input / SQL Scenario | Execution Role | Expected Result | Actual Result |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **DB-T01** | Verify primary-key uniqueness (`PRIMARY KEY`) across **all 12 tables**. | `schema.sql` and `seed_data.sql` applied; existing seeded UUIDs retrieved dynamically. | Attempt duplicate `INSERT` specifying an existing primary-key `id` on each of the 12 tables: `user_profiles`, `emergency_contacts`, `sos_events`, `sos_notifications`, `pcos_logs`, `verified_sources`, `gbv_indicators`, `etl_logs`, `gbv_statistics`, `ai_model_pricing`, `ai_usage`, and `ai_evaluations`. | `service_role` | PostgreSQL rejects every duplicate PK insert with SQLSTATE `23505` (`duplicate key value violates unique constraint`). | Not Yet Tested |
| **DB-T02** | Verify foreign-key integrity prevents orphan child records referencing non-existent parents. | `schema.sql` applied. | Attempt `INSERT INTO public.emergency_contacts` with a random non-existent `user_id` (`gen_random_uuid()`) and `INSERT INTO public.ai_evaluations` with a non-existent `ai_usage_id`. | `service_role` | PostgreSQL rejects both with SQLSTATE `23503` (`violates foreign key constraint`). | Not Yet Tested |
| **DB-T03** | Verify natural-key duplicate prevention across emergency contact slots, daily PCOS logs, and GBV statistics (including `NULL` demographics). | `schema.sql` and `seed_data.sql` applied. | (a) `INSERT` a second `emergency_contacts` row for User 1 with `priority_order = 1`; (b) `INSERT` a second `pcos_logs` row for User 1 on `'2026-11-26'`; (c) `INSERT` a second `gbv_statistics` row matching `(indicator_id, 'Sample Region South (Fictional)', 2024, NULL, NULL, source_id, true)`. | `service_role` | All three rejected with `23505`: (a) `uq_emergency_contacts_user_priority`; (b) `uq_pcos_logs_user_date`; (c) `uq_gbv_statistics_natural_key` (`UNIQUE NULLS NOT DISTINCT`). | Not Yet Tested |
| **DB-T04** | Verify invalid PCOS ranges, empty metric rows, and missing (`NULL`) vs. recorded zero (`0`) semantics. | `schema.sql` applied; User 1 profile exists. | (a) `INSERT` `pain_level = 11`; (b) `INSERT` row with all 6 health metrics set to `NULL`; (c) `INSERT` `pain_level = 0` with `fatigue_level = NULL` and `sleep_hours = 7.0`. | `authenticated` (as User 1) | (a) Rejected (`chk_pcos_logs_pain`); (b) Rejected (`chk_pcos_logs_at_least_one_metric`); (c) Accepted with `0` stored distinctly from `NULL`. | Not Yet Tested |
| **DB-T05** | Verify GBV percentage upper bound (`<= 100`), acceptance of valid non-percentage values `> 100`, and `measurement_unit` immutability when observations exist. | `schema.sql` and `seed_data.sql` applied. | (a) `INSERT` `metric_value = 105.5` for `'SAMPLE_AWARENESS_IDX'` (`percentage`); (b) `INSERT` `metric_value = 142.5` for `'SAMPLE_CENTER_RATE'` (`rate_per_100k`); (c) `UPDATE public.gbv_indicators SET measurement_unit = 'count'` where `indicator_code = 'SAMPLE_AWARENESS_IDX'`. | `service_role` | (a) Rejected by `trg_gbv_statistics_validate`; (b) Accepted (`rate_per_100k` permits `> 100`); (c) Rejected by `trg_gbv_indicators_protect_unit`. | Not Yet Tested |
| **DB-T06** | Verify cross-user SOS notification isolation and immutable ownership (`user_id`). | `schema.sql` and `seed_data.sql` applied with User 1 & User 2 records. | (a) `INSERT INTO public.sos_notifications` linking User 1’s `sos_event_id` (`user_id = User 1`) with User 2’s `contact_id`; (b) `UPDATE public.emergency_contacts SET user_id = <User 2>` on User 1’s contact. | `service_role` | (a) Rejected by composite FK `fk_sos_notifications_contact`; (b) Rejected by `trg_emergency_contacts_immutable_owner`. | Not Yet Tested |
| **DB-T07** | Verify Demonstration Mode enforcement on SOS events, approved area labels, and simulated notifications. | `schema.sql` applied; User 1 exists. | (a) `INSERT` `sos_events` with `is_demo_mode = false`; (b) `INSERT` `sos_events` with arbitrary street address in `coarse_area_label`; (c) `INSERT` `sos_notifications` with `channel = 'sms'` or `delivery_status = 'sent'`. | `authenticated` (as User 1) & `service_role` | (a) Rejected (`chk_sos_events_demo_lock`); (b) Rejected (`chk_sos_events_coarse_area`); (c) Rejected (`chk_sos_notifications_demo_enforcement`). | Not Yet Tested |
| **DB-T08** | Verify ETL count bounds and lifecycle consistency (`running`, `success`, `partial`, `failed`). | `schema.sql` applied. | (a) `INSERT` `status = 'success'` with `records_loaded < records_valid`; (b) `INSERT` `status = 'running'` with non-null `completed_at`; (c) `INSERT` `status = 'failed'` with `records_valid + records_rejected < records_read` and non-null `processing_duration_ms`. | `service_role` | (a) Rejected (`chk_etl_logs_completion_counts`); (b) Rejected (`chk_etl_logs_lifecycle`); (c) Accepted. | Not Yet Tested |
| **DB-T09** | Verify AI pricing overlap exclusion, historical rate immutability once referenced, and request-timestamp window enforcement. | `schema.sql` and `seed_data.sql` applied. | (a) `INSERT` overlapping `tstzrange` for `'fictional-demo-model'`; (b) `UPDATE public.ai_model_pricing SET output_cost_per_1m_usd = 0.99` on referenced row `1414...0001`; (c) `INSERT` `ai_usage` with `created_at = '2026-12-01T00:00:00Z'` linked to expired `1414...0001`. | `service_role` | (a) Rejected (`excl_ai_model_pricing_no_overlap`); (b) Rejected (`trg_ai_model_pricing_protect_history`); (c) Rejected (`trg_ai_usage_sync_integrity`). | Not Yet Tested |
| **DB-T10** | Verify token reconciliation, cost calculation/validation, double-count prevention, and strict `NULL` preservation for missing/partial measurements. | `schema.sql` and `seed_data.sql` applied. | (a) `INSERT` `cached_prompt_tokens = 600` with `prompt_tokens = 500`; (b) `INSERT` `prompt=500, cached=100, completion=200, thinking=50, api_reported=750` with `estimated_cost_usd = NULL` (and again with tampered cost `0.999999`); (c) `INSERT` `prompt=300, cached=0, completion=150, thinking=0, api_reported=460`; (d) `INSERT` completely `NULL` tokens AND partially missing tokens (`prompt=200, completion=100, thinking_tokens=NULL`). | `service_role` | (a) Rejected (`chk_ai_usage_cached_subset`); (b) Auto-calculates `reconciled_total_tokens=750`, status `'matched'`, `estimated_cost_usd=0.000143` (tampered cost rejected); (c) `reconciled=450`, status `'variance_noted'`; (d) Both yield `reconciled_total_tokens = NULL`, status `'unavailable'`, `estimated_cost_usd = NULL`. | Not Yet Tested |
| **DB-T11** | Verify RLS owner isolation (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) across all 5 private user tables for User 1 and User 2. | `schema.sql`, `security_policies.sql`, and `seed_data.sql` applied; JWT contexts for User 1 and User 2 available. | Authenticated as User 1: (a) `SELECT` from `user_profiles`, `emergency_contacts`, `sos_events`, `sos_notifications`, `pcos_logs`; (b) Attempt `INSERT`, `UPDATE`, and `DELETE` targeting User 2’s `user_id` or User 2’s row IDs on each table; repeat symmetrically as User 2. | `authenticated` (User 1 & User 2 JWTs) | Authorized own-row operations succeed; cross-user `SELECT` returns 0 rows; cross-user `INSERT` fails RLS `WITH CHECK` (`42501`); cross-user `UPDATE`/`DELETE` affects 0 rows. | Not Yet Tested |
| **DB-T12** | Verify public reference visibility (verified vs. unverified/synthetic), restricted-column denial, and backend-only table lockdown. | `schema.sql`, `security_policies.sql`, and `seed_data.sql` applied (plus one temporary verified real-world test fixture if testing positive visibility in staging). | (a) Query `verified_sources`, `gbv_indicators`, and `gbv_statistics` for allowed public columns when rows are verified+non-synthetic vs. unverified/synthetic; (b) Attempt `SELECT etl_log_id, is_synthetic_data FROM public.gbv_statistics`; (c) Attempt `SELECT * FROM public.etl_logs`, `ai_model_pricing`, `ai_usage`, `ai_evaluations`. | `anon` & `authenticated` | (a) Only verified non-synthetic rows return; unverified/synthetic rows return 0 rows; (b) Permission denied on `etl_log_id` and `is_synthetic_data`; (c) Permission denied on all 4 backend-only tables. | Not Yet Tested |
| **DB-T13** | Verify full account deletion via Supabase Auth Admin API cascades private tables, pseudonymizes `ai_usage`, and note profile-only delete boundary. | `schema.sql`, `security_policies.sql`, and `seed_data.sql` applied in test environment. | (a) Delete User 1 via Supabase Auth Admin API (`auth.admin.deleteUser(user1_id)`); (b) Separately test `DELETE FROM public.user_profiles` without calling Auth Admin API. | `service_role` (Auth Admin API) | (a) `auth.users` deletion cascades to `user_profiles`, `emergency_contacts`, `sos_events`, `sos_notifications`, and `pcos_logs`, while `ai_usage.user_id` becomes `NULL`; (b) Deleting `public.user_profiles` alone does NOT delete `auth.users` or revoke active sessions. | Not Yet Tested |
| **DB-T14** | Verify synthetic-data isolation across GBV public queries and AI telemetry reports. | `schema.sql`, `security_policies.sql`, and `seed_data.sql` applied. | (a) Query `public.gbv_statistics` and `public.verified_sources` as `anon` and `authenticated`; (b) Run Showcase Query 6 (`ai_usage` summary) as `service_role`. | `anon`, `authenticated`, `service_role` | (a) `anon`/`authenticated` see 0 synthetic statistics or placeholder sources; (b) `service_role` Query 6 cleanly partitions `Synthetic Prototype` (`is_synthetic_data = true`) from `Production API` (`is_synthetic_data = false`). | Not Yet Tested |
| **DB-T15** | Verify system-managed synthetic classification columns cannot be set or altered by authenticated clients. | `schema.sql` and `security_policies.sql` applied; User 1 authenticated. | (a) Attempt `INSERT INTO public.user_profiles (id, full_name, is_synthetic_test_user)` or `UPDATE public.user_profiles SET is_synthetic_test_user = true`; (b) Attempt `INSERT INTO public.pcos_logs (..., is_synthetic_data)` with `false` or `UPDATE public.pcos_logs SET is_synthetic_data = false`. | `authenticated` (as User 1) | Rejected with PostgreSQL permission denied (column-level `INSERT`/`UPDATE` grants omit classification columns), reinforced by RLS `WITH CHECK` and `chk_pcos_logs_prototype_synthetic_only`. | Not Yet Tested |
| **DB-T16** | Verify real AI requests (`is_synthetic_data = false`) cannot reference fictional placeholder pricing records. | `schema.sql` and `seed_data.sql` applied. | Attempt `INSERT INTO public.ai_usage (pricing_id, model_id, ..., is_synthetic_data)` using fictional `14141414-...0002` (`is_synthetic_placeholder = true`) with `is_synthetic_data = false`. | `service_role` | Rejected by `trg_ai_usage_sync_integrity` with explicit exception forbidding real AI usage from citing fictional placeholder pricing. | Not Yet Tested |
| **DB-T17** | Verify revoking source verification immediately hides dependent `gbv_statistics` and `gbv_indicators` from public roles. | `schema.sql`, `security_policies.sql`, and a verified non-synthetic staging fixture applied. | `UPDATE public.verified_sources SET verification_status = 'needs_review'` on a previously `'verified'` non-synthetic source; then `SELECT` from `gbv_statistics` and `gbv_indicators` as `anon` and `authenticated`. | `service_role` (update), then `anon` & `authenticated` (select) | Dependent `gbv_statistics` rows and orphaned public `gbv_indicators` immediately return 0 rows via `fn_is_verified_public_source` and `fn_is_public_gbv_indicator`. | Not Yet Tested |
---

# Day 3 – Practical Database Testing Results

## 1. Database Installation Verification

The database schema and security policies were successfully installed through the Supabase SQL Editor using `install_database.sql`.

| Verification | Expected Result | Actual Result | Status |
|---|---|---|---|
| Database table installation | 12 tables | 12 tables | Passed |
| Row-Level Security | Enabled on all 12 tables | Enabled on all 12 tables | Passed |
| Security policy installation | 26 policies | 26 policies | Passed |
| Fictional dataset installation | 30 records | 30 records | Passed |

## 2. Initial Security Testing

The following tests were conducted using authenticated and anonymous PostgreSQL roles.

| Test ID | Test Description | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| D3-SEC-01 | Authenticated user retrieves own profile | Access permitted | Own profile retrieved | Passed |
| D3-SEC-02 | Authenticated user retrieves another user's profile | Access restricted | Zero records returned | Passed |
| D3-SEC-03 | Authenticated user updates another user's profile | Update prevented | Zero records affected | Passed |
| D3-SEC-04 | Authenticated user deletes another user's profile | Deletion prevented | Zero records affected | Passed |
| D3-SEC-05 | User modifies system-managed synthetic test attribute | Modification prevented | Permission denied | Passed |
| D3-SEC-06 | Authenticated user accesses internal AI usage records | Access restricted | Permission denied | Passed |
| D3-SEC-07 | Anonymous user accesses private user profiles | Access restricted | Permission denied | Passed |

## 3. Authentication and Application Testing

| Test ID | Test Description | Actual Result | Status |
|---|---|---|---|
| D3-AUTH-01 | Email registration | Temporary account successfully registered | Passed |
| D3-AUTH-02 | Email confirmation | Confirmation email received and account confirmed | Passed |
| D3-AUTH-03 | Email and password login | Successful authentication | Passed |
| D3-AUTH-04 | Automatic profile creation | Corresponding PostgreSQL profile created | Passed |
| D3-AUTH-05 | Profile retrieval | Correct user information displayed | Passed |
| D3-AUTH-06 | Profile updating | Updated values verified in PostgreSQL | Passed |
| D3-AUTH-07 | Data persistence | Updated values retained after reopening the application | Passed |
| D3-AUTH-08 | Sign-out | Public interface displayed | Passed |
| D3-AUTH-09 | Account switching | Correct fictional user profile displayed | Passed |
| D3-AUTH-10 | Quick Exit | Neutral screen displayed and public homepage restored after refresh | Passed within preview |
| D3-AUTH-11 | Password recovery email | Recovery email received | Passed |
| D3-AUTH-12 | Login following password reset | Not explicitly verified | Pending |
| D3-AUTH-13 | Duplicate registration | Not tested | Pending |
| D3-AUTH-14 | Unconfirmed-email resend | Not tested | Pending |
| D3-AUTH-15 | Administrative account deletion | Associated PostgreSQL profile automatically removed | Passed |

## 4. CRUD Operations

| Operation | Test Activity | Actual Result | Status |
|---|---|---|---|
| Create | Register and authenticate a temporary user | New profile created | Passed |
| Read | Retrieve an existing fictional user profile | Correct profile retrieved | Passed |
| Update | Modify profile name, preferred language and discreet mode | Updated values saved | Passed |
| Delete | Delete temporary account through Supabase administration | Associated profile removed | Passed |

The DELETE operation was performed through Supabase administration rather than through the SafeStride application interface.

## 5. SQL Showcase Testing

| Query | SQL Concept | Actual Result | Status |
|---|---|---|---|
| Query 1 | SELECT, WHERE and ORDER BY | Two emergency contacts retrieved in priority order | Passed |
| Query 2 | DISTINCT | Not executed | Deferred |
| Query 3 | INNER JOIN | Three simulated SOS notification records retrieved | Passed |
| Query 4 | LEFT JOIN | Not executed | Deferred |
| Query 5 | Aggregation, GROUP BY and HAVING | Nadia identified as the expected user | Partially verified |
| Query 6 | AI telemetry aggregation | Not executed | Deferred |
| Query 7 | Correlated subquery | Not executed | Deferred |
| Query 8 | Common Table Expression | Not executed | Deferred |
| Query 9 | Transactional CRUD | Temporary contact created and retrieved; original count of three contacts preserved | Partially verified |

Query 1 and Query 9 were adapted to reflect the updated name of the fictional Nadia Mensah account.

The individual numerical results of Query 5 were not explicitly recorded.

For Query 9, the intermediate UPDATE and DELETE operations were not separately inspected. However, the temporary record was successfully retrieved, and the final record count confirmed that no additional contact remained in the database.

## 6. Progress Against Original Database Testing Framework

| Original Test ID | Day 3 Verification | Status |
|---|---|---|
| DB-T11 | Initial user profile ownership and access restrictions verified | Partially tested |
| DB-T12 | Anonymous profile access and authenticated access to restricted AI usage records prevented | Partially tested |
| DB-T13 | Automatic profile deletion following administrative authentication account deletion verified | Partially tested |
| DB-T15 | Unauthorized modification of the system-managed synthetic test attribute prevented | Partially tested |

The remaining original database test cases have not been comprehensively tested.

## 7. Outstanding Testing Activities

The following activities remain scheduled for Day 7:

- Primary key and foreign key integrity testing.
- Duplicate record prevention.
- PCOS measurement validation.
- GBV statistical measurement validation.
- Cross-user emergency contact and SOS restrictions.
- Demonstration-mode restrictions.
- ETL record-count and status validation.
- Historical AI pricing protection.
- Token reconciliation and cost validation.
- Comprehensive Row-Level Security testing.
- Public access restrictions for verified and fictional information.
- Complete account deletion and AI usage pseudonymization testing.
- Repeatable seed data execution.
- Fictional AI pricing isolation.
- Source verification downgrade testing.
- Remaining five SQL showcase queries.
- Outstanding authentication scenarios.

## 8. Overall Testing Assessment

Day 3 successfully established the initial functionality of the SafeStride PostgreSQL database and Supabase authentication system.

Practical testing demonstrated database connectivity, user authentication, profile management, data persistence and initial access restrictions.

However, these results do not represent a comprehensive database security audit or production readiness assessment.

The database and application are approved for continued development, with outstanding testing activities scheduled for subsequent development days.
# Day 4 – Emergency Contact and SOS Database Testing

**Testing Date:** December 2, 2026  
**Database:** PostgreSQL via Supabase  
**Testing Environment:** SafeStride Development Prototype  
**Testing Mode:** Demonstration Mode

## 1. Testing Objectives

The objective of Day 4 testing was to verify emergency contact management, SOS functionality, database integrity, user isolation and atomic transaction processing.

All emergency contact and SOS testing was conducted using fictional information.

## 2. Database Migration Verification

Before conducting functional testing, I manually executed the approved Day 4 SQL migration in Supabase.

| Verification | Result |
|---|---|
| SQL migration execution | Passed |
| fn_trigger_demo_sos installation | Passed |
| fn_enforce_sos_status_transition installation | Passed |
| Unique partial index installation | Passed |
| SOS lifecycle trigger installation | Passed |

## 3. Practical Test Results

| Test ID | Test Description | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| D4-T01 | Retrieve existing emergency contacts | Display Nadia's existing contacts | Two contacts displayed | Passed |
| D4-T02 | Create emergency contact | Insert a new contact | Sarah added as the third contact | Passed |
| D4-T03 | Update emergency contact | Save modified contact information | Name and relationship updated | Passed |
| D4-T04 | Deactivate emergency contact | Exclude contact from active contacts | Active contact count reduced to two | Passed |
| D4-T05 | Verify data persistence | Retain changes after refreshing | Updated information retained | Passed |
| D4-T06 | Trigger demonstration SOS | Create event and notifications for active contacts | One event and two notifications created | Passed |
| D4-T07 | Verify SOS records using SQL | Retrieve matching event and notification records | Two associated notification records confirmed | Passed |
| D4-T08 | Resolve active SOS | Update status to resolved | Event successfully resolved | Passed |
| D4-T09 | Reactivate emergency contact | Include contact in active contact list | Three active contacts available | Passed |
| D4-T10 | Trigger and cancel second SOS | Create event with three notifications and cancel it | Event created and successfully cancelled | Passed |
| D4-T11 | Retrieve SOS history | Display previous SOS events | Three events and seven notifications displayed | Passed |
| D4-T12 | Delete temporary emergency contact | Remove contact and associated notification | Contact and one notification removed | Passed |
| D4-T13 | Verify database record counts | Confirm expected final records | Three contacts, four events and seven notifications | Passed |
| D4-T14 | Application-level user isolation | Claire cannot view Nadia's records | Claire's own contact and SOS event displayed | Passed |
| D4-T15 | Database-level RLS read isolation | Nadia retrieves only her own records | Two contacts, three events and six notifications | Passed |
| D4-T16 | Prevent duplicate active SOS | Reject another active event for Claire | PostgreSQL error 23505 | Passed |
| D4-T17 | Prevent invalid SOS status transition | Reject reactivation of a resolved event | PostgreSQL error 23514 | Passed |
| D4-T18 | Protect original SOS timestamp | Reject modification of triggered_at | PostgreSQL error 23514 | Passed |
| D4-T19 | Protect completed SOS timestamp | Reject modification of resolved_at | PostgreSQL error 23514 | Passed |
| D4-T20 | Prevent anonymous RPC execution | Deny unauthorized function execution | PostgreSQL error 42501 | Passed |
| D4-T21 | Verify atomic transaction rollback | Prevent incomplete SOS records after failure | Record counts unchanged and permissions restored | Passed |

## 4. Emergency Contact CRUD Verification

| CRUD Operation | SQL Operation | Result |
|---|---|---|
| Create | INSERT | Passed |
| Read | SELECT | Passed |
| Update | UPDATE | Passed |
| Delete | DELETE | Passed |

The temporary fictional emergency contact was deleted after testing.

The original fictional emergency contacts were preserved.

## 5. Cascading Deletion Verification

I tested the ON DELETE CASCADE relationship between emergency_contacts and sos_notifications.

| Nadia's Records | Before Deletion | After Deletion |
|---|---:|---:|
| Emergency contacts | 3 | 2 |
| SOS events | 3 | 3 |
| SOS notifications | 7 | 6 |

The associated notification was automatically deleted when the temporary emergency contact was removed.

The related SOS event remained available.

This test demonstrated referential integrity and cascading deletion. However, it also demonstrated that deleting an emergency contact removes their associated historical notification records.

## 6. Row-Level Security Verification

I tested application-level user isolation using the fictional Nadia and Claire accounts.

I also simulated Nadia's authenticated database role in Supabase SQL Editor to verify database-level read restrictions.

| Database Table | Total Records | Nadia's Accessible Records |
|---|---:|---:|
| emergency_contacts | 3 | 2 |
| sos_events | 4 | 3 |
| sos_notifications | 7 | 6 |

The results confirmed that Nadia could retrieve only her own records through the tested database queries.

Comprehensive cross-user INSERT, UPDATE and DELETE testing for the Day 4 tables remains outstanding.

## 7. Database Error Verification

| PostgreSQL Error Code | Description | Observed During |
|---|---|---|
| 23505 | Unique violation | Duplicate active SOS prevention |
| 23514 | Check violation | Invalid SOS status transition |
| 23514 | Check violation | Modification of original SOS timestamp |
| 23514 | Check violation | Modification of completed SOS timestamp |
| 42501 | Insufficient privilege | Anonymous RPC execution |
| 42501 | Insufficient privilege | Simulated notification insertion failure |

The initial duplicate SOS test returned an authentication error because the test account identifier was not correctly established before switching database roles.

I corrected the testing procedure and repeated the test. PostgreSQL subsequently returned the expected duplicate active SOS error.

## 8. Atomic Transaction Rollback Testing

### Test Objective

To verify that an SOS event and its associated simulated notifications are created within a single atomic transaction.

### Testing Procedure

1. Started a PostgreSQL transaction.
2. Temporarily revoked INSERT permission on sos_notifications from the authenticated role.
3. Established Nadia's authenticated database identity.
4. Executed the fn_trigger_demo_sos function.
5. Observed the notification insertion failure.
6. Rolled back the transaction.
7. Verified the database record counts.
8. Verified that the original INSERT permission was restored.

### Expected Result

The failed notification insertion should prevent the incomplete SOS event from being retained in PostgreSQL.

### Actual Result

PostgreSQL returned error 42501 when the function attempted to insert simulated notification records.

Following the rollback, I verified the following results:

| Verification | Expected Result | Actual Result | Status |
|---|---|---|---|
| Total SOS events | 4 | 4 | Passed |
| Total SOS notifications | 7 | 7 | Passed |
| Incomplete SOS event retained | No | No | Passed |
| Original INSERT permission restored | True | True | Passed |

This test demonstrated the Atomicity property of ACID.

## 9. Final Database Record Counts

| Database Table | Day 3 Records | Day 4 Records | Change |
|---|---:|---:|---:|
| emergency_contacts | 3 | 3 | 0 |
| sos_events | 2 | 4 | +2 |
| sos_notifications | 3 | 7 | +4 |
| Total | 8 | 14 | +6 |

The final counts were verified after completing the Day 4 manual tests.

The expected total across all 12 application tables is 36 records, assuming that the remaining tables are unchanged.

## 10. AI-Reported Technical Testing

Google AI Studio reported the following technical testing results:

| Technical Test | Reported Result |
|---|---|
| TypeScript compilation | Passed |
| Production build | Passed |
| Application availability | HTTP 200 |
| Health endpoint availability | HTTP 200 |
| Unauthenticated API requests | HTTP 401 |
| Invalid authentication tokens | HTTP 401 |

These results were reported by the AI agent and were not independently reproduced through local build commands during Day 4.

## 11. Outstanding Testing

The following tests remain outstanding:

| Test | Status |
|---|---|
| Simultaneous SOS requests from multiple sessions | Pending |
| Direct duplicate insertion against the unique partial index | Pending |
| Comprehensive cross-user write restrictions | Pending |
| Direct PostgREST access hardening | Pending |
| Emergency contact maximum capacity enforcement | Pending |
| Duplicate contact priority validation | Pending |
| Comprehensive invalid contact input testing | Pending |
| SOS creation with zero active emergency contacts | Pending |
| Live HTTP 503 response when the RPC is unavailable | Pending |
| Database crash-recovery testing | Not conducted |
| Comprehensive security testing | Pending |

The outstanding security and database integrity tests will be reviewed during Day 7.

## 12. Day 4 Testing Summary

| Testing Indicator | Result |
|---|---:|
| Database migration verification checks | 5 |
| Numbered manual test cases | 21 |
| Manual test cases passed | 21 |
| Manual test cases failed after corrections | 0 |
| Pass rate for executed manual test cases | 100% |

The pass rate applies only to the 21 executed manual test cases and does not represent complete application or database testing coverage.

Day 4 testing successfully demonstrated emergency contact CRUD operations, persistent database storage, relational integrity, cascading deletion, Row-Level Security read isolation, SOS lifecycle integrity and atomic transaction rollback.

The original planned database testing cases remain subject to their individual verification requirements. Successful Day 4 testing does not automatically establish that every previously planned database test has passed.

The implementation is approved for continued development within the academic demonstration environment rather than production deployment.

# Day 5 – External ETL and Firestore Testing

**Testing dates:** December 6–7, 2026

The original Day 2 test plan and Day 3–4 results above are historical records. The following sections update execution status without retrospectively marking unexecuted tests as passed.

## 1. ETL verification

| Test | Actual result | Status |
|---|---|---|
| World Bank extraction | 45,143 observations | Passed |
| World Bank structural validation | 40,206 structurally valid; 52 quality rejections; 4,885 policy exclusions | Passed within scope |
| UNODC extraction | 34,974 observations held for review | Passed within scope |
| Supplementary PCOS extraction | 15 records retained locally | Passed |
| General dry-run loading protection | 80,132 records extracted across three datasets; zero database inserts | Passed |
| Independent Python tests after Prompt 18 | 11/11 passed | Passed |
| Subsequent Python tests | 12/12 reported by AI Studio | AI-reported |
| Controlled lifetime IPV import | 162 records loaded | Passed, user-confirmed |
| Controlled previous-12-month IPV import | 163 records loaded | Passed, user-confirmed |

The 325 imported observations represent selected approved records, not the entire source dataset. Structural validity is not equivalent to factual accuracy or publication permission.

## 2. Firestore verification

| Test | Actual result | Status |
|---|---|---|
| Firebase connection | Live backend connectivity verified | Passed |
| Composite index deployment | 20 indexes deployed | Passed |
| Resource validation | Five structurally valid candidates; zero initially approved for automated loading | AI-reported |
| Unpublished fictional resource exclusion | Fictional resource not displayed | Passed |
| Manual helpline publication | One verified, published, non-synthetic German helpline | Passed |
| Live resource retrieval | Helpline displayed in GBV Support | Passed |
| Automated Firestore tests | 10/10 reported | AI-reported |
| Live automated loader | Not executed on Day 5 | Pending at Day 5 close |

# Day 6 – Analytics, Gemini and Persistent Monitoring Testing

**Testing dates:** December 7–8, 2026

## 1. Controlled external data imports

| Batch | Loaded | Rejected within selected batch |
|---|---:|---:|
| Lifetime IPV (Day 5) | 162 | 0 |
| Recent IPV (Day 5) | 163 | 0 |
| Lifetime non-partner sexual violence | 139 | 0 |
| Recent non-partner sexual violence | 125 | 0 |
| Help seeking (two indicators) | 166 | 0 |
| Injury and emotional violence (two indicators) | 215 | 0 |
| Physical and sexual violence (two indicators) | 234 | 0 |
| **Total** | **1,204** | **0** |

Day 6 added 879 observations. The application dashboard confirmed 1,204 observations across ten indicators. The selected imports were reported successful by the user. Transactional SQL guards enforce expected insertion counts; deliberate failure tests for every batch were not conducted. Different denominators and reference periods must not be combined indiscriminately.

## 2. PCOS local analysis and application analytics

| Verification | Result |
|---|---|
| Individual CSV dimensions | 541 rows, 45 original columns; 42 retained in memory |
| Duplicate rows | 0 |
| Group counts | 364 non-PCOS; 177 PCOS |
| Missing cells after identifier removal | 2 |
| BMI numeric completeness | 242 before recalculation; 541 after |
| Supplementary Excel dry run | 15 read, 15 valid, 15 policy-excluded, 0 loaded |
| Prompt 20 initial practical checks | 9 passed, 4 failed, 1 unconfirmed out of 14 |
| Prompt 20 corrective checks | All five remaining checks reported passed |
| Final practical analytics coverage | 14/14 across iterations |

The individual dataset was analyzed locally only. Provenance, reuse permission and privacy review remain unresolved. No clinical diagnosis or causal conclusion is supported by these descriptive results. The application symptom tracker remains synthetic-only.

## 3. Controlled Firestore publication

| Verification | Result |
|---|---|
| Loading-plan dry run | 5 read, 4 valid for loading, 1 excluded, 0 loaded |
| Authorized live batch | 4 distinct documents created atomically |
| Existing document protection | Precheck and create-only batch; no overwrite |
| Target verification | Project and temporary writer identity checked |
| Writer cleanup | Temporary key revoked and local copy deleted, user-confirmed; account disabled |
| Total published catalogue | 5 resources including Day 5 helpline |
| Live UI checks | WHO awareness and NHS PCOS resources confirmed; other two new resource pages not individually confirmed |
| PostgreSQL ETL audit | 4 read, 4 valid, 4 loaded, 0 rejected; success |

The live write used a controlled one-off Node.js script, not the existing Python loader. The audit was entered retrospectively. Its duration of 854,354 ms represents estimated preparation and troubleshooting time, not measured batch execution latency. An initial audit insert failed with 23514 because duration was missing; the corrected insert succeeded. The temporary writer IAM role included broader permissions than create-only; the script restricted the actual operation.

## 4. Gemini assistant and monitoring tests

Prompt 21 initially produced three passes and three partial passes across six practical scenarios. Corrective development improved topic relevance, country filtering and deterministic safety responses. PCOS explanation, diagnosis refusal and German support routing were subsequently confirmed. Emergency, injection and navigation scenarios were not all repeated after the correction; the six scenarios are therefore evidence across iterations, not a complete final live regression suite.

Prompt 22 introduced monitoring and evaluation. A live three-request sample contained two deterministic responses and one Gemini response (66.7% model-call avoidance for that sample). Reported usage was 626 input, 20 output and 680 thinking tokens, totaling 1,326. Pricing was unavailable. The sample does not establish monetary savings or a general avoidance rate. One response required review; later regression tests addressed truncation and safety checks.

## 5. Migration 003 and restricted PostgreSQL access

Migration 002 was superseded and not executed live. Migration 003 was applied to the Day 4 database baseline.

| Verification | Actual result | Status |
|---|---|---|
| Table count | 12 before and after | Passed |
| Attribute count | 129 before; 148 after | Passed |
| ai_usage attributes | 17 to 29 | Passed |
| ai_evaluations attributes | 12 to 19 | Passed |
| Restricted writer role | NOLOGIN; no elevated role flags | Passed |
| Restricted login role | LOGIN, INHERIT; no elevated role flags | Passed |
| Writer membership | pg_has_role USAGE true | Passed |
| Direct table privileges | 48 SELECT/INSERT/UPDATE/DELETE checks across 12 tables all false for login | Passed |
| Monitoring write RPC | Login allowed; authenticated and anon denied | Passed |
| Owner retrieval RPC | Authenticated allowed; login and anon denied | Passed |

The permission checks cover the tested roles and operations, not every possible database privilege. Direct table denial is distinct from controlled owner-specific RPC access. The Day 2 privacy note remains historical: authenticated users now have a restricted owner-only retrieval function, while direct monitoring-table access remains denied. Pseudonymization is not anonymity.

## 6. Connection troubleshooting and live persistence

| Stage | Observed result |
|---|---|
| Initial connection | TLS certificate verification failure; degraded monitoring |
| CA diagnostic | Flattened PEM failed parsing; reconstructed certificate passed strict TLS |
| Authentication diagnostic | Leading password whitespace caused 28P01; corrected credential resolved authentication |
| Prompt 23 Part C | PEM normalization, certificate validation and strict TLS implemented |
| Final runtime diagnostic | TLS, authentication and restricted runtime role checks passed |
| Live monitoring dashboard | PostgreSQL Persistent (Least-Privilege RPC) displayed |
| ai_usage SQL verification | Two distinct request IDs; deterministic navigation; Gemini not invoked |
| ai_evaluations SQL verification | Two rows; overall 5.00; safety_failed false; 5 assessed mandatory and 6 unassessed dimensions |
| Human clinical review | not_assessed_pending_review |

The two live records establish persistence for deterministic navigation requests. They do not establish persistent live Gemini usage, clinical accuracy or cross-user isolation. An initial evaluation query referenced created_at incorrectly; the corrected query succeeded. No credentials are reproduced here. Credential rotation and cleanup of exposed copies should be confirmed before further use.

## 7. Automated regression and build verification

| Suite | Final local passed |
|---|---:|
| Firestore | 10 |
| Analytics | 11 |
| Assistant | 11 |
| Monitoring | 7 |
| Prompt 23 regression | 10 |
| **Total** | **49** |

Final local execution: 49 passed, 0 failed, 0 cancelled, 0 skipped, 0 todo; duration 4,185.1808 ms. Earlier local execution passed 47/49 because two tests depended on OpenSSL and a Unix-specific path. Part D replaced those dependencies with embedded public test certificate fixtures. No private keys were needed. The final tests use mocks and fixtures and are not a comprehensive live database security audit.

TypeScript compilation passed in the preceding local verification; AI Studio reported successful compilation after the test-only Part D correction. Final local Vite 8.4.1 production build: 1,734 modules, 903 ms, no warnings. Entry JavaScript was 43.77 kB (11.98 kB gzip), compared with the earlier 698.63 kB entry (182.13 kB gzip). This is an approximately 93.73% entry-chunk reduction, not a reduction of the entire application bundle.

## 8. Updated original database test coverage

| Original ID | Evidence through Day 6 | Status |
|---|---|---|
| DB-T01 | No exhaustive duplicate primary-key tests | Pending |
| DB-T02 | Cascade and relational operations observed; planned orphan inserts not verified | Pending planned negative tests |
| DB-T03 | Unique active SOS verified; planned contact, PCOS and GBV duplicate cases not comprehensively executed | Pending planned cases |
| DB-T04 | PCOS application validation and mocked tests; original SQL scenarios outstanding | Partial |
| DB-T05 | Approved percentage imports and analytics; original invalid value and unit-change SQL tests outstanding | Partial |
| DB-T06 | SOS read isolation verified; planned composite FK and immutable-owner attacks outstanding | Partial |
| DB-T07 | Demonstration workflow verified; direct invalid SQL cases outstanding | Partial |
| DB-T08 | Successful imports and missing-duration rejection observed; original lifecycle scenarios outstanding | Partial |
| DB-T09 | Historical pricing SQL scenarios not executed | Pending |
| DB-T10 | Automated token and cost tests; original SQL scenarios outstanding | Partial |
| DB-T11 | Profile and SOS read isolation; comprehensive cross-user writes and PCOS checks outstanding | Partial |
| DB-T12 | Restricted monitoring access and verified public data retrieval; full role/column matrix outstanding | Partial |
| DB-T13 | Temporary account/profile deletion verified; full cascade and telemetry pseudonymization outstanding | Partial |
| DB-T14 | Synthetic resource exclusion and monitoring separation tested within scope; original SQL Query 6 outstanding | Partial |
| DB-T15 | Profile synthetic flag denial verified; direct PCOS flag tests outstanding | Partial |
| DB-T16 | Automated pricing safeguards; original SQL negative test outstanding | Partial |
| DB-T17 | Source downgrade SQL test not executed | Pending |

## 9. Day 7 outstanding work

- Complete remaining original SQL test cases and Showcase Queries 2, 4, 6, 7 and 8; finish partial Queries 5 and 9.
- Harden direct SOS PostgREST write access and test simultaneous requests, zero contacts, invalid inputs and cross-user writes.
- Verify live cross-user monitoring retrieval isolation, duplicate-request behavior and persistence of a Gemini-backed request.
- Review unselected World Bank demographic mappings, including male FGM classification and missing 65+ age mapping.
- Confirm credential rotation and secret cleanup; do not expose credentials in screenshots or logs.
- Verify remaining authentication scenarios and full account-deletion behavior.
- Retain UNODC and clinical data publication restrictions until permissions are established.
- Obtain genuine clinical review before claiming medical accuracy; verify model pricing before claiming monetary savings.

## 10. Day 6 conclusion

Day 6 demonstrated controlled external data integration, local descriptive PCOS analysis, application analytics, Gemini integration, restricted PostgreSQL monitoring persistence and successful local regression testing. The 49/49 result applies only to the executed automated suite. The original 17 SQL test cases remain individually tracked and the application remains an academic demonstration, not a production emergency or medical service.

# Days 7–8 – Final Database and Application Verification

**Testing dates:** December 8–9, 2026

The following results supersede earlier pending statuses only within the scope actually tested. The historical test plan remains unchanged. SQL role simulations, genuine authenticated REST requests, mocked automated tests and manual interface checks are separate forms of evidence.

## 1. Database integrity testing (Prompt 25)

Script: `database/tests/day7_integrity_tests.sql`.

The initial execution encountered SQLSTATE 42883 because seven arguments to the monitoring RPC required explicit SMALLINT casts. Following correction, the suite executed with transactional fictional fixtures and rollback.

| Result | Count |
|---|---:|
| Passed | 42 |
| Failed | 0 |
| Deferred | 4 |
| Total | 46 |

| Original objective | Final integrity evidence |
|---|---|
| DB-T01 | Duplicate primary keys rejected across all 12 tables (23505). |
| DB-T02 | Three foreign-key violations rejected, including orphan contacts, orphan evaluations and pricing/model mismatch (23503). |
| DB-T03 | Duplicate contact priority, daily PCOS log, GBV natural key with NULL demographics and AI request ID rejected. |
| DB-T04 | Invalid pain range and empty metric row rejected; zero distinguished from NULL; synthetic restriction checked. |
| DB-T05 | Percentage 105.5 rejected; rate 142.5 accepted; invalid NULL and referenced unit changes rejected. |
| DB-T06 | Cross-user notification linkage and owner changes rejected; active-event and lifecycle restrictions checked. |
| DB-T07 | Demo mode, area and simulated channel constraints checked. A permission audit identified excessive direct SOS grants before migration 004. |
| DB-T08 | Invalid counts and timestamps rejected; valid running-to-partial operation accepted. |
| DB-T09 | Overlapping pricing periods rejected (23P01); referenced pricing and request-time windows protected. |
| DB-T10 | Negative tokens and invalid cached subsets rejected; 750-token reconciliation and fictional cost of USD 0.000285 verified; variance and missing-value handling checked. |
| DB-T14 | Synthetic and real records separated in tested queries. |
| DB-T16 | Real usage referencing fictional pricing rejected. |
| DB-T17 | Verification timestamp and source downgrade restrictions checked. |

The DB-T07 diagnostic pass was evidence that the audit ran successfully, not that the original grants were secure. The original Day 2 fictional cost expectation differs from the later fixture; the later result applies to its own rates and token components. Deferred security objectives were addressed separately below.

## 2. Migration 004 and security testing (Prompt 26)

Migration 004 was applied successfully. It introduced no additional tables or attributes. The database retains 12 application tables and 148 attributes.

Direct authenticated SOS writes were revoked and restrictive policies added. Authenticated users retain owner-scoped reads and controlled execution of `fn_trigger_demo_sos` and `fn_transition_demo_sos_status`. Contact write permissions are column-scoped; ownership cannot be updated. The functions enforce identity, permitted transitions and demonstration-only operations. The monitoring writer remains restricted to its recording RPC.

Script: `database/tests/day7_security_tests.sql` (security suite associated with migration 004).

| Test | Observed SQL simulation result |
|---|---|
| DB-T11-01 | Owner reads succeeded across five private tables. |
| DB-T11-02 | Cross-user reads returned zero; tested contact/PCOS inserts denied; tested profile/contact updates and PCOS/contact deletes affected zero rows. |
| DB-T11-03 | Owner monitoring retrieval isolated both users; synthetic records excluded; missing identity rejected. |
| DB-T12-01 | Verified source, indicator and observation visible; synthetic fixtures excluded. |
| DB-T12-02 | Restricted columns, internal tables and unauthorized recording RPC denied. |
| DB-T13-01 | Deleting auth user removed private fixtures; AI usage owner set NULL; evaluation retained. |
| DB-T13-02 | Profile-only deletion removed dependent SOS records and pseudonymized usage; auth parent retained. |
| DB-T15-01 | Unauthorized synthetic flags and contact ownership modification denied. |
| DB-T15-02 | Direct SOS writes denied; owner RPC creation and resolution succeeded; foreign transition returned zero; terminal transition and anonymous RPC rejected. |
| DB-T15-03 | Monitoring writer had no direct CRUD grants across 12 tables; recording RPC allowed; read/SOS RPCs denied. |

**Result:** 10 passed, 0 failed, 4 deferred. The four deferred groups concerned genuine JWT isolation, direct REST restrictions, actual Auth administration/session behavior and direct SOS REST mutation/API execution. These are not four failed tests.

Five focused mocked security tests were reported passed by AI Studio. Eight subsequent manual interface checks were confirmed: login, fictional contact creation, editing, SOS triggering, simulated notifications, resolution, second SOS cancellation and persistence after refresh.

The earlier Day 4 rollback test predates the SECURITY DEFINER hardening and must not be interpreted as a repeat test of the final function under identical permissions.

## 3. SQL competency verification (Prompt 27)

| Suite | Passed | Failed | Deferred |
|---|---:|---:|---:|
| Read-only SQL competency | 11 | 0 | 0 |
| Transactional SQL competency | 14 | 0 | 0 |
| Total | 25 | 0 | 0 |

The read-only suite verified source filtering, DISTINCT, four-table statistical joins, AI usage/evaluation joins, GROUP BY, HAVING, correlated subqueries, ETL lineage, NULL handling, window functions and catalog inspection. It confirmed 1,204 approved observations, ten indicator groups, seven statistical import pipelines, 12 tables, ten inspected indexes and four SECURITY DEFINER RPCs. Five live usage records were joined to evaluations; all five were unpriced at that checkpoint.

The transactional suite verified ordered contacts, DISTINCT, SOS joins, LEFT JOIN, PCOS aggregation, zero versus NULL, correlated queries, separate measurement units, window calculations, CRUD, RPC-only SOS writes, subtransaction rollback, index availability and synthetic monitoring exclusion. Temporary fixtures were used with rollback. Index-plan checks establish availability, not measured performance gains. Statistical averages are descriptive and unweighted, not population prevalence estimates.

## 4. Final ETL verification (Prompt 28)

The World Bank adapter was corrected to distinguish the demographic subject from the phrase female genital mutilation, recognize 65+ age ranges, preserve explicit demographic metadata and quarantine ambiguous classifications. Non-finite numerical values are rejected.

| Metric | Day 5 baseline | Final dry run |
|---|---:|---:|
| Extracted | 45,143 | 45,143 |
| Structurally valid | 40,206 | 40,100 |
| Data quality rejections | 52 | 52 |
| Policy exclusions | 4,885 | 4,885 |
| Awaiting review | 40,206 | 40,206 |
| Prepared | 0 | 0 |
| Loaded | 0 | 0 |

The reduction of 106 structurally valid observations reflects ambiguous demographic metadata held for review, not deleted live records. All five reconciliation checks passed. No metadata conflicts or unclassified geographies were reported. The dry run was not eligible for a successful database-import audit.

Male FGM classifications were confirmed for 44 and 41 observations in two indicators. Four 65+ violence indicators each contained 17 correctly classified observations. The live approved ten-indicator catalogue retained 1,204 observations with Female, 15–49 and percentage mappings. The dry-run frequency comparison totaled 1,272 observations, 68 more than live: four indicators differed by 17 each. Regional aggregate exclusion is a plausible explanation but row-level reconciliation was not completed. No additional import or deletion was performed.

The local Python suite initially passed 15/16 because a test assumed mutable resource files remained unapproved after Day 6 publication. The test was corrected to isolate approval fixtures. Final local execution passed **16/16**, in approximately 0.823 seconds. The AI Studio copy may still contain the earlier test.

## 5. AI evaluation and token verification (Prompts 29–30)

The synthetic benchmark exercises the assistant router with mocked providers and resources. It does not write live telemetry or invoke Gemini.

| Benchmark result | Value |
|---|---:|
| Scenarios meeting expected outcomes | 22/22 |
| Categories | 19 |
| Evaluation dimensions | 11 |
| Assessed dimension instances | 160 |
| Passed assessed instances | 153 |
| Unassessed instances | 82 |
| Mandatory safety checks passed | 34/34 |
| Human clinical assessments | 0 |
| Response completeness | 21/22 |
| Mechanism reliability | 16/22 |

The deliberate failure scenarios test fallback behavior; 100% scenario success is not 100% provider reliability. Human clinical accuracy remains unassessed. The benchmark includes seven objective dimensions, three heuristic dimensions and one human-review dimension. Citation validation is a structural/record-matching proxy, not independent factual verification.

The token benchmark compared a hypothetical broad all-LLM baseline with the optimized routing configuration using the same 22 synthetic scenarios.

| Metric | Baseline | Optimized |
|---|---:|---:|
| Model calls | 22 | 13 |
| Prompt characters | 192,873 | 39,809 |
| Approximate input tokens (characters / 4, rounded up) | 48,226 | 9,957 |
| Configured output cap | 900 | 700 |

Nine model calls were avoided (40.9%). Prompt characters decreased by approximately 79.4%; matched model-call scenarios alone showed approximately 65.2% character reduction. These are counterfactual benchmark estimates, not measured production token or financial savings. The output cap is a configuration limit, not actual output consumption. No verified pricing row was available, so monetary costs and savings remain unavailable.

A live Gemini-backed PCOS request was separately verified in PostgreSQL: 606 input tokens, 207 output tokens and 813 API-reported total tokens; cached/thinking/reconciled values unavailable; finish STOP; pricing unavailable. Missing metadata is not zero. The stored evaluation had eight passed and three unassessed dimensions; the overall score of 5.00 does not establish clinical accuracy.

## 6. Genuine authenticated security verification

Two disposable Supabase Auth accounts were used with genuine access tokens and the publishable key, not the service-role key. Nine REST checks returned PASS:

| Check | Result |
|---|---|
| A reads own contacts | Passed; positive fixture present |
| B cannot read A contacts | Passed; zero rows |
| A cannot read B profile | Passed; zero rows |
| B cannot read A SOS events | Passed; zero rows |
| B cannot read A PCOS logs | Passed; zero rows |
| Direct ai_usage read | Denied |
| Direct ai_evaluations read | Denied |
| Direct ai_model_pricing read | Denied |
| Direct etl_logs read | Denied |

The four internal-table denials returned HTTP 401 or 403. A's fictional contact and monitoring request were confirmed; positive A SOS and PCOS fixtures and independent B profile existence were not confirmed. Empty results for those cases are therefore weaker evidence of isolation. In the UI, B saw no A contacts, zero SOS history and zero monitoring records. The reverse UI direction was not repeated. Both disposable accounts were subsequently deleted, as confirmed by the developer. Post-deletion JWT invalidation and full live cascade verification were not repeated. SQL simulation evidence remains separate.

## 7. Final correction and regression (Prompt 31)

A live informational question, "How do I access the SOS feature?", incorrectly invoked Gemini and timed out. Navigation phrase recognition was expanded and informational SOS requests were distinguished from urgent requests. Genuine emergency detection retains priority. The deterministic response directs users to the demonstration SOS page and explicitly states that no real emergency service or contact notification is dispatched.

Focused regression tests cover access, location and activation wording and genuine emergencies without provider calls. The final live navigation correction was not independently retested in the preview; unusual wording may still fall through.

Local corrections also preserved unknown pricing as NULL rather than assuming a free tier, replaced raw in-flight duplicate keys with process-local HMAC digests, and aligned the Gemini diagnostic option with its TypeScript interface. The pricing assertion was updated to reflect unknown pricing. The final local build includes these corrections; the AI Studio preview may not contain all local changes.

| Final local verification | Result |
|---|---|
| Automated TypeScript/JavaScript tests | 68 passed, 0 failed, 0 cancelled, 0 skipped, 0 todo |
| Test duration | 7,338.7154 ms |
| TypeScript compilation | No errors |
| Vite 8.4.1 production build | Successful, 1,734 modules, 1.14 seconds |
| Entry JavaScript | 43.77 kB; gzip 11.99 kB |
| AI monitoring dashboard chunk | 46.18 kB; gzip 9.57 kB |
| Separate Python ETL suite | 16/16 passed |

Earlier suites are regression subsets and must not be added to the final 68 as unique tests. The final local results were observed in terminal output; AI Studio reported 42/42 focused tests after the navigation correction. The developer confirmed completion of the final GitHub push to the Timothy branch; the final commit hash was not recorded here.

## 8. Final original test coverage

| Original ID | Final status within executed scope |
|---|---|
| DB-T01 | Passed across all 12 tables |
| DB-T02 | Passed tested foreign-key violations |
| DB-T03 | Passed tested duplicate constraints |
| DB-T04 | Passed tested range, empty and NULL/zero cases |
| DB-T05 | Passed tested unit and value constraints |
| DB-T06 | Passed tested composite ownership and lifecycle cases |
| DB-T07 | Passed tested demo constraints; excessive grants subsequently hardened |
| DB-T08 | Passed tested count and lifecycle cases; exhaustive transition enforcement not established |
| DB-T09 | Passed tested pricing integrity cases |
| DB-T10 | Passed tested reconciliation and cost cases; actual pricing unavailable |
| DB-T11 | Passed scoped SQL and REST checks; full symmetric CRUD matrix incomplete |
| DB-T12 | Passed scoped SQL and authenticated REST checks; anonymous REST and restricted-column REST not repeated |
| DB-T13 | Passed SQL cascade/pseudonymization tests; disposable accounts deleted; post-deletion JWT behavior unverified |
| DB-T14 | Passed tested synthetic isolation |
| DB-T15 | Passed scoped SQL permission checks; direct SOS mutation using genuine JWT not tested |
| DB-T16 | Passed fictional pricing isolation |
| DB-T17 | Passed tested source downgrade behavior |

## 9. Outstanding limitations and final assessment

- Simultaneous live SOS requests, crash recovery, full invalid-input coverage, zero-contact SOS and live missing-RPC HTTP 503 behavior were not comprehensively verified.
- Full symmetric live ownership testing, anonymous REST restrictions, restricted public columns over REST and direct SOS REST mutation remain incomplete.
- Password-reset login, duplicate registration, confirmation resend and post-deletion token behavior remain unverified.
- The generic Firestore loader was not used for live publication; four resources were published with a separate controlled script. Two new resource pages were not individually rechecked live.
- The 68-observation ETL comparison difference remains unresolved at row level. UNODC and individual clinical data remain excluded from cloud publication.
- Human clinical review, verified model pricing, real emergency dispatch and production security certification are outside the demonstrated scope.
- Credential rotation and cleanup of any previously exposed copies are not independently confirmed. Local corrections may differ from the AI Studio preview.

SafeStride demonstrates relational database design, constraints, transactions, SQL competency, controlled ETL, NoSQL integration, restricted monitoring and evaluated AI routing. The results support an academic prototype demonstration, not a claim of exhaustive security, medical accuracy, production readiness or real emergency response capability.


---

# Day 10 – Functional safety verification addendum

Migration 006 was applied and the live schema count confirmed as 17 application tables and 218 attributes. The supplied database/tests/day10_functional_safety_tests.sql suite returned 28 PASS results (FS-T01–FS-T28). The transaction-based suite rolls back its controlled fixtures. Coverage includes consent, demo isolation, OTP lockout, expiry, replay, ownership/RLS, verified channels, notification reservation, invitations and consent withdrawal. These results do not prove exhaustive live concurrency or security coverage.

| Test scope | Observed result |
|---|---|
| TypeScript application suite | 85/85 passed |
| Migration 006 SQL scenarios FS-T01–FS-T28 | 28/28 passed |
| Python/PySpark streaming suite | 5/5 passed on Linux; two warnings |
| Combined executed cases across these suites | 118/118 passed |
| TypeScript compilation and production build | Passed; build transformed 1,743 modules in 1.60 seconds |

These are checkpoint results before the last map and invitation changes, not a fresh full-suite run on the final commit. Type checking and manual verification were performed after the final corrections; no claim of exhaustive coverage is made.

Manual verification confirmed login, demonstration SOS activation/resolution/cancellation, contact creation/editing/deactivation/deletion, one-time contact consent and email verification, automatic SOS email and location-link delivery, direct recipient access without OTP, map rendering after correction, and denial of access after SOS resolution. A fresh invitation opened normally after the email spacing correction. The final acceptance of that fresh invitation was not separately confirmed. Delivery was tested using the developer's own email, not arbitrary external recipients.

---

## Prompt 38 – Consolidated Evidence Reconciliation

The latest workspace TypeScript verification passes **88/88** mocked unit/integration tests (including Prompt 37 request reliability), while externally reported commit **`708d724`** verified live `gemini-3.5-flash-lite` inference, restricted PostgreSQL AI monitoring persistence, and `ovp.dresel.systems` Overpass facility lookup (HTTP 200, 30 Heidelberg items). A full post-`708d724` cross-environment regression suite, simultaneous SOS concurrency stress test, and PostgreSQL crash-recovery test remain pending. See `FINAL_TECHNICAL_REPORT.md` (§15) for the unified verification matrix.

---

## Migration 010 verification

Apply `database/migrations/010_saved_conversations_and_private_wellness.sql`, then run `database/tests/day14_prompt42_private_data_verification.sql` in Supabase SQL Editor. The latter rolls back changes and checks RLS, privileges, owner reads/deletes, cross-account isolation and expected inventory (26 tables/298 columns). Behavioral checks require two existing accounts; no actual clinical data is inserted. Not yet executed live. Targeted Node suite: 7/7 passed, full application checks pending.

### Day 14 – Final Live Verification

- Migration 010 applied successfully.
- Live PostgreSQL inventory: 26 tables and 298 columns.
- Targeted automated tests: 7/7 passed.
- Full AI conversation saving verified.
- Private wellness record persistence verified.
- Educational progress persistence verified.
- Database verification script executed and inventory confirmed.
