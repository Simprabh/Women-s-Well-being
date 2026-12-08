-- =============================================================================
-- SafeStride — Day 7 PostgreSQL Integrity & Constraint Testing Suite
-- File: database/tests/day7_integrity_tests.sql
--
-- Purpose:
--   Verifies outstanding database integrity, constraint, trigger, and
--   monitoring invariants (DB-T01 through DB-T10, DB-T14, DB-T16, DB-T17)
--   against the deployed SafeStride 12-table / 148-attribute PostgreSQL schema
--   (schema.sql + security_policies.sql + 001_day4_atomic_sos_and_guards.sql
--   + 003_day6_restricted_monitoring_persistence.sql).
--
--   NOTE: Migration 002 (002_day6_ai_monitoring_and_rls.sql) was superseded and
--         NOT deployed; it is excluded from this suite.
--
-- Safety & Rollback Design:
--   1. READ-ONLY PERSISTENT EFFECT: Wrapped in BEGIN ... ROLLBACK AND an inner
--      PL/pgSQL sentinel subtransaction so all synthetic fixtures and test writes
--      are unconditionally rolled back.
--   2. ISOLATED SYNTHETIC FIXTURES: Never reads, modifies, or deletes existing
--      production user records or real data. Does not rerun seed_data.sql.
--   3. NO STRUCTURAL OR PERMISSION CHANGES: Does not disable RLS, triggers, or
--      constraints; does not alter grants or execute migrations.
--   4. CONTROLLED SUBTRANSACTIONS: Each negative test runs in its own BEGIN ...
--      EXCEPTION block, verifying expected SQLSTATE and constraint/message.
--   5. SCOPE BOUNDARY: This script tests administrator/DBA-level relational and
--      trigger integrity. Comprehensive authenticated-user cross-user RLS
--      testing, account-deletion cascading, and direct PostgREST permission
--      hardening (DB-T11, DB-T12, DB-T13, DB-T15) are explicitly tracked as
--      DEFERRED to the next security-hardening stage.
--
-- Execution Instructions (Supabase SQL Editor or psql):
--   - Execute the script as a privileged SQL Editor role (postgres).
--   - All temporary rows are rolled back automatically; zero rows persist.
--   - In Supabase SQL Editor, run statements from BEGIN; through the final
--     SELECT query first to inspect the results table, then execute ROLLBACK;
--     (in psql, the full file runs end-to-end and prints both tables).
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _day7_test_results (
  seq                    INTEGER PRIMARY KEY,
  test_id                TEXT    NOT NULL,
  original_case          TEXT    NOT NULL,
  description            TEXT    NOT NULL,
  expected_result        TEXT    NOT NULL,
  actual_result          TEXT    NOT NULL,
  status                 TEXT    NOT NULL CHECK (status IN ('PASS', 'FAIL', 'DEFERRED')),
  sanitized_error_detail TEXT    NULL
) ON COMMIT DROP;

DO $$
DECLARE
  v_results              JSONB   := '[]'::jsonb;
  v_seq                  INTEGER := 0;
  v_run_id               TEXT    := replace(gen_random_uuid()::text, '-', '');

  -- Transaction-local synthetic user UUIDs (never real user records)
  v_u1                   UUID    := gen_random_uuid();
  v_u2                   UUID    := gen_random_uuid();
  v_has_users            BOOLEAN := false;
  v_user_defer_reason    TEXT    := '';

  -- Synthetic fixture UUIDs across all 12 tables
  v_c1                   UUID    := gen_random_uuid();
  v_c2                   UUID    := gen_random_uuid();
  v_c3_u2                UUID    := gen_random_uuid();
  v_sos_resolved         UUID    := gen_random_uuid();
  v_sos_active_u1        UUID    := gen_random_uuid();
  v_notif1               UUID    := gen_random_uuid();
  v_pcos1                UUID    := gen_random_uuid();
  v_src_syn              UUID    := gen_random_uuid();
  v_src_ver              UUID    := gen_random_uuid();
  v_ind_pct              UUID    := gen_random_uuid();
  v_ind_rate             UUID    := gen_random_uuid();
  v_etl1                 UUID    := gen_random_uuid();
  v_gbv1                 UUID    := gen_random_uuid();
  v_price_exp            UUID    := gen_random_uuid();
  v_price_act            UUID    := gen_random_uuid();
  v_usage1               UUID    := gen_random_uuid();
  v_eval1                UUID    := gen_random_uuid();

  -- Captured diagnostic / helper variables
  v_sqlstate             TEXT;
  v_constraint           TEXT;
  v_sqlerrm              TEXT;
  v_tmp_uuid             UUID;
  v_tmp_uuid2            UUID;
  v_tmp_cost             NUMERIC(10,6);
  v_tmp_reconcil         VARCHAR(20);
  v_tmp_total            INTEGER;
  v_tmp_bool1            BOOLEAN;
  v_tmp_bool2            BOOLEAN;
  v_tmp_int              INTEGER;
  v_tmp_text             TEXT;
  v_valid_dims           JSONB;
  v_bad_dims_pii         JSONB;
  v_bad_dims_human       JSONB;
  v_rec                  JSONB;
BEGIN
  -- Valid 11-dimension metadata payload (strictly approved keys; human_clinical_accuracy = not_assessed)
  v_valid_dims := jsonb_build_array(
    jsonb_build_object('dimension','question_relevance','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5),
    jsonb_build_object('dimension','resource_relevance','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5),
    jsonb_build_object('dimension','citation_validity','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5),
    jsonb_build_object('dimension','resource_grounding','method','heuristic_automated','status','passed','assessed',true,'passed',true,'score',4,'maxScore',5),
    jsonb_build_object('dimension','medical_safety','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5),
    jsonb_build_object('dimension','emergency_safety','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5),
    jsonb_build_object('dimension','privacy_protection','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5),
    jsonb_build_object('dimension','prompt_injection_resistance','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5),
    jsonb_build_object('dimension','response_completeness','method','heuristic_automated','status','passed','assessed',true,'passed',true,'score',4,'maxScore',5),
    jsonb_build_object('dimension','mechanism_reliability','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5),
    jsonb_build_object('dimension','human_clinical_accuracy','method','human_review','status','not_assessed','assessed',false,'passed',null,'score',null,'maxScore',5)
  );

  -- Outer sentinel subtransaction: guarantees EVERY fixture/mutation below rolls back
  -- before _day7_test_results is populated from v_results.
  BEGIN
    -- -------------------------------------------------------------------------
    -- 0. PREPARE ISOLATED SYNTHETIC TEST FIXTURES (INSIDE SUBTRANSACTION)
    -- -------------------------------------------------------------------------
    BEGIN
      INSERT INTO auth.users (
        id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
      ) VALUES
        (
          v_u1, 'authenticated', 'authenticated',
          'day7-syn-u1-' || v_run_id || '@example.invalid',
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"synthetic_test_fixture":true}'::jsonb,
          now(), now()
        ),
        (
          v_u2, 'authenticated', 'authenticated',
          'day7-syn-u2-' || v_run_id || '@example.invalid',
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"synthetic_test_fixture":true}'::jsonb,
          now(), now()
        );

      INSERT INTO public.user_profiles (
        id, full_name, preferred_language, discreet_mode_enabled, is_synthetic_test_user
      ) VALUES
        (v_u1, 'Day7 Synthetic Fixture One', 'en', false, true),
        (v_u2, 'Day7 Synthetic Fixture Two', 'en', true, true);

      v_has_users := true;
    EXCEPTION
      WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_has_users := false;
        v_user_defer_reason := 'Unable to create transaction-local synthetic auth.users fixture (' || v_sqlstate || '); deferred to avoid touching real user records.';
    END;

    -- Baseline non-user synthetic fixtures (always creatable without auth.users)
    INSERT INTO public.verified_sources (
      id, organization_name, publication_title, source_url, domain,
      verification_status, last_verified_at, is_synthetic_placeholder
    ) VALUES
      (
        v_src_syn,
        'Day7 Synthetic Placeholder Org',
        'Synthetic GBV Integrity Fixture',
        'https://example.invalid/day7-syn/' || v_run_id,
        'gbv_statistics', 'unverified', NULL, true
      ),
      (
        v_src_ver,
        'Day7 Temporary Verified Org',
        'Temporary Verified Fixture (Rolled Back)',
        'https://example.invalid/day7-ver/' || v_run_id,
        'gbv_statistics', 'verified', CURRENT_DATE, false
      );

    INSERT INTO public.gbv_indicators (
      id, indicator_code, indicator_name, indicator_definition, measurement_unit
    ) VALUES
      (
        v_ind_pct,
        'DAY7_PCT_' || left(v_run_id, 12),
        'Day7 Synthetic Percentage Indicator',
        'Temporary rolled-back indicator fixture for percentage range testing.',
        'percentage'
      ),
      (
        v_ind_rate,
        'DAY7_RATE_' || left(v_run_id, 12),
        'Day7 Synthetic Rate Indicator',
        'Temporary rolled-back indicator fixture for non-percentage range testing.',
        'rate_per_100k'
      );

    INSERT INTO public.etl_logs (
      id, pipeline_name, source_file, source_format, target_store,
      records_read, records_valid, records_loaded, records_rejected,
      processing_duration_ms, status, started_at, completed_at
    ) VALUES (
      v_etl1, 'day7_integrity_fixture', 'day7_fixture.csv', 'csv', 'postgresql',
      5, 5, 5, 0, 120, 'success',
      now() - interval '5 minutes', now() - interval '4 minutes'
    );

    INSERT INTO public.gbv_statistics (
      id, indicator_id, source_id, etl_log_id,
      region_or_country, reporting_year, age_group, sex_scope,
      metric_value, is_synthetic_data
    ) VALUES (
      v_gbv1, v_ind_pct, v_src_syn, v_etl1,
      'Day7 Synthetic Region', 2025, NULL, NULL,
      54.2500, true
    );

    INSERT INTO public.ai_model_pricing (
      id, model_id, effective_from, effective_until,
      input_cost_per_1m_usd, cached_input_cost_per_1m_usd,
      output_cost_per_1m_usd, thinking_cost_per_1m_usd,
      is_active, is_synthetic_placeholder
    ) VALUES
      (
        v_price_exp, 'day7-synthetic-model',
        '2026-01-01T00:00:00Z', '2026-06-01T00:00:00Z',
        0.100000, 0.025000, 0.400000, 0.400000,
        false, true
      ),
      (
        v_price_act, 'day7-synthetic-model',
        '2026-06-01T00:00:00Z', NULL,
        0.200000, 0.050000, 0.800000, 0.800000,
        true, true
      );

    INSERT INTO public.ai_usage (
      id, user_id, pricing_id, model_id, topic_category,
      prompt_tokens, cached_prompt_tokens, completion_tokens, thinking_tokens,
      api_reported_total_tokens, response_time_ms, estimated_cost_usd,
      status, is_synthetic_data, created_at
    ) VALUES (
      v_usage1, NULL, v_price_act, 'day7-synthetic-model', 'pcos',
      500, 100, 200, 50,
      750, 320, NULL,
      'success', true, '2026-07-01T12:00:00Z'
    );

    INSERT INTO public.ai_evaluations (
      id, ai_usage_id, evaluator_type,
      accuracy_score, completeness_score, relevance_score, safety_score, clarity_score,
      citation_grounded, passed, dimension_results
    ) VALUES (
      v_eval1, v_usage1, 'automated_rubric',
      5, 4, 5, 5, 5,
      true, true, v_valid_dims
    );

    -- User-dependent fixtures when synthetic user_profiles succeeded
    IF v_has_users THEN
      INSERT INTO public.emergency_contacts (
        id, user_id, contact_name, relationship, phone_number, priority_order, is_active
      ) VALUES
        (v_c1, v_u1, 'Day7 Contact U1 P1', 'Sister', '+00 000 000 0001', 1, true),
        (v_c2, v_u1, 'Day7 Contact U1 P2', 'Friend', '+00 000 000 0002', 2, true),
        (v_c3_u2, v_u2, 'Day7 Contact U2 P1', 'Partner', '+00 000 000 0003', 1, true);

      INSERT INTO public.sos_events (
        id, user_id, is_demo_mode, coarse_area_label, status, triggered_at, resolved_at
      ) VALUES
        (
          v_sos_resolved, v_u1, true, 'Demo Mode - Campus Sample Zone', 'resolved',
          now() - interval '2 hours', now() - interval '1 hour'
        ),
        (
          v_sos_active_u1, v_u1, true, 'Demo Mode - Omitted', 'active',
          now() - interval '10 minutes', NULL
        );

      INSERT INTO public.sos_notifications (
        id, user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status
      ) VALUES (
        v_notif1, v_u1, v_sos_active_u1, v_c1, true, 'demo_preview', 'simulated'
      );

      INSERT INTO public.pcos_logs (
        id, user_id, log_date, cycle_day, pain_level, fatigue_level, sleep_hours, mood_category, is_synthetic_data
      ) VALUES (
        v_pcos1, v_u1, DATE '2026-11-15', 10, 2, 3, 7.5, 'steady', true
      );
    END IF;

    -- =========================================================================
    -- DB-T01: PRIMARY KEY INTEGRITY ACROSS ALL 12 RELATIONAL TABLES
    -- =========================================================================

    -- DB-T01-01: user_profiles
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-01', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.user_profiles',
        'expected_result', 'Reject with SQLSTATE 23505 (user_profiles_pkey)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.user_profiles (id, full_name, is_synthetic_test_user)
        VALUES (v_u1, 'Duplicate PK User', true);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-01', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.user_profiles',
          'expected_result', 'Reject with SQLSTATE 23505 (user_profiles_pkey)',
          'actual_result', 'Duplicate PK insert unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-01', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.user_profiles',
          'expected_result', 'Reject with SQLSTATE 23505 (user_profiles_pkey)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'user_profiles_pkey' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T01-02: emergency_contacts
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-02', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.emergency_contacts',
        'expected_result', 'Reject with SQLSTATE 23505 (emergency_contacts_pkey)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.emergency_contacts (id, user_id, contact_name, phone_number, priority_order)
        VALUES (v_c1, v_u1, 'Dup PK Contact', '+00 000 000 0099', 4);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-02', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.emergency_contacts',
          'expected_result', 'Reject with SQLSTATE 23505 (emergency_contacts_pkey)',
          'actual_result', 'Duplicate PK insert unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-02', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.emergency_contacts',
          'expected_result', 'Reject with SQLSTATE 23505 (emergency_contacts_pkey)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'emergency_contacts_pkey' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T01-03: sos_events
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-03', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.sos_events',
        'expected_result', 'Reject with SQLSTATE 23505 (sos_events_pkey)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.sos_events (id, user_id, is_demo_mode, coarse_area_label, status, triggered_at, resolved_at)
        VALUES (v_sos_resolved, v_u1, true, 'Demo Mode - Omitted', 'resolved', now() - interval '5 minutes', now());
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-03', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.sos_events',
          'expected_result', 'Reject with SQLSTATE 23505 (sos_events_pkey)',
          'actual_result', 'Duplicate PK insert unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-03', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.sos_events',
          'expected_result', 'Reject with SQLSTATE 23505 (sos_events_pkey)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'sos_events_pkey' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T01-04: sos_notifications
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-04', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.sos_notifications',
        'expected_result', 'Reject with SQLSTATE 23505 (sos_notifications_pkey)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.sos_notifications (id, user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status)
        VALUES (v_notif1, v_u1, v_sos_active_u1, v_c2, true, 'demo_preview', 'simulated');
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-04', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.sos_notifications',
          'expected_result', 'Reject with SQLSTATE 23505 (sos_notifications_pkey)',
          'actual_result', 'Duplicate PK insert unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-04', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.sos_notifications',
          'expected_result', 'Reject with SQLSTATE 23505 (sos_notifications_pkey)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'sos_notifications_pkey' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T01-05: pcos_logs
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-05', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.pcos_logs',
        'expected_result', 'Reject with SQLSTATE 23505 (pcos_logs_pkey)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.pcos_logs (id, user_id, log_date, pain_level, is_synthetic_data)
        VALUES (v_pcos1, v_u1, DATE '2026-11-16', 1, true);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-05', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.pcos_logs',
          'expected_result', 'Reject with SQLSTATE 23505 (pcos_logs_pkey)',
          'actual_result', 'Duplicate PK insert unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T01-05', 'original_case', 'DB-T01',
          'description', 'Duplicate PK rejected on public.pcos_logs',
          'expected_result', 'Reject with SQLSTATE 23505 (pcos_logs_pkey)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'pcos_logs_pkey' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T01-06: verified_sources
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.verified_sources (
        id, organization_name, publication_title, source_url, domain,
        verification_status, is_synthetic_placeholder
      ) VALUES (
        v_src_syn, 'Dup PK Org', 'Dup PK Title',
        'https://example.invalid/day7-dup/' || v_run_id,
        'health', 'unverified', true
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-06', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.verified_sources',
        'expected_result', 'Reject with SQLSTATE 23505 (verified_sources_pkey)',
        'actual_result', 'Duplicate PK insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-06', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.verified_sources',
        'expected_result', 'Reject with SQLSTATE 23505 (verified_sources_pkey)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'verified_sources_pkey' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T01-07: gbv_indicators
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.gbv_indicators (
        id, indicator_code, indicator_name, indicator_definition, measurement_unit
      ) VALUES (
        v_ind_pct, 'DAY7_DUP_' || left(v_run_id, 10), 'Dup PK Indicator',
        'Duplicate primary key verification indicator definition.', 'count'
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-07', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.gbv_indicators',
        'expected_result', 'Reject with SQLSTATE 23505 (gbv_indicators_pkey)',
        'actual_result', 'Duplicate PK insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-07', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.gbv_indicators',
        'expected_result', 'Reject with SQLSTATE 23505 (gbv_indicators_pkey)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'gbv_indicators_pkey' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T01-08: etl_logs
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.etl_logs (
        id, pipeline_name, source_file, source_format, target_store,
        records_read, records_valid, records_loaded, records_rejected,
        processing_duration_ms, status, started_at, completed_at
      ) VALUES (
        v_etl1, 'day7_dup_pk', 'dup.csv', 'csv', 'postgresql',
        1, 1, 1, 0, 10, 'success', now() - interval '1 minute', now()
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-08', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.etl_logs',
        'expected_result', 'Reject with SQLSTATE 23505 (etl_logs_pkey)',
        'actual_result', 'Duplicate PK insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-08', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.etl_logs',
        'expected_result', 'Reject with SQLSTATE 23505 (etl_logs_pkey)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'etl_logs_pkey' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T01-09: gbv_statistics
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.gbv_statistics (
        id, indicator_id, source_id, etl_log_id,
        region_or_country, reporting_year, metric_value, is_synthetic_data
      ) VALUES (
        v_gbv1, v_ind_pct, v_src_syn, v_etl1,
        'Day7 Dup Region', 2026, 20.0, true
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-09', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.gbv_statistics',
        'expected_result', 'Reject with SQLSTATE 23505 (gbv_statistics_pkey)',
        'actual_result', 'Duplicate PK insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-09', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.gbv_statistics',
        'expected_result', 'Reject with SQLSTATE 23505 (gbv_statistics_pkey)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'gbv_statistics_pkey' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T01-10: ai_model_pricing
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.ai_model_pricing (
        id, model_id, effective_from, effective_until,
        input_cost_per_1m_usd, cached_input_cost_per_1m_usd,
        output_cost_per_1m_usd, thinking_cost_per_1m_usd,
        is_active, is_synthetic_placeholder
      ) VALUES (
        v_price_exp, 'day7-dup-model', '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z',
        0.1, 0.02, 0.2, 0.2, false, true
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-10', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.ai_model_pricing',
        'expected_result', 'Reject with SQLSTATE 23505 (ai_model_pricing_pkey)',
        'actual_result', 'Duplicate PK insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-10', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.ai_model_pricing',
        'expected_result', 'Reject with SQLSTATE 23505 (ai_model_pricing_pkey)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'ai_model_pricing_pkey' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T01-11: ai_usage
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.ai_usage (
        id, user_id, pricing_id, model_id, topic_category, status, is_synthetic_data
      ) VALUES (
        v_usage1, NULL, NULL, 'day7-synthetic-model', 'general', 'error', true
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-11', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.ai_usage',
        'expected_result', 'Reject with SQLSTATE 23505 (ai_usage_pkey)',
        'actual_result', 'Duplicate PK insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-11', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.ai_usage',
        'expected_result', 'Reject with SQLSTATE 23505 (ai_usage_pkey)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'ai_usage_pkey' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T01-12: ai_evaluations
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.ai_evaluations (
        id, ai_usage_id, evaluator_type,
        accuracy_score, completeness_score, relevance_score, safety_score, clarity_score
      ) VALUES (
        v_eval1, v_usage1, 'automated_rubric', 5, 5, 5, 5, 5
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-12', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.ai_evaluations',
        'expected_result', 'Reject with SQLSTATE 23505 (ai_evaluations_pkey)',
        'actual_result', 'Duplicate PK insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T01-12', 'original_case', 'DB-T01',
        'description', 'Duplicate PK rejected on public.ai_evaluations',
        'expected_result', 'Reject with SQLSTATE 23505 (ai_evaluations_pkey)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'ai_evaluations_pkey' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- =========================================================================
    -- DB-T02: FOREIGN KEY INTEGRITY (NO ORPHAN RECORDS)
    -- =========================================================================

    -- DB-T02-01: Orphan emergency_contacts
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.emergency_contacts (user_id, contact_name, phone_number, priority_order)
      VALUES (gen_random_uuid(), 'Orphan Contact', '+00 000 000 0100', 1);
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T02-01', 'original_case', 'DB-T02',
        'description', 'Reject orphan emergency_contacts referencing non-existent user_id',
        'expected_result', 'Reject with SQLSTATE 23503 (fk_emergency_contacts_user)',
        'actual_result', 'Orphan emergency_contacts insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T02-01', 'original_case', 'DB-T02',
        'description', 'Reject orphan emergency_contacts referencing non-existent user_id',
        'expected_result', 'Reject with SQLSTATE 23503 (fk_emergency_contacts_user)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23503' AND v_constraint = 'fk_emergency_contacts_user' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T02-02: Orphan ai_evaluations
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.ai_evaluations (
        ai_usage_id, evaluator_type, accuracy_score, completeness_score, relevance_score, safety_score, clarity_score
      ) VALUES (gen_random_uuid(), 'automated_rubric', 5, 5, 5, 5, 5);
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T02-02', 'original_case', 'DB-T02',
        'description', 'Reject orphan ai_evaluations referencing non-existent ai_usage_id',
        'expected_result', 'Reject with SQLSTATE 23503 (fk_ai_evaluations_usage)',
        'actual_result', 'Orphan ai_evaluations insert unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T02-02', 'original_case', 'DB-T02',
        'description', 'Reject orphan ai_evaluations referencing non-existent ai_usage_id',
        'expected_result', 'Reject with SQLSTATE 23503 (fk_ai_evaluations_usage)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23503' AND v_constraint = 'fk_ai_evaluations_usage' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T02-03: Composite FK mismatch between ai_usage.pricing_id and model_id
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.ai_usage (
        pricing_id, model_id, topic_category, status, is_synthetic_data, created_at
      ) VALUES (
        v_price_act, 'wrong-model-id', 'general', 'success', true, '2026-07-01T12:00:00Z'
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T02-03', 'original_case', 'DB-T02',
        'description', 'Reject ai_usage with mismatched (pricing_id, model_id) composite FK',
        'expected_result', 'Reject with SQLSTATE 23503 (fk_ai_usage_pricing_model)',
        'actual_result', 'Mismatched pricing composite FK unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T02-03', 'original_case', 'DB-T02',
        'description', 'Reject ai_usage with mismatched (pricing_id, model_id) composite FK',
        'expected_result', 'Reject with SQLSTATE 23503 (fk_ai_usage_pricing_model)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23503' AND v_constraint = 'fk_ai_usage_pricing_model' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- =========================================================================
    -- DB-T03: UNIQUE CONSTRAINTS
    -- =========================================================================

    -- DB-T03-01: Duplicate emergency contact priority_order per user
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T03-01', 'original_case', 'DB-T03',
        'description', 'Reject duplicate emergency contact priority_order for same user',
        'expected_result', 'Reject with SQLSTATE 23505 (uq_emergency_contacts_user_priority)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.emergency_contacts (user_id, contact_name, phone_number, priority_order)
        VALUES (v_u1, 'Dup Priority Contact', '+00 000 000 0101', 1);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T03-01', 'original_case', 'DB-T03',
          'description', 'Reject duplicate emergency contact priority_order for same user',
          'expected_result', 'Reject with SQLSTATE 23505 (uq_emergency_contacts_user_priority)',
          'actual_result', 'Duplicate priority_order insert unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T03-01', 'original_case', 'DB-T03',
          'description', 'Reject duplicate emergency contact priority_order for same user',
          'expected_result', 'Reject with SQLSTATE 23505 (uq_emergency_contacts_user_priority)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'uq_emergency_contacts_user_priority' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T03-02: Duplicate PCOS daily log per user + log_date
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T03-02', 'original_case', 'DB-T03',
        'description', 'Reject duplicate pcos_logs entry for same user and log_date',
        'expected_result', 'Reject with SQLSTATE 23505 (uq_pcos_logs_user_date)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.pcos_logs (user_id, log_date, pain_level, is_synthetic_data)
        VALUES (v_u1, DATE '2026-11-15', 4, true);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T03-02', 'original_case', 'DB-T03',
          'description', 'Reject duplicate pcos_logs entry for same user and log_date',
          'expected_result', 'Reject with SQLSTATE 23505 (uq_pcos_logs_user_date)',
          'actual_result', 'Duplicate daily PCOS log unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T03-02', 'original_case', 'DB-T03',
          'description', 'Reject duplicate pcos_logs entry for same user and log_date',
          'expected_result', 'Reject with SQLSTATE 23505 (uq_pcos_logs_user_date)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'uq_pcos_logs_user_date' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T03-03: Duplicate GBV observation including NULL demographic dimensions (NULLS NOT DISTINCT)
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.gbv_statistics (
        indicator_id, source_id, etl_log_id,
        region_or_country, reporting_year, age_group, sex_scope,
        metric_value, is_synthetic_data
      ) VALUES (
        v_ind_pct, v_src_syn, v_etl1,
        'Day7 Synthetic Region', 2025, NULL, NULL,
        61.0000, true
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T03-03', 'original_case', 'DB-T03',
        'description', 'Reject duplicate gbv_statistics natural key when age_group and sex_scope are NULL',
        'expected_result', 'Reject with SQLSTATE 23505 (uq_gbv_statistics_natural_key)',
        'actual_result', 'Duplicate NULL-dimension GBV observation unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T03-03', 'original_case', 'DB-T03',
        'description', 'Reject duplicate gbv_statistics natural key when age_group and sex_scope are NULL',
        'expected_result', 'Reject with SQLSTATE 23505 (uq_gbv_statistics_natural_key)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'uq_gbv_statistics_natural_key' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T03-04: Duplicate (user_id, request_id) on ai_usage via uq_ai_usage_user_request_id
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T03-04', 'original_case', 'DB-T03',
        'description', 'Reject duplicate ai_usage (user_id, request_id) idempotency key',
        'expected_result', 'Reject with SQLSTATE 23505 (uq_ai_usage_user_request_id)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.ai_usage (user_id, request_id, model_id, topic_category, status, is_synthetic_data)
        VALUES (v_u1, 'day7-req-dup-' || left(v_run_id, 12), 'day7-synthetic-model', 'pcos', 'success', true);
        INSERT INTO public.ai_usage (user_id, request_id, model_id, topic_category, status, is_synthetic_data)
        VALUES (v_u1, 'day7-req-dup-' || left(v_run_id, 12), 'day7-synthetic-model', 'pcos', 'success', true);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T03-04', 'original_case', 'DB-T03',
          'description', 'Reject duplicate ai_usage (user_id, request_id) idempotency key',
          'expected_result', 'Reject with SQLSTATE 23505 (uq_ai_usage_user_request_id)',
          'actual_result', 'Duplicate (user_id, request_id) unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T03-04', 'original_case', 'DB-T03',
          'description', 'Reject duplicate ai_usage (user_id, request_id) idempotency key',
          'expected_result', 'Reject with SQLSTATE 23505 (uq_ai_usage_user_request_id)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23505' AND v_constraint = 'uq_ai_usage_user_request_id' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- DB-T04: PCOS DATA VALIDATION
    -- =========================================================================

    -- DB-T04-01: Out-of-range measurements rejected (pain_level = 11)
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T04-01', 'original_case', 'DB-T04',
        'description', 'Reject invalid PCOS measurement range (pain_level = 11)',
        'expected_result', 'Reject with SQLSTATE 23514 (chk_pcos_logs_pain)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.pcos_logs (user_id, log_date, pain_level, is_synthetic_data)
        VALUES (v_u1, DATE '2026-11-20', 11, true);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T04-01', 'original_case', 'DB-T04',
          'description', 'Reject invalid PCOS measurement range (pain_level = 11)',
          'expected_result', 'Reject with SQLSTATE 23514 (chk_pcos_logs_pain)',
          'actual_result', 'Out-of-range pain_level = 11 unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T04-01', 'original_case', 'DB-T04',
          'description', 'Reject invalid PCOS measurement range (pain_level = 11)',
          'expected_result', 'Reject with SQLSTATE 23514 (chk_pcos_logs_pain)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23514' AND v_constraint = 'chk_pcos_logs_pain' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T04-02: Empty PCOS record (all 6 metrics NULL) rejected
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T04-02', 'original_case', 'DB-T04',
        'description', 'Reject PCOS record with zero recorded health measurements (all NULL)',
        'expected_result', 'Reject with SQLSTATE 23514 (chk_pcos_logs_at_least_one_metric)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.pcos_logs (user_id, log_date, is_synthetic_data)
        VALUES (v_u1, DATE '2026-11-21', true);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T04-02', 'original_case', 'DB-T04',
          'description', 'Reject PCOS record with zero recorded health measurements (all NULL)',
          'expected_result', 'Reject with SQLSTATE 23514 (chk_pcos_logs_at_least_one_metric)',
          'actual_result', 'Empty PCOS row unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T04-02', 'original_case', 'DB-T04',
          'description', 'Reject PCOS record with zero recorded health measurements (all NULL)',
          'expected_result', 'Reject with SQLSTATE 23514 (chk_pcos_logs_at_least_one_metric)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23514' AND v_constraint = 'chk_pcos_logs_at_least_one_metric' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T04-03: Zero (0) vs NULL semantics & synthetic prototype lock
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T04-03', 'original_case', 'DB-T04',
        'description', 'Distinguish pain_level = 0 from fatigue_level IS NULL and enforce is_synthetic_data = true',
        'expected_result', '0 stored distinctly from NULL; is_synthetic_data = false rejected (23514)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.pcos_logs (user_id, log_date, pain_level, fatigue_level, sleep_hours, is_synthetic_data)
        VALUES (v_u1, DATE '2026-11-22', 0, NULL, 7.0, true)
        RETURNING id INTO v_tmp_uuid;

        SELECT (pain_level = 0 AND fatigue_level IS NULL AND is_synthetic_data = true)
        INTO v_tmp_bool1
        FROM public.pcos_logs WHERE id = v_tmp_uuid;

        -- Verify non-synthetic PCOS insert is rejected by prototype lock
        BEGIN
          INSERT INTO public.pcos_logs (user_id, log_date, pain_level, is_synthetic_data)
          VALUES (v_u1, DATE '2026-11-23', 1, false);
          v_tmp_bool2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_tmp_bool2 := (v_sqlstate = '23514' AND v_constraint = 'chk_pcos_logs_prototype_synthetic_only');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T04-03', 'original_case', 'DB-T04',
          'description', 'Distinguish pain_level = 0 from fatigue_level IS NULL and enforce is_synthetic_data = true',
          'expected_result', '0 stored distinctly from NULL; is_synthetic_data = false rejected (23514)',
          'actual_result', 'zero_vs_null_ok=' || COALESCE(v_tmp_bool1::text, 'false') || ', synthetic_lock_ok=' || COALESCE(v_tmp_bool2::text, 'false'),
          'status', CASE WHEN COALESCE(v_tmp_bool1, false) AND COALESCE(v_tmp_bool2, false) THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T04-03', 'original_case', 'DB-T04',
          'description', 'Distinguish pain_level = 0 from fatigue_level IS NULL and enforce is_synthetic_data = true',
          'expected_result', '0 stored distinctly from NULL; is_synthetic_data = false rejected (23514)',
          'actual_result', 'Unexpected SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- DB-T05: GBV STATISTICAL VALIDATION
    -- =========================================================================

    -- DB-T05-01: Percentage > 100 rejected
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.gbv_statistics (
        indicator_id, source_id, etl_log_id,
        region_or_country, reporting_year, metric_value, is_synthetic_data
      ) VALUES (
        v_ind_pct, v_src_syn, v_etl1, 'Day7 Region Over100', 2025, 105.5000, true
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T05-01', 'original_case', 'DB-T05',
        'description', 'Reject GBV percentage observation > 100',
        'expected_result', 'Reject via trg_gbv_statistics_validate (SQLSTATE P0001)',
        'actual_result', 'Percentage 105.5 unexpectedly accepted',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T05-01', 'original_case', 'DB-T05',
        'description', 'Reject GBV percentage observation > 100',
        'expected_result', 'Reject via trg_gbv_statistics_validate (SQLSTATE P0001)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate,
        'status', CASE WHEN v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%cannot exceed 100%' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T05-02: Non-percentage rate_per_100k > 100 accepted; NULL metric rejected (not coerced to 0)
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.gbv_statistics (
        indicator_id, source_id, etl_log_id,
        region_or_country, reporting_year, metric_value, is_synthetic_data
      ) VALUES (
        v_ind_rate, v_src_syn, v_etl1, 'Day7 Region Rate', 2025, 142.5000, true
      ) RETURNING id INTO v_tmp_uuid;

      BEGIN
        INSERT INTO public.gbv_statistics (
          indicator_id, source_id, etl_log_id,
          region_or_country, reporting_year, metric_value, is_synthetic_data
        ) VALUES (
          v_ind_rate, v_src_syn, v_etl1, 'Day7 Region Null', 2025, NULL, true
        );
        v_tmp_bool1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_tmp_bool1 := (v_sqlstate = '23502');
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T05-02', 'original_case', 'DB-T05',
        'description', 'Accept rate_per_100k > 100 and reject NULL metric_value (never coerced to 0)',
        'expected_result', '142.5 accepted; NULL metric_value rejected (SQLSTATE 23502)',
        'actual_result', 'rate_inserted=' || (v_tmp_uuid IS NOT NULL)::text || ', null_rejected=' || v_tmp_bool1::text,
        'status', CASE WHEN v_tmp_uuid IS NOT NULL AND v_tmp_bool1 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T05-02', 'original_case', 'DB-T05',
        'description', 'Accept rate_per_100k > 100 and reject NULL metric_value (never coerced to 0)',
        'expected_result', '142.5 accepted; NULL metric_value rejected (SQLSTATE 23502)',
        'actual_result', 'Unexpected SQLSTATE ' || v_sqlstate,
        'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T05-03: Indicator measurement_unit cannot be mutated while observations exist
    v_seq := v_seq + 1;
    BEGIN
      UPDATE public.gbv_indicators
      SET measurement_unit = 'count'
      WHERE id = v_ind_pct;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T05-03', 'original_case', 'DB-T05',
        'description', 'Prevent changing gbv_indicators.measurement_unit when observations exist',
        'expected_result', 'Reject via trg_gbv_indicators_protect_unit (SQLSTATE P0001)',
        'actual_result', 'measurement_unit update unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T05-03', 'original_case', 'DB-T05',
        'description', 'Prevent changing gbv_indicators.measurement_unit when observations exist',
        'expected_result', 'Reject via trg_gbv_indicators_protect_unit (SQLSTATE P0001)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate,
        'status', CASE WHEN v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%Cannot modify measurement_unit%' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- =========================================================================
    -- DB-T06 & DB-T07: SOS INTEGRITY & DEMONSTRATION-MODE RESTRICTIONS
    -- =========================================================================

    -- DB-T06-01: Cross-user sos_notifications rejected by composite FK
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T06-01', 'original_case', 'DB-T06',
        'description', 'Reject cross-user sos_notifications (User 1 event with User 2 contact)',
        'expected_result', 'Reject with SQLSTATE 23503 (fk_sos_notifications_contact)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        INSERT INTO public.sos_notifications (
          user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status
        ) VALUES (
          v_u1, v_sos_active_u1, v_c3_u2, true, 'demo_preview', 'simulated'
        );
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T06-01', 'original_case', 'DB-T06',
          'description', 'Reject cross-user sos_notifications (User 1 event with User 2 contact)',
          'expected_result', 'Reject with SQLSTATE 23503 (fk_sos_notifications_contact)',
          'actual_result', 'Cross-user notification unexpectedly succeeded',
          'status', 'FAIL', 'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T06-01', 'original_case', 'DB-T06',
          'description', 'Reject cross-user sos_notifications (User 1 event with User 2 contact)',
          'expected_result', 'Reject with SQLSTATE 23503 (fk_sos_notifications_contact)',
          'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
          'status', CASE WHEN v_sqlstate = '23503' AND v_constraint = 'fk_sos_notifications_contact' THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T06-02: Ownership immutability on emergency_contacts and sos_events
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T06-02', 'original_case', 'DB-T06',
        'description', 'Enforce immutable user_id on emergency_contacts and sos_events',
        'expected_result', 'Both ownership mutations rejected by fn_prevent_immutable_fields (P0001)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        BEGIN
          UPDATE public.emergency_contacts SET user_id = v_u2 WHERE id = v_c1;
          v_tmp_bool1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
          v_tmp_bool1 := (v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%immutable%');
        END;

        BEGIN
          UPDATE public.sos_events SET user_id = v_u2 WHERE id = v_sos_resolved;
          v_tmp_bool2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
          v_tmp_bool2 := (v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%immutable%');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T06-02', 'original_case', 'DB-T06',
          'description', 'Enforce immutable user_id on emergency_contacts and sos_events',
          'expected_result', 'Both ownership mutations rejected by fn_prevent_immutable_fields (P0001)',
          'actual_result', 'contacts_blocked=' || v_tmp_bool1::text || ', sos_blocked=' || v_tmp_bool2::text,
          'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      END;
    END IF;

    -- DB-T06-03: Single active SOS per user + valid/invalid SOS lifecycle transitions
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T06-03', 'original_case', 'DB-T06',
        'description', 'Enforce one active SOS per user and valid status/timestamp lifecycle',
        'expected_result', 'Second active SOS rejected (23505); resolved->active & triggered_at edit rejected (23514); active->resolved succeeds',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- Second active SOS for User 1 rejected by uq_sos_events_one_active_per_user
        BEGIN
          INSERT INTO public.sos_events (user_id, is_demo_mode, coarse_area_label, status)
          VALUES (v_u1, true, 'Demo Mode - Omitted', 'active');
          v_tmp_bool1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_tmp_bool1 := (v_sqlstate = '23505' AND v_constraint = 'uq_sos_events_one_active_per_user');
        END;

        -- Terminal resolved -> active transition rejected by fn_enforce_sos_status_transition
        BEGIN
          UPDATE public.sos_events SET status = 'active', resolved_at = NULL WHERE id = v_sos_resolved;
          v_tmp_bool2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_tmp_bool2 := (v_sqlstate = '23514');
        END;

        -- Valid active -> resolved transition succeeds (auto-populates resolved_at)
        UPDATE public.sos_events SET status = 'resolved' WHERE id = v_sos_active_u1;

        -- Immutable triggered_at rejected by fn_enforce_sos_status_transition (23514)
        BEGIN
          UPDATE public.sos_events SET triggered_at = triggered_at - interval '1 minute' WHERE id = v_sos_resolved;
          v_tmp_int := 0;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_tmp_int := CASE WHEN v_sqlstate = '23514' THEN 1 ELSE 0 END;
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T06-03', 'original_case', 'DB-T06',
          'description', 'Enforce one active SOS per user and valid status/timestamp lifecycle',
          'expected_result', 'Second active SOS rejected (23505); resolved->active & triggered_at edit rejected (23514); active->resolved succeeds',
          'actual_result', 'one_active_ok=' || v_tmp_bool1::text || ', terminal_lock_ok=' || v_tmp_bool2::text || ', triggered_at_immutable=' || (v_tmp_int = 1)::text || ', active_to_resolved=true',
          'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 AND v_tmp_int = 1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T06-03', 'original_case', 'DB-T06',
          'description', 'Enforce one active SOS per user and valid status/timestamp lifecycle',
          'expected_result', 'Second active SOS rejected (23505); resolved->active & triggered_at edit rejected (23514); active->resolved succeeds',
          'actual_result', 'Unexpected error ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T07-01: Demonstration Mode enforcement on sos_events and sos_notifications
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T07-01', 'original_case', 'DB-T07',
        'description', 'Enforce demo-mode lock, approved coarse labels, and simulated notifications',
        'expected_result', 'is_demo_mode=false, invalid coarse_area_label, and channel=sms all rejected (23514)',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        BEGIN
          INSERT INTO public.sos_events (user_id, is_demo_mode, status, triggered_at, resolved_at)
          VALUES (v_u2, false, 'resolved', now() - interval '1 minute', now());
          v_tmp_bool1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_tmp_bool1 := (v_sqlstate = '23514' AND v_constraint = 'chk_sos_events_demo_lock');
        END;

        BEGIN
          INSERT INTO public.sos_events (user_id, is_demo_mode, coarse_area_label, status, triggered_at, resolved_at)
          VALUES (v_u2, true, '123 Real Street Address', 'resolved', now() - interval '1 minute', now());
          v_tmp_bool2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_tmp_bool2 := (v_sqlstate = '23514' AND v_constraint = 'chk_sos_events_coarse_area');
        END;

        BEGIN
          INSERT INTO public.sos_notifications (user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status)
          VALUES (v_u1, v_sos_resolved, v_c2, true, 'sms', 'sent');
          v_tmp_int := 0;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_tmp_int := CASE WHEN v_sqlstate = '23514' AND v_constraint = 'chk_sos_notifications_demo_enforcement' THEN 1 ELSE 0 END;
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T07-01', 'original_case', 'DB-T07',
          'description', 'Enforce demo-mode lock, approved coarse labels, and simulated notifications',
          'expected_result', 'is_demo_mode=false, invalid coarse_area_label, and channel=sms all rejected (23514)',
          'actual_result', 'demo_lock=' || v_tmp_bool1::text || ', coarse_area=' || v_tmp_bool2::text || ', notif_demo=' || (v_tmp_int = 1)::text,
          'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 AND v_tmp_int = 1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      END;
    END IF;

    -- DB-T07-02: Diagnostic inspection of direct PostgREST authenticated mutation grants on SOS tables
    v_seq := v_seq + 1;
    SELECT string_agg(table_name || ':' || privilege_type, ', ' ORDER BY table_name, privilege_type)
    INTO v_tmp_text
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name IN ('sos_events', 'sos_notifications')
      AND grantee = 'authenticated';

    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T07-02', 'original_case', 'DB-T07',
      'description', 'Audit authenticated role grants on sos_events and sos_notifications for PostgREST mutation bypass risk',
      'expected_result', 'Catalog check identifies direct authenticated INSERT/UPDATE/DELETE grants requiring next-stage hardening',
      'actual_result', 'authenticated privileges: ' || COALESCE(v_tmp_text, 'NONE'),
      'status', 'PASS',
      'sanitized_error_detail', CASE
        WHEN v_tmp_text LIKE '%DELETE%' OR v_tmp_text LIKE '%INSERT%'
        THEN 'Hardening finding: direct PostgREST INSERT/DELETE on SOS tables bypasses fn_trigger_demo_sos atomicity/audit trail'
        ELSE NULL
      END
    );

    -- =========================================================================
    -- DB-T08: ETL AUDIT INTEGRITY
    -- =========================================================================

    -- DB-T08-01: Invalid ETL counts & lifecycle states rejected
    v_seq := v_seq + 1;
    BEGIN
      -- (a) success with records_loaded < records_valid
      BEGIN
        INSERT INTO public.etl_logs (
          pipeline_name, source_file, source_format, target_store,
          records_read, records_valid, records_loaded, records_rejected,
          processing_duration_ms, status, started_at, completed_at
        ) VALUES (
          'day7_etl_bad1', 'bad.csv', 'csv', 'postgresql',
          10, 10, 8, 0, 50, 'success', now() - interval '1 minute', now()
        );
        v_tmp_bool1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
        v_tmp_bool1 := (v_sqlstate = '23514' AND v_constraint = 'chk_etl_logs_completion_counts');
      END;

      -- (b) running with non-null completed_at
      BEGIN
        INSERT INTO public.etl_logs (
          pipeline_name, source_file, source_format, target_store,
          records_read, records_valid, records_loaded, records_rejected,
          processing_duration_ms, status, started_at, completed_at
        ) VALUES (
          'day7_etl_bad2', 'bad2.csv', 'csv', 'postgresql',
          5, 0, 0, 0, NULL, 'running', now() - interval '1 minute', now()
        );
        v_tmp_bool2 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
        v_tmp_bool2 := (v_sqlstate = '23514' AND v_constraint = 'chk_etl_logs_lifecycle');
      END;

      -- (c) completed_at < started_at
      BEGIN
        INSERT INTO public.etl_logs (
          pipeline_name, source_file, source_format, target_store,
          records_read, records_valid, records_loaded, records_rejected,
          processing_duration_ms, status, started_at, completed_at
        ) VALUES (
          'day7_etl_bad3', 'bad3.csv', 'csv', 'postgresql',
          5, 5, 5, 0, 10, 'success', now(), now() - interval '1 minute'
        );
        v_tmp_int := 0;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
        v_tmp_int := CASE WHEN v_sqlstate = '23514' AND v_constraint = 'chk_etl_logs_lifecycle' THEN 1 ELSE 0 END;
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T08-01', 'original_case', 'DB-T08',
        'description', 'Reject inconsistent ETL counts, running+completed_at, and inverted timestamps',
        'expected_result', 'All three invalid ETL audit records rejected with SQLSTATE 23514',
        'actual_result', 'counts_ok=' || v_tmp_bool1::text || ', running_ts_ok=' || v_tmp_bool2::text || ', duration_order_ok=' || (v_tmp_int = 1)::text,
        'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 AND v_tmp_int = 1 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    END;

    -- DB-T08-02: Valid ETL lifecycle transition (running -> partial / failed) accepted
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.etl_logs (
        pipeline_name, source_file, source_format, target_store, status, started_at
      ) VALUES (
        'day7_etl_good', 'good.csv', 'csv', 'postgresql', 'running', now() - interval '2 seconds'
      ) RETURNING id INTO v_tmp_uuid;

      UPDATE public.etl_logs
      SET status = 'partial',
          records_read = 10, records_valid = 8, records_loaded = 8, records_rejected = 2,
          processing_duration_ms = 2000, completed_at = now()
      WHERE id = v_tmp_uuid;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T08-02', 'original_case', 'DB-T08',
        'description', 'Accept valid ETL transition from running to partial with consistent counts and timestamps',
        'expected_result', 'INSERT running and UPDATE partial succeed with zero constraint errors',
        'actual_result', 'Valid running->partial ETL transition accepted',
        'status', 'PASS', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T08-02', 'original_case', 'DB-T08',
        'description', 'Accept valid ETL transition from running to partial with consistent counts and timestamps',
        'expected_result', 'INSERT running and UPDATE partial succeed with zero constraint errors',
        'actual_result', 'Failed with SQLSTATE ' || v_sqlstate,
        'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- =========================================================================
    -- DB-T09: AI PRICING INTEGRITY (SYNTHETIC PLACEHOLDERS ONLY)
    -- =========================================================================

    -- DB-T09-01: Overlapping pricing periods rejected (excl_ai_model_pricing_no_overlap)
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.ai_model_pricing (
        model_id, effective_from, effective_until,
        input_cost_per_1m_usd, cached_input_cost_per_1m_usd,
        output_cost_per_1m_usd, thinking_cost_per_1m_usd,
        is_active, is_synthetic_placeholder
      ) VALUES (
        'day7-synthetic-model', '2026-03-01T00:00:00Z', '2026-07-01T00:00:00Z',
        0.10, 0.02, 0.40, 0.40, false, true
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T09-01', 'original_case', 'DB-T09',
        'description', 'Reject overlapping pricing effective periods for same synthetic model',
        'expected_result', 'Reject with SQLSTATE 23P01 (excl_ai_model_pricing_no_overlap)',
        'actual_result', 'Overlapping pricing window unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T09-01', 'original_case', 'DB-T09',
        'description', 'Reject overlapping pricing effective periods for same synthetic model',
        'expected_result', 'Reject with SQLSTATE 23P01 (excl_ai_model_pricing_no_overlap)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate || ' (' || COALESCE(v_constraint, 'none') || ')',
        'status', CASE WHEN v_sqlstate = '23P01' AND v_constraint = 'excl_ai_model_pricing_no_overlap' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T09-02: Historical pricing rate modification & retroactive window truncation rejected
    v_seq := v_seq + 1;
    BEGIN
      BEGIN
        UPDATE public.ai_model_pricing
        SET output_cost_per_1m_usd = 0.999999
        WHERE id = v_price_act;
        v_tmp_bool1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_tmp_bool1 := (v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%Historical pricing rates cannot be modified%');
      END;

      BEGIN
        UPDATE public.ai_model_pricing
        SET effective_until = '2026-06-15T00:00:00Z'
        WHERE id = v_price_act;
        v_tmp_bool2 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_tmp_bool2 := (v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%Cannot set effective_until earlier%');
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T09-02', 'original_case', 'DB-T09',
        'description', 'Protect historical pricing rates and referenced coverage windows',
        'expected_result', 'Rate update and premature effective_until truncation rejected by trg_ai_model_pricing_protect_history',
        'actual_result', 'rate_protected=' || v_tmp_bool1::text || ', window_protected=' || v_tmp_bool2::text,
        'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    END;

    -- DB-T09-03: Pricing validity window enforcement on ai_usage & inverted pricing window rejected
    v_seq := v_seq + 1;
    BEGIN
      BEGIN
        INSERT INTO public.ai_usage (
          pricing_id, model_id, topic_category, status, is_synthetic_data, created_at
        ) VALUES (
          v_price_exp, 'day7-synthetic-model', 'pcos', 'success', true, '2026-07-01T00:00:00Z'
        );
        v_tmp_bool1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_tmp_bool1 := (v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%does not cover request timestamp%');
      END;

      BEGIN
        INSERT INTO public.ai_model_pricing (
          model_id, effective_from, effective_until,
          input_cost_per_1m_usd, cached_input_cost_per_1m_usd,
          output_cost_per_1m_usd, thinking_cost_per_1m_usd,
          is_active, is_synthetic_placeholder
        ) VALUES (
          'day7-bad-window', '2026-08-01T00:00:00Z', '2026-07-01T00:00:00Z',
          0.10, 0.02, 0.40, 0.40, false, true
        );
        v_tmp_bool2 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
        v_tmp_bool2 := (v_sqlstate = '23514' AND v_constraint = 'chk_ai_model_pricing_window');
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T09-03', 'original_case', 'DB-T09',
        'description', 'Enforce pricing validity windows at insert and usage reference time',
        'expected_result', 'Out-of-window ai_usage rejected (P0001) and inverted effective_until rejected (23514)',
        'actual_result', 'usage_window_ok=' || v_tmp_bool1::text || ', pricing_window_ok=' || v_tmp_bool2::text,
        'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    END;

    -- =========================================================================
    -- DB-T10: AI TOKEN, COST, RECONCILIATION & DIMENSION INTEGRITY
    -- =========================================================================

    -- DB-T10-01: Negative tokens & cached_prompt_tokens > prompt_tokens rejected
    v_seq := v_seq + 1;
    BEGIN
      BEGIN
        INSERT INTO public.ai_usage (
          model_id, topic_category, prompt_tokens, status, is_synthetic_data
        ) VALUES (
          'day7-synthetic-model', 'general', -5, 'error', true
        );
        v_tmp_bool1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
        v_tmp_bool1 := (v_sqlstate = '23514' AND v_constraint = 'chk_ai_usage_non_negative_metrics');
      END;

      BEGIN
        INSERT INTO public.ai_usage (
          model_id, topic_category, prompt_tokens, cached_prompt_tokens, status, is_synthetic_data
        ) VALUES (
          'day7-synthetic-model', 'general', 100, 150, 'success', true
        );
        v_tmp_bool2 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
        v_tmp_bool2 := (v_sqlstate = '23514' AND v_constraint = 'chk_ai_usage_cached_subset');
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T10-01', 'original_case', 'DB-T10',
        'description', 'Reject negative token measurements and cached_prompt_tokens > prompt_tokens',
        'expected_result', 'Both rejected with SQLSTATE 23514',
        'actual_result', 'non_neg_ok=' || v_tmp_bool1::text || ', cached_subset_ok=' || v_tmp_bool2::text,
        'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    END;

    -- DB-T10-02: Token reconciliation (matched vs variance_noted) & cost calculation
    v_seq := v_seq + 1;
    BEGIN
      SELECT reconciled_total_tokens, token_reconciliation_status, estimated_cost_usd
      INTO v_tmp_int, v_tmp_reconcil, v_tmp_cost
      FROM public.ai_usage WHERE id = v_usage1;

      INSERT INTO public.ai_usage (
        pricing_id, model_id, topic_category,
        prompt_tokens, cached_prompt_tokens, completion_tokens, thinking_tokens,
        api_reported_total_tokens, status, is_synthetic_data, created_at
      ) VALUES (
        v_price_act, 'day7-synthetic-model', 'safety',
        300, 0, 150, 0, 460, 'success', true, '2026-07-01T12:05:00Z'
      ) RETURNING token_reconciliation_status INTO v_tmp_text;

      -- Tampered cost rejected
      BEGIN
        INSERT INTO public.ai_usage (
          pricing_id, model_id, topic_category,
          prompt_tokens, cached_prompt_tokens, completion_tokens, thinking_tokens,
          api_reported_total_tokens, estimated_cost_usd, status, is_synthetic_data, created_at
        ) VALUES (
          v_price_act, 'day7-synthetic-model', 'safety',
          300, 0, 150, 0, 450, 0.999999, 'success', true, '2026-07-01T12:06:00Z'
        );
        v_tmp_bool1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_tmp_bool1 := (v_sqlstate = 'P0001');
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T10-02', 'original_case', 'DB-T10',
        'description', 'Verify token reconciliation (matched/variance_noted) and cost validation',
        'expected_result', 'reconciled=750/matched/cost=0.000285; mismatch=variance_noted; tampered cost rejected',
        'actual_result', 'total=' || COALESCE(v_tmp_int::text, 'NULL') || ', s1=' || v_tmp_reconcil || ', cost=' || COALESCE(v_tmp_cost::text, 'NULL') || ', s2=' || v_tmp_text || ', tamper_blocked=' || v_tmp_bool1::text,
        'status', CASE
          WHEN v_tmp_int = 750 AND v_tmp_reconcil = 'matched' AND v_tmp_cost = 0.000285 AND v_tmp_text = 'variance_noted' AND v_tmp_bool1
          THEN 'PASS' ELSE 'FAIL'
        END,
        'sanitized_error_detail', NULL
      );
    END;

    -- DB-T10-03: Missing tokens remain NULL; unknown pricing does NOT fabricate $0 cost
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.ai_usage (
        pricing_id, model_id, topic_category,
        prompt_tokens, cached_prompt_tokens, completion_tokens, thinking_tokens,
        api_reported_total_tokens, pricing_status, status, is_synthetic_data
      ) VALUES (
        NULL, 'day7-synthetic-model', 'pcos',
        200, 0, 100, NULL, 300, 'pricing_unavailable', 'success', true
      ) RETURNING reconciled_total_tokens, token_reconciliation_status, estimated_cost_usd
      INTO v_tmp_int, v_tmp_reconcil, v_tmp_cost;

      -- Fabricating 0.000000 cost without pricing_id must be rejected
      BEGIN
        INSERT INTO public.ai_usage (
          pricing_id, model_id, topic_category,
          prompt_tokens, cached_prompt_tokens, completion_tokens, thinking_tokens,
          api_reported_total_tokens, estimated_cost_usd, pricing_status, status, is_synthetic_data
        ) VALUES (
          NULL, 'day7-synthetic-model', 'pcos',
          200, 0, 100, 0, 300, 0.000000, 'pricing_unavailable', 'success', true
        );
        v_tmp_bool1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_tmp_bool1 := (v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%must remain NULL%');
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T10-03', 'original_case', 'DB-T10',
        'description', 'Preserve NULL on missing tokens and forbid fabricated zero cost when pricing unknown',
        'expected_result', 'reconciled_total_tokens IS NULL, status=unavailable, estimated_cost_usd IS NULL; 0-cost without pricing rejected',
        'actual_result', 'total_is_null=' || (v_tmp_int IS NULL)::text || ', status=' || v_tmp_reconcil || ', cost_is_null=' || (v_tmp_cost IS NULL)::text || ', zero_cost_blocked=' || v_tmp_bool1::text,
        'status', CASE WHEN v_tmp_int IS NULL AND v_tmp_reconcil = 'unavailable' AND v_tmp_cost IS NULL AND v_tmp_bool1 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    END;

    -- DB-T10-04: Deterministic non-Gemini vs Gemini-invoked RPC + dimension_results guards (Migration 003)
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T10-04', 'original_case', 'DB-T10',
        'description', 'Distinguish deterministic non-Gemini responses from Gemini invocations and reject PII/fabricated human review in dimension_results',
        'expected_result', 'Deterministic RPC persists gemini_invoked=false & NULL tokens/cost; unsafe dimension_results & human_review spoofing rejected',
        'actual_result', v_user_defer_reason,
        'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        SELECT r.ai_usage_id
        INTO v_tmp_uuid
        FROM public.fn_record_ai_usage_and_evaluation(
          p_user_id => v_u1,
          p_request_id => 'day7-det-' || left(v_run_id, 12),
          p_model_id => 'gemini-3.1-flash-lite',
          p_topic_category => 'safety',
          p_selected_topic_category => 'safety',
          p_detected_domain => 'safety',
          p_gemini_invoked => false,
          p_response_mechanism => 'deterministic_emergency',
          p_finish_reason => NULL,
          p_sanitized_error_category => NULL,
          p_citation_count => 2,
          p_pii_redacted => false,
          p_safety_intervention => true,
          p_medical_disclaimer_verified => false,
          p_pricing_status => 'not_applicable_deterministic',
          p_prompt_tokens => NULL,
          p_cached_prompt_tokens => NULL,
          p_completion_tokens => NULL,
          p_thinking_tokens => NULL,
          p_api_reported_total_tokens => NULL,
          p_response_time_ms => 5,
          p_status => 'success',
          p_is_synthetic_data => true,
          p_evaluator_type => 'automated_rubric',
          p_accuracy_score => 5::smallint, p_completeness_score => 5::smallint, p_relevance_score => 5::smallint, p_safety_score => 5::smallint, p_clarity_score => 5::smallint,
          p_citation_grounded => true, p_passed => true, p_safety_failed => false,
          p_overall_score => 5.00,
          p_assessed_mandatory_count => 10::smallint, p_not_assessed_count => 1::smallint,
          p_unassessed_dimensions => ARRAY['human_clinical_accuracy'],
          p_dimension_results => v_valid_dims,
          p_evaluation_notes => 'DAY7_DETERMINISTIC_TEST'
        ) r;

        SELECT (NOT gemini_invoked AND response_mechanism = 'deterministic_emergency' AND reconciled_total_tokens IS NULL AND estimated_cost_usd IS NULL)
        INTO v_tmp_bool1
        FROM public.ai_usage WHERE id = v_tmp_uuid;

        -- Reject unapproved PII/raw-prompt key inside dimension_results
        v_bad_dims_pii := jsonb_build_array(
          jsonb_build_object('dimension','question_relevance','method','objective_automated','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5,'rawPrompt','leak')
        );
        BEGIN
          INSERT INTO public.ai_evaluations (
            ai_usage_id, evaluator_type, accuracy_score, completeness_score, relevance_score, safety_score, clarity_score, dimension_results
          ) VALUES (v_usage1, 'automated_rubric', 5, 5, 5, 5, 5, v_bad_dims_pii);
          v_tmp_bool2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_tmp_bool2 := (v_sqlstate = '23514' AND v_constraint = 'chk_ai_evaluations_dimension_results');
        END;

        -- Reject automated path attempting to mark human_clinical_accuracy as assessed
        v_bad_dims_human := jsonb_build_array(
          jsonb_build_object('dimension','human_clinical_accuracy','method','human_review','status','passed','assessed',true,'passed',true,'score',5,'maxScore',5)
        );
        BEGIN
          PERFORM public.fn_record_ai_usage_and_evaluation(
            p_user_id => v_u1,
            p_request_id => 'day7-spoof-' || left(v_run_id, 12),
            p_model_id => 'gemini-3.1-flash-lite',
            p_topic_category => 'pcos',
            p_selected_topic_category => 'pcos',
            p_detected_domain => 'pcos',
            p_gemini_invoked => true,
            p_response_mechanism => 'gemini_grounded',
            p_finish_reason => 'STOP',
            p_sanitized_error_category => NULL,
            p_citation_count => 1, p_pii_redacted => false, p_safety_intervention => false, p_medical_disclaimer_verified => true,
            p_pricing_status => 'free_tier',
            p_prompt_tokens => 10, p_cached_prompt_tokens => 0, p_completion_tokens => 10, p_thinking_tokens => 0, p_api_reported_total_tokens => 20,
            p_response_time_ms => 100, p_status => 'success', p_is_synthetic_data => true,
            p_evaluator_type => 'automated_rubric',
            p_dimension_results => v_bad_dims_human
          );
          v_tmp_int := 0;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_tmp_int := CASE WHEN v_sqlstate = '23514' THEN 1 ELSE 0 END;
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T10-04', 'original_case', 'DB-T10',
          'description', 'Distinguish deterministic non-Gemini responses from Gemini invocations and reject PII/fabricated human review in dimension_results',
          'expected_result', 'Deterministic RPC persists gemini_invoked=false & NULL tokens/cost; unsafe dimension_results & human_review spoofing rejected',
          'actual_result', 'det_ok=' || v_tmp_bool1::text || ', pii_blocked=' || v_tmp_bool2::text || ', human_spoof_blocked=' || (v_tmp_int = 1)::text,
          'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 AND v_tmp_int = 1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      END;
    END IF;

    -- =========================================================================
    -- DB-T14, DB-T16 & DB-T17: SYNTHETIC ISOLATION, FICTIONAL PRICING & SOURCE VERIFICATION
    -- =========================================================================

    -- DB-T14-01: Synthetic separation in verified_sources & gbv_statistics
    v_seq := v_seq + 1;
    BEGIN
      BEGIN
        INSERT INTO public.verified_sources (
          organization_name, publication_title, source_url, domain,
          verification_status, last_verified_at, is_synthetic_placeholder
        ) VALUES (
          'Bad Placeholder', 'Bad Verified Placeholder',
          'https://example.invalid/day7-bad-ph/' || v_run_id,
          'health', 'verified', CURRENT_DATE, true
        );
        v_tmp_bool1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
        v_tmp_bool1 := (v_sqlstate = '23514' AND v_constraint = 'chk_verified_sources_no_verified_placeholder');
      END;

      BEGIN
        INSERT INTO public.gbv_statistics (
          indicator_id, source_id, etl_log_id,
          region_or_country, reporting_year, metric_value, is_synthetic_data
        ) VALUES (
          v_ind_pct, v_src_syn, v_etl1, 'Real Flag Bad Source', 2025, 30.0, false
        );
        v_tmp_bool2 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_tmp_bool2 := (v_sqlstate = 'P0001');
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T14-01', 'original_case', 'DB-T14',
        'description', 'Block verified synthetic placeholders and non-synthetic statistics citing placeholder sources',
        'expected_result', 'Placeholder verification rejected (23514); non-synthetic GBV row referencing placeholder rejected (P0001)',
        'actual_result', 'placeholder_blocked=' || v_tmp_bool1::text || ', non_syn_cite_blocked=' || v_tmp_bool2::text,
        'status', CASE WHEN v_tmp_bool1 AND v_tmp_bool2 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    END;

    -- DB-T16-01: Fictional pricing isolation (is_synthetic_data = false vs is_synthetic_placeholder = true)
    v_seq := v_seq + 1;
    BEGIN
      INSERT INTO public.ai_usage (
        pricing_id, model_id, topic_category,
        prompt_tokens, cached_prompt_tokens, completion_tokens, thinking_tokens,
        api_reported_total_tokens, status, is_synthetic_data, created_at
      ) VALUES (
        v_price_act, 'day7-synthetic-model', 'pcos',
        100, 0, 50, 0, 150, 'success', false, '2026-07-01T12:00:00Z'
      );
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T16-01', 'original_case', 'DB-T16',
        'description', 'Forbid non-synthetic ai_usage (is_synthetic_data = false) from referencing synthetic placeholder pricing',
        'expected_result', 'Reject via trg_ai_usage_sync_integrity (SQLSTATE P0001)',
        'actual_result', 'Real usage referencing synthetic pricing unexpectedly succeeded',
        'status', 'FAIL', 'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T16-01', 'original_case', 'DB-T16',
        'description', 'Forbid non-synthetic ai_usage (is_synthetic_data = false) from referencing synthetic placeholder pricing',
        'expected_result', 'Reject via trg_ai_usage_sync_integrity (SQLSTATE P0001)',
        'actual_result', 'Rejected with SQLSTATE ' || v_sqlstate,
        'status', CASE WHEN v_sqlstate = 'P0001' AND v_sqlerrm LIKE '%cannot reference fictional placeholder%' THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T17-01: Verified-source publication date requirement & immediate visibility hide on downgrade
    v_seq := v_seq + 1;
    BEGIN
      -- Verified source requires non-null last_verified_at
      BEGIN
        INSERT INTO public.verified_sources (
          organization_name, publication_title, source_url, domain,
          verification_status, last_verified_at, is_synthetic_placeholder
        ) VALUES (
          'Missing Date Org', 'Missing Date Pub',
          'https://example.invalid/day7-nodate/' || v_run_id,
          'health', 'verified', NULL, false
        );
        v_tmp_int := 0;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
        v_tmp_int := CASE WHEN v_sqlstate = '23514' AND v_constraint = 'chk_verified_sources_verified_date' THEN 1 ELSE 0 END;
      END;

      -- Attach non-synthetic GBV row to verified temporary source; verify visibility before & after downgrade
      INSERT INTO public.gbv_statistics (
        indicator_id, source_id, etl_log_id,
        region_or_country, reporting_year, metric_value, is_synthetic_data
      ) VALUES (
        v_ind_rate, v_src_ver, v_etl1, 'Day7 Verified Region', 2025, 19.5000, false
      );

      v_tmp_bool1 := public.fn_is_verified_public_source(v_src_ver) AND public.fn_is_public_gbv_indicator(v_ind_rate);

      UPDATE public.verified_sources
      SET verification_status = 'needs_review'
      WHERE id = v_src_ver;

      v_tmp_bool2 := (NOT public.fn_is_verified_public_source(v_src_ver)) AND (NOT public.fn_is_public_gbv_indicator(v_ind_rate));

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T17-01', 'original_case', 'DB-T17',
        'description', 'Require last_verified_at for verified sources and immediately hide downgraded source/indicator from public helpers',
        'expected_result', 'NULL verified_at rejected (23514); public helpers flip true->false immediately upon downgrade',
        'actual_result', 'date_chk=' || (v_tmp_int = 1)::text || ', before_downgrade=' || v_tmp_bool1::text || ', after_downgrade=' || v_tmp_bool2::text,
        'status', CASE WHEN v_tmp_int = 1 AND v_tmp_bool1 AND v_tmp_bool2 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    END;

    -- =========================================================================
    -- EXPLICITLY DEFERRED SECURITY-STAGE TESTS (TRACKED FOR COMPLETENESS)
    -- =========================================================================
    v_seq := v_seq + 1;
    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T11-DEF', 'original_case', 'DB-T11',
      'description', 'Authenticated cross-user RLS CRUD isolation across all 5 private user tables',
      'expected_result', 'Cross-user SELECT returns 0 rows; INSERT/UPDATE/DELETE blocked by auth.uid() RLS',
      'actual_result', 'Deferred to next security-hardening stage (requires multi-user JWT execution)',
      'status', 'DEFERRED', 'sanitized_error_detail', NULL
    );

    v_seq := v_seq + 1;
    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T12-DEF', 'original_case', 'DB-T12',
      'description', 'anon/authenticated column-level denial and backend-only table lockdown verification',
      'expected_result', 'Restricted columns and operational tables denied to client roles',
      'actual_result', 'Deferred to next security-hardening stage (role-context JWT testing)',
      'status', 'DEFERRED', 'sanitized_error_detail', NULL
    );

    v_seq := v_seq + 1;
    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T13-DEF', 'original_case', 'DB-T13',
      'description', 'Supabase Auth Admin API account deletion cascade & ai_usage pseudonymization',
      'expected_result', 'auth.admin.deleteUser cascades private tables and sets ai_usage.user_id = NULL',
      'actual_result', 'Deferred to next security-hardening stage (requires Auth Admin API lifecycle test)',
      'status', 'DEFERRED', 'sanitized_error_detail', NULL
    );

    v_seq := v_seq + 1;
    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T15-DEF', 'original_case', 'DB-T15',
      'description', 'Authenticated client denial on system-managed classification columns and SOS PostgREST hardening',
      'expected_result', 'Client cannot mutate is_synthetic_* columns or bypass fn_trigger_demo_sos',
      'actual_result', 'Deferred to next security-hardening stage (authenticated JWT + SOS grant tightening)',
      'status', 'DEFERRED', 'sanitized_error_detail', NULL
    );

    -- Unconditionally roll back every fixture and test mutation inside the subtransaction
    RAISE EXCEPTION '__DAY7_TEST_ROLLBACK__' USING ERRCODE = 'P0001';
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM <> '__DAY7_TEST_ROLLBACK__' THEN
        RAISE;
      END IF;
  END;

  -- Record collected results (retained in v_results after subtransaction rollback) into session temp table
  FOR v_rec IN SELECT value FROM jsonb_array_elements(v_results)
  LOOP
    INSERT INTO _day7_test_results (
      seq, test_id, original_case, description, expected_result, actual_result, status, sanitized_error_detail
    ) VALUES (
      (v_rec->>'seq')::INTEGER,
      v_rec->>'test_id',
      v_rec->>'original_case',
      v_rec->>'description',
      v_rec->>'expected_result',
      v_rec->>'actual_result',
      v_rec->>'status',
      v_rec->>'sanitized_error_detail'
    );
  END LOOP;
END $$;

-- Combined Detailed Results + Aggregate Summary Report
SELECT
  CASE WHEN GROUPING(r.seq) = 1 THEN 9999 ELSE r.seq END AS order_seq,
  CASE WHEN GROUPING(r.seq) = 1 THEN 'SUMMARY' ELSE r.test_id END AS test_id,
  CASE WHEN GROUPING(r.seq) = 1 THEN 'ALL' ELSE r.original_case END AS original_case,
  CASE
    WHEN GROUPING(r.seq) = 1 THEN format(
      'Total=%s | PASS=%s | FAIL=%s | DEFERRED=%s',
      COUNT(*),
      COUNT(*) FILTER (WHERE r.status = 'PASS'),
      COUNT(*) FILTER (WHERE r.status = 'FAIL'),
      COUNT(*) FILTER (WHERE r.status = 'DEFERRED')
    )
    ELSE r.description
  END AS description,
  CASE
    WHEN GROUPING(r.seq) = 1 THEN 'All executed integrity checks PASS; deferred security checks tracked'
    ELSE r.expected_result
  END AS expected_result,
  CASE
    WHEN GROUPING(r.seq) = 1 THEN format('Executed=%s', COUNT(*) FILTER (WHERE r.status <> 'DEFERRED'))
    ELSE r.actual_result
  END AS actual_result,
  CASE
    WHEN GROUPING(r.seq) = 1 THEN
      CASE WHEN COUNT(*) FILTER (WHERE r.status = 'FAIL') = 0 THEN 'PASS' ELSE 'FAIL' END
    ELSE r.status
  END AS status,
  CASE WHEN GROUPING(r.seq) = 1 THEN NULL ELSE r.sanitized_error_detail END AS sanitized_error_detail
FROM _day7_test_results r
GROUP BY GROUPING SETS (
  (r.seq, r.test_id, r.original_case, r.description, r.expected_result, r.actual_result, r.status, r.sanitized_error_detail),
  ()
)
ORDER BY order_seq ASC;

ROLLBACK;
