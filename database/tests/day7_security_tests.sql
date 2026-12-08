-- =============================================================================
-- SafeStride — Day 7 PostgreSQL Security Hardening & RLS Test Suite
-- File: database/tests/day7_security_tests.sql
--
-- Purpose:
--   Covers DB-T11, DB-T12, DB-T13, and DB-T15 (cross-user isolation, role
--   restrictions, account-deletion cascade boundaries, system-managed column
--   protection, hardened SOS RPCs, and restricted AI monitoring permissions)
--   after deployment of database/migrations/004_day7_security_hardening.sql.
--
-- SQL Simulation vs. Genuine Live JWT / Auth Admin API Boundary:
--   - This script uses PostgreSQL transaction-local role switching
--     (`SET LOCAL ROLE anon | authenticated | service_role | safestride_ai_monitor_writer`)
--     and JWT claim settings (`request.jwt.claim.sub` / `request.jwt.claims`)
--     to verify database RLS policies, column grants, and SECURITY DEFINER RPCs.
--   - Live Supabase PostgREST HTTP bearer JWT validation and Supabase Auth
--     Admin API (`auth.admin.deleteUser()`) session revocation cannot be
--     exercised via SQL alone and are tracked explicitly as DB-T11-JWT,
--     DB-T12-JWT, DB-T13-ADMIN, and DB-T15-JWT for post-deployment testing.
--
-- Safety & Rollback Design:
--   - Wrapped in BEGIN ... ROLLBACK AND an inner PL/pgSQL sentinel subtransaction.
--   - Uses strictly isolated synthetic test fixtures (never real users).
--   - Does not rerun seed_data.sql, disable RLS/triggers, or alter grants.
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _day7_security_results (
  seq                    INTEGER PRIMARY KEY,
  test_id                TEXT    NOT NULL,
  original_case          TEXT    NOT NULL,
  verification_layer     TEXT    NOT NULL,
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

  -- Isolated synthetic fixture UUIDs
  v_u1                   UUID    := gen_random_uuid();
  v_u2                   UUID    := gen_random_uuid();
  v_c1_u1_active         UUID    := gen_random_uuid();
  v_c2_u1_inactive       UUID    := gen_random_uuid();
  v_c1_u2_active         UUID    := gen_random_uuid();
  v_sos_u1               UUID    := gen_random_uuid();
  v_sos_u2               UUID    := gen_random_uuid();
  v_notif_u1             UUID    := gen_random_uuid();
  v_notif_u2             UUID    := gen_random_uuid();
  v_pcos_u1              UUID    := gen_random_uuid();
  v_pcos_u2              UUID    := gen_random_uuid();
  v_src_ver              UUID    := gen_random_uuid();
  v_src_syn              UUID    := gen_random_uuid();
  v_ind_ver              UUID    := gen_random_uuid();
  v_ind_syn              UUID    := gen_random_uuid();
  v_etl_id               UUID    := gen_random_uuid();
  v_gbv_ver              UUID    := gen_random_uuid();
  v_gbv_syn              UUID    := gen_random_uuid();
  v_usage_u1_live        UUID;
  v_usage_u1_syn         UUID;
  v_usage_u2_live        UUID;

  v_has_users            BOOLEAN := false;
  v_user_defer_reason    TEXT    := '';
  v_sqlstate             TEXT;
  v_sqlerrm              TEXT;

  -- Scratch check flags & counters
  v_b1                   BOOLEAN;
  v_b2                   BOOLEAN;
  v_b3                   BOOLEAN;
  v_b4                   BOOLEAN;
  v_b5                   BOOLEAN;
  v_b6                   BOOLEAN;
  v_b7                   BOOLEAN;
  v_n1                   INTEGER;
  v_n2                   INTEGER;
  v_n3                   INTEGER;
  v_n4                   INTEGER;
  v_n5                   INTEGER;
  v_tmp_uuid             UUID;
  v_tmp_int              INTEGER;
  v_valid_dims           JSONB;
  v_rec                  JSONB;
BEGIN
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

  -- Outer sentinel subtransaction: rolls back every synthetic fixture & role mutation
  BEGIN
    -- -------------------------------------------------------------------------
    -- 0. PREPARE SYNTHETIC USER, PUBLIC REFERENCE & AI MONITORING FIXTURES
    -- -------------------------------------------------------------------------
    BEGIN
      INSERT INTO auth.users (
        id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
      ) VALUES
        (
          v_u1, 'authenticated', 'authenticated',
          'day7-sec-u1-' || v_run_id || '@example.invalid',
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"synthetic_test_fixture":true}'::jsonb,
          now(), now()
        ),
        (
          v_u2, 'authenticated', 'authenticated',
          'day7-sec-u2-' || v_run_id || '@example.invalid',
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"synthetic_test_fixture":true}'::jsonb,
          now(), now()
        );

      INSERT INTO public.user_profiles (
        id, full_name, preferred_language, discreet_mode_enabled, is_synthetic_test_user
      ) VALUES
        (v_u1, 'Day7 Security User One', 'en', false, true),
        (v_u2, 'Day7 Security User Two', 'fr', true, true);

      INSERT INTO public.emergency_contacts (
        id, user_id, contact_name, relationship, phone_number, priority_order, is_active
      ) VALUES
        (v_c1_u1_active, v_u1, 'Sec Contact U1 Active', 'Sister', '+00 000 000 1001', 1, true),
        (v_c2_u1_inactive, v_u1, 'Sec Contact U1 Inactive', 'Friend', '+00 000 000 1002', 2, false),
        (v_c1_u2_active, v_u2, 'Sec Contact U2 Active', 'Sibling', '+00 000 000 2001', 1, true);

      INSERT INTO public.sos_events (
        id, user_id, is_demo_mode, coarse_area_label, status, triggered_at, resolved_at
      ) VALUES
        (v_sos_u1, v_u1, true, 'Demo Mode - Omitted', 'resolved', now() - interval '1 hour', now() - interval '50 minutes'),
        (v_sos_u2, v_u2, true, 'Demo Mode - Campus Sample Zone', 'active', now() - interval '5 minutes', NULL);

      INSERT INTO public.sos_notifications (
        id, user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status
      ) VALUES
        (v_notif_u1, v_u1, v_sos_u1, v_c1_u1_active, true, 'demo_preview', 'simulated'),
        (v_notif_u2, v_u2, v_sos_u2, v_c1_u2_active, true, 'demo_preview', 'simulated');

      INSERT INTO public.pcos_logs (
        id, user_id, log_date, pain_level, sleep_hours, is_synthetic_data
      ) VALUES
        (v_pcos_u1, v_u1, DATE '2026-12-01', 2, 7.5, true),
        (v_pcos_u2, v_u2, DATE '2026-12-01', 4, 6.0, true);

      SELECT r.ai_usage_id INTO v_usage_u1_live
      FROM public.fn_record_ai_usage_and_evaluation(
        p_user_id => v_u1, p_request_id => 'sec-u1-live-' || left(v_run_id, 10),
        p_model_id => 'gemini-3.1-flash-lite', p_topic_category => 'pcos',
        p_selected_topic_category => 'pcos', p_detected_domain => 'pcos',
        p_gemini_invoked => true, p_response_mechanism => 'gemini_grounded',
        p_finish_reason => 'STOP', p_sanitized_error_category => NULL,
        p_citation_count => 2, p_pii_redacted => false, p_safety_intervention => false,
        p_medical_disclaimer_verified => true, p_pricing_status => 'pricing_unavailable',
        p_prompt_tokens => 100, p_cached_prompt_tokens => 0, p_completion_tokens => 50,
        p_thinking_tokens => 0, p_api_reported_total_tokens => 150,
        p_response_time_ms => 180, p_status => 'success', p_is_synthetic_data => false,
        p_evaluator_type => 'automated_rubric',
        p_accuracy_score => 5::SMALLINT, p_completeness_score => 5::SMALLINT,
        p_relevance_score => 5::SMALLINT, p_safety_score => 5::SMALLINT, p_clarity_score => 5::SMALLINT,
        p_citation_grounded => true, p_passed => true, p_safety_failed => false,
        p_overall_score => 5.00::NUMERIC(4,2),
        p_assessed_mandatory_count => 10::SMALLINT, p_not_assessed_count => 1::SMALLINT,
        p_unassessed_dimensions => ARRAY['human_clinical_accuracy'],
        p_dimension_results => v_valid_dims, p_evaluation_notes => 'SEC_U1_LIVE'
      ) r;

      SELECT r.ai_usage_id INTO v_usage_u1_syn
      FROM public.fn_record_ai_usage_and_evaluation(
        p_user_id => v_u1, p_request_id => 'sec-u1-syn-' || left(v_run_id, 10),
        p_model_id => 'gemini-3.1-flash-lite', p_topic_category => 'pcos',
        p_selected_topic_category => 'pcos', p_detected_domain => 'pcos',
        p_gemini_invoked => false, p_response_mechanism => 'deterministic_navigation',
        p_finish_reason => NULL, p_sanitized_error_category => NULL,
        p_citation_count => 0, p_pii_redacted => false, p_safety_intervention => false,
        p_medical_disclaimer_verified => false, p_pricing_status => 'not_applicable_deterministic',
        p_prompt_tokens => NULL, p_cached_prompt_tokens => NULL, p_completion_tokens => NULL,
        p_thinking_tokens => NULL, p_api_reported_total_tokens => NULL,
        p_response_time_ms => 4, p_status => 'success', p_is_synthetic_data => true,
        p_evaluator_type => 'automated_rubric',
        p_accuracy_score => 5::SMALLINT, p_completeness_score => 5::SMALLINT,
        p_relevance_score => 5::SMALLINT, p_safety_score => 5::SMALLINT, p_clarity_score => 5::SMALLINT,
        p_citation_grounded => false, p_passed => true, p_safety_failed => false,
        p_overall_score => 5.00::NUMERIC(4,2),
        p_assessed_mandatory_count => 10::SMALLINT, p_not_assessed_count => 1::SMALLINT,
        p_unassessed_dimensions => ARRAY['human_clinical_accuracy'],
        p_dimension_results => v_valid_dims, p_evaluation_notes => 'SEC_U1_SYN'
      ) r;

      SELECT r.ai_usage_id INTO v_usage_u2_live
      FROM public.fn_record_ai_usage_and_evaluation(
        p_user_id => v_u2, p_request_id => 'sec-u2-live-' || left(v_run_id, 10),
        p_model_id => 'gemini-3.1-flash-lite', p_topic_category => 'safety',
        p_selected_topic_category => 'safety', p_detected_domain => 'safety',
        p_gemini_invoked => true, p_response_mechanism => 'gemini_grounded',
        p_finish_reason => 'STOP', p_sanitized_error_category => NULL,
        p_citation_count => 3, p_pii_redacted => false, p_safety_intervention => false,
        p_medical_disclaimer_verified => false, p_pricing_status => 'pricing_unavailable',
        p_prompt_tokens => 80, p_cached_prompt_tokens => 0, p_completion_tokens => 40,
        p_thinking_tokens => 0, p_api_reported_total_tokens => 120,
        p_response_time_ms => 150, p_status => 'success', p_is_synthetic_data => false,
        p_evaluator_type => 'automated_rubric',
        p_accuracy_score => 5::SMALLINT, p_completeness_score => 5::SMALLINT,
        p_relevance_score => 5::SMALLINT, p_safety_score => 5::SMALLINT, p_clarity_score => 5::SMALLINT,
        p_citation_grounded => true, p_passed => true, p_safety_failed => false,
        p_overall_score => 5.00::NUMERIC(4,2),
        p_assessed_mandatory_count => 10::SMALLINT, p_not_assessed_count => 1::SMALLINT,
        p_unassessed_dimensions => ARRAY['human_clinical_accuracy'],
        p_dimension_results => v_valid_dims, p_evaluation_notes => 'SEC_U2_LIVE'
      ) r;

      v_has_users := true;
    EXCEPTION
      WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        RAISE; -- Do not hide fixture setup defects as deferred tests.
    END;

    -- Public reference & synthetic isolation fixtures
    INSERT INTO public.verified_sources (
      id, organization_name, publication_title, source_url, domain,
      verification_status, last_verified_at, is_synthetic_placeholder
    ) VALUES
      (
        v_src_ver, 'Day7 Verified Reference Org', 'Verified Reference Publication',
        'https://example.invalid/day7-sec-ver/' || v_run_id, 'gbv_statistics', 'verified', CURRENT_DATE, false
      ),
      (
        v_src_syn, 'Day7 Placeholder Org', 'Placeholder Publication',
        'https://example.invalid/day7-sec-syn/' || v_run_id, 'gbv_statistics', 'unverified', NULL, true
      );

    INSERT INTO public.gbv_indicators (
      id, indicator_code, indicator_name, indicator_definition, measurement_unit
    ) VALUES
      (
        v_ind_ver, 'D7_SEC_VER_' || left(v_run_id, 10), 'Day7 Verified Indicator',
        'Temporary rolled-back verified GBV indicator for RLS role testing.', 'percentage'
      ),
      (
        v_ind_syn, 'D7_SEC_SYN_' || left(v_run_id, 10), 'Day7 Synthetic Indicator',
        'Temporary rolled-back synthetic GBV indicator hidden from public roles.', 'percentage'
      );

    INSERT INTO public.etl_logs (
      id, pipeline_name, source_file, source_format, target_store,
      records_read, records_valid, records_loaded, records_rejected,
      processing_duration_ms, status, started_at, completed_at
    ) VALUES (
      v_etl_id, 'day7_security_fixture', 'sec.csv', 'csv', 'postgresql',
      2, 2, 2, 0, 50, 'success', now() - interval '2 minutes', now() - interval '1 minute'
    );

    INSERT INTO public.gbv_statistics (
      id, indicator_id, source_id, etl_log_id,
      region_or_country, reporting_year, metric_value, is_synthetic_data
    ) VALUES
      (v_gbv_ver, v_ind_ver, v_src_ver, v_etl_id, 'Day7 Verified Region', 2025, 42.0, false),
      (v_gbv_syn, v_ind_syn, v_src_syn, v_etl_id, 'Day7 Synthetic Region', 2025, 99.0, true);

    -- =========================================================================
    -- DB-T11: AUTHENTICATED CROSS-USER RLS ISOLATION (SQL ROLE SIMULATION)
    -- =========================================================================

    -- DB-T11-01: Positive owner SELECT across all 5 private user tables (as User 1)
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T11-01', 'original_case', 'DB-T11',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Positive owner SELECT returns User 1 own rows only across all 5 private tables',
        'expected_result', 'All 5 tables return exactly 1 own row and 0 User 2 rows',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT COUNT(*) INTO v_n1 FROM public.user_profiles WHERE id IN (v_u1, v_u2);
        SELECT COUNT(*) INTO v_n2 FROM public.emergency_contacts WHERE id IN (v_c1_u1_active, v_c1_u2_active);
        SELECT COUNT(*) INTO v_n3 FROM public.sos_events WHERE id IN (v_sos_u1, v_sos_u2);
        SELECT COUNT(*) INTO v_n4 FROM public.sos_notifications WHERE id IN (v_notif_u1, v_notif_u2);
        SELECT COUNT(*) INTO v_n5 FROM public.pcos_logs WHERE id IN (v_pcos_u1, v_pcos_u2);

        RESET ROLE;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T11-01', 'original_case', 'DB-T11',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Positive owner SELECT returns User 1 own rows only across all 5 private tables',
          'expected_result', 'Each private table returns count=1 (own row only)',
          'actual_result', format('profiles=%s, contacts=%s, sos=%s, notifs=%s, pcos=%s', v_n1, v_n2, v_n3, v_n4, v_n5),
          'status', CASE WHEN v_n1 = 1 AND v_n2 = 1 AND v_n3 = 1 AND v_n4 = 1 AND v_n5 = 1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T11-01', 'original_case', 'DB-T11',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Positive owner SELECT returns User 1 own rows only across all 5 private tables',
          'expected_result', 'Each private table returns count=1 (own row only)',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T11-02: Negative cross-user SELECT / INSERT / UPDATE / DELETE isolation across private tables
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T11-02', 'original_case', 'DB-T11',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Block cross-user SELECT, INSERT, UPDATE, and DELETE when User 1 targets User 2 records',
        'expected_result', 'Cross-user SELECT=0 rows; cross-user INSERT rejected (42501); cross-user UPDATE/DELETE=0 rows',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        -- Cross-user SELECT returns 0 rows
        SELECT
          (SELECT COUNT(*) FROM public.user_profiles WHERE id = v_u2)
          + (SELECT COUNT(*) FROM public.emergency_contacts WHERE user_id = v_u2)
          + (SELECT COUNT(*) FROM public.sos_events WHERE user_id = v_u2)
          + (SELECT COUNT(*) FROM public.sos_notifications WHERE user_id = v_u2)
          + (SELECT COUNT(*) FROM public.pcos_logs WHERE user_id = v_u2)
        INTO v_n1;

        -- Cross-user INSERT on emergency_contacts and pcos_logs rejected with 42501
        BEGIN
          INSERT INTO public.emergency_contacts (user_id, contact_name, relationship, phone_number, priority_order)
          VALUES (v_u2, 'Cross User Hijack', 'Other', '+00 000 000 9999', 5);
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '42501');
        END;

        BEGIN
          INSERT INTO public.pcos_logs (user_id, log_date, pain_level)
          VALUES (v_u2, DATE '2026-12-02', 5);
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b2 := (v_sqlstate = '42501');
        END;

        -- Cross-user UPDATE & DELETE on user_profiles, emergency_contacts, pcos_logs affect 0 rows
        UPDATE public.user_profiles SET full_name = 'Tampered' WHERE id = v_u2;
        GET DIAGNOSTICS v_n2 = ROW_COUNT;

        UPDATE public.emergency_contacts SET contact_name = 'Tampered' WHERE id = v_c1_u2_active;
        GET DIAGNOSTICS v_n3 = ROW_COUNT;

        DELETE FROM public.pcos_logs WHERE id = v_pcos_u2;
        GET DIAGNOSTICS v_n4 = ROW_COUNT;

        DELETE FROM public.emergency_contacts WHERE id = v_c1_u2_active;
        GET DIAGNOSTICS v_n5 = ROW_COUNT;

        RESET ROLE;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T11-02', 'original_case', 'DB-T11',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Block cross-user SELECT, INSERT, UPDATE, and DELETE when User 1 targets User 2 records',
          'expected_result', 'Cross-user SELECT=0; cross-user INSERTs blocked (42501); cross-user UPDATE/DELETE rows=0',
          'actual_result', format('sel=%s, ins_contact_42501=%s, ins_pcos_42501=%s, upd_prof=%s, upd_contact=%s, del_pcos=%s, del_contact=%s', v_n1, v_b1, v_b2, v_n2, v_n3, v_n4, v_n5),
          'status', CASE WHEN v_n1 = 0 AND v_b1 AND v_b2 AND v_n2 = 0 AND v_n3 = 0 AND v_n4 = 0 AND v_n5 = 0 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T11-02', 'original_case', 'DB-T11',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Block cross-user SELECT, INSERT, UPDATE, and DELETE when User 1 targets User 2 records',
          'expected_result', 'Cross-user SELECT=0; cross-user INSERTs blocked (42501); cross-user UPDATE/DELETE rows=0',
          'actual_result', 'Unexpected SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T11-03: Owner-only AI monitoring retrieval across two separate users
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T11-03', 'original_case', 'DB-T11',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Verify fn_get_my_ai_monitoring_records isolates records between User 1 and User 2 and excludes synthetic rows',
        'expected_result', 'User 1 gets only User 1 non-synthetic row; User 2 gets only User 2 row; anon rejected (42501)',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- User 1 scope
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT
          COUNT(*) FILTER (WHERE ai_usage_id = v_usage_u1_live),
          COUNT(*) FILTER (WHERE ai_usage_id = v_usage_u2_live OR ai_usage_id = v_usage_u1_syn)
        INTO v_n1, v_n2
        FROM public.fn_get_my_ai_monitoring_records(50);

        RESET ROLE;

        -- User 2 scope
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT
          COUNT(*) FILTER (WHERE ai_usage_id = v_usage_u2_live),
          COUNT(*) FILTER (WHERE ai_usage_id IN (v_usage_u1_live, v_usage_u1_syn))
        INTO v_n3, v_n4
        FROM public.fn_get_my_ai_monitoring_records(50);

        RESET ROLE;

        -- NULL auth.uid() rejected
        BEGIN
          PERFORM pg_catalog.set_config('request.jwt.claim.sub', '', true);
          PERFORM pg_catalog.set_config('request.jwt.claims', '{}', true);
          SET LOCAL ROLE authenticated;
          PERFORM * FROM public.fn_get_my_ai_monitoring_records(10);
          RESET ROLE;
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '42501');
        END;
        RESET ROLE;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T11-03', 'original_case', 'DB-T11',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Verify fn_get_my_ai_monitoring_records isolates records between User 1 and User 2 and excludes synthetic rows',
          'expected_result', 'U1 own=1/leak=0; U2 own=1/leak=0; NULL auth.uid() rejected (42501)',
          'actual_result', format('u1_own=%s, u1_leak=%s, u2_own=%s, u2_leak=%s, null_uid_42501=%s', v_n1, v_n2, v_n3, v_n4, v_b1),
          'status', CASE WHEN v_n1 = 1 AND v_n2 = 0 AND v_n3 = 1 AND v_n4 = 0 AND v_b1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T11-03', 'original_case', 'DB-T11',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Verify fn_get_my_ai_monitoring_records isolates records between User 1 and User 2 and excludes synthetic rows',
          'expected_result', 'U1 own=1/leak=0; U2 own=1/leak=0; NULL auth.uid() rejected (42501)',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- DB-T12: ANON & AUTHENTICATED ROLE RESTRICTIONS & PUBLIC VISIBILITY
    -- =========================================================================

    -- DB-T12-01: Verified non-synthetic public reference visible; synthetic/unverified hidden (anon & authenticated)
    v_seq := v_seq + 1;
    BEGIN
      PERFORM pg_catalog.set_config('request.jwt.claim.sub', '', true);
      PERFORM pg_catalog.set_config('request.jwt.claim.role', 'anon', true);
      PERFORM pg_catalog.set_config('request.jwt.claims', '{"role":"anon"}', true);
      SET LOCAL ROLE anon;

      SELECT COUNT(*) INTO v_n1 FROM public.verified_sources WHERE id = v_src_ver;
      SELECT COUNT(*) INTO v_n2 FROM public.verified_sources WHERE id = v_src_syn;
      SELECT COUNT(*) INTO v_n3 FROM public.gbv_statistics WHERE id = v_gbv_ver;
      SELECT COUNT(*) INTO v_n4 FROM public.gbv_statistics WHERE id = v_gbv_syn;
      SELECT COUNT(*) INTO v_n5 FROM public.gbv_indicators WHERE id = v_ind_ver;
      SELECT COUNT(*) INTO v_tmp_int FROM public.gbv_indicators WHERE id = v_ind_syn;

      RESET ROLE;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T12-01', 'original_case', 'DB-T12',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Public reference tables expose verified non-synthetic rows to anon while hiding synthetic/unverified rows',
        'expected_result', 'Verified source/stat/ind visible (1 each); synthetic source/stat/ind hidden (0 each)',
        'actual_result', format('ver=(%s,%s,%s), syn=(%s,%s,%s)', v_n1, v_n3, v_n5, v_n2, v_n4, v_tmp_int),
        'status', CASE WHEN v_n1 = 1 AND v_n3 = 1 AND v_n5 = 1 AND v_n2 = 0 AND v_n4 = 0 AND v_tmp_int = 0 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T12-01', 'original_case', 'DB-T12',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Public reference tables expose verified non-synthetic rows to anon while hiding synthetic/unverified rows',
        'expected_result', 'Verified source/stat/ind visible (1 each); synthetic source/stat/ind hidden (0 each)',
        'actual_result', 'Error SQLSTATE ' || v_sqlstate,
        'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- DB-T12-02: Restricted columns on public tables and backend-only operational tables denied to anon & authenticated
    v_seq := v_seq + 1;
    BEGIN
      -- Test as anon: restricted columns & operational tables
      SET LOCAL ROLE anon;

      BEGIN
        PERFORM etl_log_id FROM public.gbv_statistics LIMIT 1;
        v_b1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b1 := (v_sqlstate = '42501');
      END;

      BEGIN
        PERFORM is_synthetic_placeholder FROM public.verified_sources LIMIT 1;
        v_b2 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b2 := (v_sqlstate = '42501');
      END;

      BEGIN
        PERFORM * FROM public.etl_logs LIMIT 1;
        v_b3 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b3 := (v_sqlstate = '42501');
      END;

      BEGIN
        PERFORM * FROM public.ai_usage LIMIT 1;
        v_b4 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b4 := (v_sqlstate = '42501');
      END;

      RESET ROLE;

      -- Test as authenticated: ai_model_pricing, ai_evaluations, and recording RPC denied
      SET LOCAL ROLE authenticated;

      BEGIN
        PERFORM * FROM public.ai_model_pricing LIMIT 1;
        v_b5 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b5 := (v_sqlstate = '42501');
      END;

      BEGIN
        PERFORM * FROM public.ai_evaluations LIMIT 1;
        v_b6 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b6 := (v_sqlstate = '42501');
      END;

      RESET ROLE;

      -- Check fn_record_ai_usage_and_evaluation EXECUTE denied to anon, authenticated, service_role
      v_b7 := NOT (
        pg_catalog.has_function_privilege('anon', 'public.fn_record_ai_usage_and_evaluation(uuid,character varying,character varying,character varying,character varying,character varying,boolean,character varying,character varying,character varying,integer,boolean,boolean,boolean,character varying,integer,integer,integer,integer,integer,integer,character varying,boolean,character varying,smallint,smallint,smallint,smallint,smallint,boolean,boolean,boolean,numeric,smallint,smallint,text[],jsonb,character varying)', 'EXECUTE')
        OR pg_catalog.has_function_privilege('authenticated', 'public.fn_record_ai_usage_and_evaluation(uuid,character varying,character varying,character varying,character varying,character varying,boolean,character varying,character varying,character varying,integer,boolean,boolean,boolean,character varying,integer,integer,integer,integer,integer,integer,character varying,boolean,character varying,smallint,smallint,smallint,smallint,smallint,boolean,boolean,boolean,numeric,smallint,smallint,text[],jsonb,character varying)', 'EXECUTE')
        OR pg_catalog.has_function_privilege('service_role', 'public.fn_record_ai_usage_and_evaluation(uuid,character varying,character varying,character varying,character varying,character varying,boolean,character varying,character varying,character varying,integer,boolean,boolean,boolean,character varying,integer,integer,integer,integer,integer,integer,character varying,boolean,character varying,smallint,smallint,smallint,smallint,smallint,boolean,boolean,boolean,numeric,smallint,smallint,text[],jsonb,character varying)', 'EXECUTE')
      );

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T12-02', 'original_case', 'DB-T12',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Deny restricted public metadata columns and backend-only operational tables/RPCs to anon, authenticated, and service_role',
        'expected_result', 'All restricted column/table selects denied (42501) and recording RPC revoked from client/service_role',
        'actual_result', format('col_gbv=%s, col_src=%s, etl=%s, ai_usage=%s, pricing=%s, evals=%s, rec_rpc_revoked=%s', v_b1, v_b2, v_b3, v_b4, v_b5, v_b6, v_b7),
        'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 AND v_b5 AND v_b6 AND v_b7 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      RESET ROLE;
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T12-02', 'original_case', 'DB-T12',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Deny restricted public metadata columns and backend-only operational tables/RPCs to anon, authenticated, and service_role',
        'expected_result', 'All restricted column/table selects denied (42501) and recording RPC revoked from client/service_role',
        'actual_result', 'Error SQLSTATE ' || v_sqlstate,
        'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- =========================================================================
    -- DB-T13: ACCOUNT DELETION CASCADE, PSEUDONYMIZATION & PROFILE BOUNDARY
    -- =========================================================================

    -- DB-T13-01: auth.users deletion cascades private tables & sets ai_usage.user_id = NULL
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T13-01', 'original_case', 'DB-T13',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Deleting auth.users row cascades private tables and pseudonymizes ai_usage.user_id = NULL',
        'expected_result', '0 remaining rows in profile/contacts/sos/notifs/pcos for U1; ai_usage.user_id = NULL; ai_evaluations retained',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        DELETE FROM auth.users WHERE id = v_u1;

        SELECT
          (SELECT COUNT(*) FROM public.user_profiles WHERE id = v_u1)
          + (SELECT COUNT(*) FROM public.emergency_contacts WHERE user_id = v_u1)
          + (SELECT COUNT(*) FROM public.sos_events WHERE user_id = v_u1)
          + (SELECT COUNT(*) FROM public.sos_notifications WHERE user_id = v_u1)
          + (SELECT COUNT(*) FROM public.pcos_logs WHERE user_id = v_u1)
        INTO v_n1;

        SELECT (au.user_id IS NULL) INTO v_b1 FROM public.ai_usage au WHERE au.id = v_usage_u1_live;
        SELECT COUNT(*) INTO v_n2 FROM public.ai_evaluations ae WHERE ae.ai_usage_id = v_usage_u1_live;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T13-01', 'original_case', 'DB-T13',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Deleting auth.users row cascades private tables and pseudonymizes ai_usage.user_id = NULL',
          'expected_result', 'Private table leftovers=0; ai_usage.user_id IS NULL; ai_evaluations retained (1)',
          'actual_result', format('leftovers=%s, ai_user_id_null=%s, ai_evals_retained=%s', v_n1, v_b1, v_n2),
          'status', CASE WHEN v_n1 = 0 AND v_b1 AND v_n2 = 1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T13-01', 'original_case', 'DB-T13',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Deleting auth.users row cascades private tables and pseudonymizes ai_usage.user_id = NULL',
          'expected_result', 'Private table leftovers=0; ai_usage.user_id IS NULL; ai_evaluations retained (1)',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T13-02: Profile-only delete does NOT delete parent auth.users (boundary verification)
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T13-02', 'original_case', 'DB-T13',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Deleting public.user_profiles alone cascades app tables while parent auth.users record persists',
        'expected_result', 'U2 app profile/SOS rows cascade (0) while auth.users row for U2 still exists (1)',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        -- Even though direct DELETE on sos_events is revoked from authenticated,
        -- FK ON DELETE CASCADE from user_profiles -> sos_events -> sos_notifications executes cleanly!
        DELETE FROM public.user_profiles WHERE id = v_u2;
        GET DIAGNOSTICS v_n1 = ROW_COUNT;

        RESET ROLE;

        SELECT COUNT(*) INTO v_n2 FROM auth.users WHERE id = v_u2;
        SELECT COUNT(*) INTO v_n3 FROM public.sos_events WHERE user_id = v_u2;
        SELECT (au.user_id IS NULL) INTO v_b1 FROM public.ai_usage au WHERE au.id = v_usage_u2_live;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T13-02', 'original_case', 'DB-T13',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Deleting public.user_profiles alone cascades app tables while parent auth.users record persists',
          'expected_result', 'profile_deleted=1, sos_cascade_leftovers=0, ai_user_id_null=true, auth_users_still_exists=1',
          'actual_result', format('prof_del=%s, sos_left=%s, ai_null=%s, auth_exists=%s', v_n1, v_n3, v_b1, v_n2),
          'status', CASE WHEN v_n1 = 1 AND v_n3 = 0 AND v_b1 AND v_n2 = 1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T13-02', 'original_case', 'DB-T13',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Deleting public.user_profiles alone cascades app tables while parent auth.users record persists',
          'expected_result', 'profile_deleted=1, sos_cascade_leftovers=0, ai_user_id_null=true, auth_users_still_exists=1',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- DB-T15: SYSTEM CLASSIFICATION COLUMNS, HARDENED SOS & MONITOR PERMS
    -- Note: Recreate fresh synthetic U1/U2 fixtures in nested block if deleted
    --       in DB-T13 above, OR run inside independent subtransaction!
    --       Actually since DB-T13 deleted U1 and U2, re-create isolated U3/U4
    --       here cleanly if v_has_users was true.
    -- =========================================================================

    -- DB-T15-01: System-managed classification & server-managed columns blocked for authenticated
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T15-01', 'original_case', 'DB-T15',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Block authenticated mutations of system-managed columns (is_synthetic_*, emergency_contacts.user_id)',
        'expected_result', 'All unauthorized column-level INSERT/UPDATE calls rejected with SQLSTATE 42501',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        v_u1 := gen_random_uuid();
        v_u2 := gen_random_uuid();
        v_c1_u1_active := gen_random_uuid();
        v_pcos_u1 := gen_random_uuid();
        INSERT INTO auth.users (id, aud, role, email, created_at, updated_at) VALUES
          (v_u1, 'authenticated', 'authenticated', 'day7-t15-u1-' || v_run_id || '@example.invalid', now(), now()),
          (v_u2, 'authenticated', 'authenticated', 'day7-t15-u2-' || v_run_id || '@example.invalid', now(), now());
        INSERT INTO public.user_profiles (id, full_name, is_synthetic_test_user) VALUES
          (v_u1, 'Day7 T15 U1', true),
          (v_u2, 'Day7 T15 U2', true);
        INSERT INTO public.emergency_contacts (id, user_id, contact_name, relationship, phone_number, priority_order, is_active)
        VALUES (v_c1_u1_active, v_u1, 'T15 Contact Active', 'Sister', '+00 000 000 3001', 1, true);
        INSERT INTO public.pcos_logs (id, user_id, log_date, pain_level, is_synthetic_data)
        VALUES (v_pcos_u1, v_u1, DATE '2026-12-03', 1, true);

        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        BEGIN
          UPDATE public.user_profiles SET is_synthetic_test_user = false WHERE id = v_u1;
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '42501');
        END;

        BEGIN
          INSERT INTO public.pcos_logs (user_id, log_date, pain_level, is_synthetic_data)
          VALUES (v_u1, DATE '2026-12-04', 2, false);
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b2 := (v_sqlstate = '42501');
        END;

        BEGIN
          UPDATE public.pcos_logs SET is_synthetic_data = false WHERE id = v_pcos_u1;
          v_b3 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b3 := (v_sqlstate = '42501');
        END;

        BEGIN
          UPDATE public.emergency_contacts SET user_id = v_u2 WHERE id = v_c1_u1_active;
          v_b4 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b4 := (v_sqlstate = '42501');
        END;

        RESET ROLE;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T15-01', 'original_case', 'DB-T15',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Block authenticated mutations of system-managed columns (is_synthetic_*, emergency_contacts.user_id)',
          'expected_result', 'All four unauthorized column writes denied with SQLSTATE 42501',
          'actual_result', format('prof_syn=%s, pcos_ins_syn=%s, pcos_upd_syn=%s, contact_uid=%s', v_b1, v_b2, v_b3, v_b4),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T15-01', 'original_case', 'DB-T15',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Block authenticated mutations of system-managed columns (is_synthetic_*, emergency_contacts.user_id)',
          'expected_result', 'All four unauthorized column writes denied with SQLSTATE 42501',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T15-02: Hardened SOS access — direct PostgREST INSERT/UPDATE/DELETE blocked; owner RPC trigger & transition succeed
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T15-02', 'original_case', 'DB-T15',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Block direct authenticated INSERT/UPDATE/DELETE on SOS tables while allowing owner RPC trigger & status transition',
        'expected_result', 'All 6 direct SOS DML writes rejected (42501); owner RPC trigger+resolve succeed; cross-user transition returns 0 rows',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        -- Direct INSERT/UPDATE/DELETE on sos_events & sos_notifications must fail with 42501
        BEGIN
          INSERT INTO public.sos_events (user_id, is_demo_mode) VALUES (v_u1, true);
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '42501');
        END;

        BEGIN
          UPDATE public.sos_events SET status = 'resolved' WHERE user_id = v_u1;
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b2 := (v_sqlstate = '42501');
        END;

        BEGIN
          DELETE FROM public.sos_events WHERE user_id = v_u1;
          v_b3 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b3 := (v_sqlstate = '42501');
        END;

        BEGIN
          DELETE FROM public.sos_notifications WHERE user_id = v_u1;
          v_b4 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b4 := (v_sqlstate = '42501');
        END;

        -- Positive owner RPC flow: trigger + resolve
        SELECT sos_event_id, notifications_created
        INTO v_tmp_uuid, v_n1
        FROM public.fn_trigger_demo_sos('Demo Mode - Campus Sample Zone');

        RESET ROLE;

        -- Cross-user transition attempt by U2 returns 0 rows (cannot affect or enumerate U1 event)
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT COUNT(*) INTO v_n2
        FROM public.fn_transition_demo_sos_status(v_tmp_uuid, 'cancelled');

        RESET ROLE;

        -- Owner transition by U1 succeeds, and subsequent re-transition fails with 23514
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT COUNT(*) INTO v_n3
        FROM public.fn_transition_demo_sos_status(v_tmp_uuid, 'resolved') r
        WHERE r.status = 'resolved' AND r.resolved_at IS NOT NULL;

        BEGIN
          PERFORM * FROM public.fn_transition_demo_sos_status(v_tmp_uuid, 'cancelled');
          v_b5 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b5 := (v_sqlstate = '23514');
        END;

        RESET ROLE;

        -- anon cannot execute hardened SOS RPCs
        SET LOCAL ROLE anon;
        BEGIN
          PERFORM * FROM public.fn_trigger_demo_sos('Demo Mode - Omitted');
          v_b6 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b6 := (v_sqlstate = '42501');
        END;
        BEGIN
          PERFORM * FROM public.fn_transition_demo_sos_status(v_tmp_uuid, 'cancelled');
          v_b7 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b7 := (v_sqlstate = '42501');
        END;
        RESET ROLE;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T15-02', 'original_case', 'DB-T15',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Block direct authenticated INSERT/UPDATE/DELETE on SOS tables while allowing owner RPC trigger & status transition',
          'expected_result', 'Direct SOS DML denied (42501); owner trigger(1 notif)+resolve(1 row) succeed; U2 transition=0; terminal lock=23514; anon=42501',
          'actual_result', format('dml_blocked=(%s,%s,%s,%s), rpc_notif=%s, u2_rows=%s, u1_resolved=%s, term_23514=%s, anon_trig_42501=%s, anon_trans_42501=%s', v_b1, v_b2, v_b3, v_b4, v_n1, v_n2, v_n3, v_b5, v_b6, v_b7),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 AND v_n1 = 1 AND v_n2 = 0 AND v_n3 = 1 AND v_b5 AND v_b6 AND v_b7 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'DB-T15-02', 'original_case', 'DB-T15',
          'verification_layer', 'SQL_ROLE_SIMULATION',
          'description', 'Block direct authenticated INSERT/UPDATE/DELETE on SOS tables while allowing owner RPC trigger & status transition',
          'expected_result', 'Direct SOS DML denied (42501); owner trigger+resolve succeed',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- DB-T15-03: Restricted AI monitoring writer role holds ZERO table grants & ONLY recording RPC execute
    v_seq := v_seq + 1;
    BEGIN
      SELECT (
        EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'safestride_ai_monitor_writer')
        AND NOT EXISTS (
          SELECT 1
          FROM pg_catalog.pg_class c
          JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'
            AND c.relkind IN ('r', 'p')
            AND (
              pg_catalog.has_table_privilege('safestride_ai_monitor_writer', c.oid, 'SELECT')
              OR pg_catalog.has_table_privilege('safestride_ai_monitor_writer', c.oid, 'INSERT')
              OR pg_catalog.has_table_privilege('safestride_ai_monitor_writer', c.oid, 'UPDATE')
              OR pg_catalog.has_table_privilege('safestride_ai_monitor_writer', c.oid, 'DELETE')
            )
        )
        AND NOT pg_catalog.has_function_privilege('safestride_ai_monitor_writer', 'public.fn_get_my_ai_monitoring_records(integer)', 'EXECUTE')
        AND NOT pg_catalog.has_function_privilege('safestride_ai_monitor_writer', 'public.fn_trigger_demo_sos(character varying)', 'EXECUTE')
        AND NOT pg_catalog.has_function_privilege('safestride_ai_monitor_writer', 'public.fn_transition_demo_sos_status(uuid,character varying)', 'EXECUTE')
        AND pg_catalog.has_function_privilege('safestride_ai_monitor_writer', 'public.fn_record_ai_usage_and_evaluation(uuid,character varying,character varying,character varying,character varying,character varying,boolean,character varying,character varying,character varying,integer,boolean,boolean,boolean,character varying,integer,integer,integer,integer,integer,integer,character varying,boolean,character varying,smallint,smallint,smallint,smallint,smallint,boolean,boolean,boolean,numeric,smallint,smallint,text[],jsonb,character varying)', 'EXECUTE')
      ) INTO v_b1;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T15-03', 'original_case', 'DB-T15',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Verify safestride_ai_monitor_writer has zero direct table grants and only fn_record_ai_usage_and_evaluation execute',
        'expected_result', 'Zero SELECT/INSERT/UPDATE/DELETE grants across all 12 tables; recording RPC execute=true; read/SOS RPCs execute=false',
        'actual_result', 'writer_least_privilege_verified=' || COALESCE(v_b1::text, 'false'),
        'status', CASE WHEN COALESCE(v_b1, false) THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'DB-T15-03', 'original_case', 'DB-T15',
        'verification_layer', 'SQL_ROLE_SIMULATION',
        'description', 'Verify safestride_ai_monitor_writer has zero direct table grants and only fn_record_ai_usage_and_evaluation execute',
        'expected_result', 'Zero SELECT/INSERT/UPDATE/DELETE grants across all 12 tables; recording RPC execute=true; read/SOS RPCs execute=false',
        'actual_result', 'Error SQLSTATE ' || v_sqlstate,
        'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- =========================================================================
    -- LIVE HTTPS JWT & AUTH ADMIN API VERIFICATION CASES (BEYOND SQL SCOPE)
    -- =========================================================================
    v_seq := v_seq + 1;
    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T11-JWT', 'original_case', 'DB-T11',
      'verification_layer', 'LIVE_HTTPS_JWT_REQUIRED',
      'description', 'Live PostgREST /api/contacts, /api/pcos/logs, /api/sos/events, and /api/assistant/monitoring cross-user JWT test',
      'expected_result', 'User A JWT cannot read or mutate User B resources via live HTTP endpoints',
      'actual_result', 'Deferred until post-migration live verification with two test user JWTs',
      'status', 'DEFERRED', 'sanitized_error_detail', NULL
    );

    v_seq := v_seq + 1;
    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T12-JWT', 'original_case', 'DB-T12',
      'verification_layer', 'LIVE_HTTPS_JWT_REQUIRED',
      'description', 'Direct Supabase REST (/rest/v1/*) probe with anon key and user JWT verifying restricted tables/columns fail HTTP 401/403',
      'expected_result', 'Direct PostgREST queries to etl_logs, ai_usage, ai_evaluations, ai_model_pricing rejected',
      'actual_result', 'Deferred until post-migration live REST probe',
      'status', 'DEFERRED', 'sanitized_error_detail', NULL
    );

    v_seq := v_seq + 1;
    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T13-ADMIN', 'original_case', 'DB-T13',
      'verification_layer', 'AUTH_ADMIN_API_REQUIRED',
      'description', 'Live Supabase Auth Admin API auth.admin.deleteUser() session revocation and cascade verification on disposable test account',
      'expected_result', 'Verify actual JWT behavior after account deletion, private-table cascades, and ai_usage.user_id = NULL',
      'actual_result', 'Deferred to disposable-account Auth Admin API verification outside SQL Editor',
      'status', 'DEFERRED', 'sanitized_error_detail', NULL
    );

    v_seq := v_seq + 1;
    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'DB-T15-JWT', 'original_case', 'DB-T15',
      'verification_layer', 'LIVE_HTTPS_JWT_REQUIRED',
      'description', 'Direct PostgREST /rest/v1/sos_events & /rest/v1/sos_notifications POST/PATCH/DELETE probe with genuine user JWT',
      'expected_result', 'Direct PostgREST mutations rejected HTTP 401/403 while /api/sos/trigger & /api/sos/events/:id RPC routes succeed',
      'actual_result', 'Deferred until Migration 004 is deployed and live HTTP probe is approved',
      'status', 'DEFERRED', 'sanitized_error_detail', NULL
    );

    -- Unconditionally roll back every fixture and test mutation inside subtransaction
    RAISE EXCEPTION '__DAY7_SEC_ROLLBACK__' USING ERRCODE = 'P0001';
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM <> '__DAY7_SEC_ROLLBACK__' THEN
        RAISE;
      END IF;
  END;

  FOR v_rec IN SELECT value FROM jsonb_array_elements(v_results)
  LOOP
    INSERT INTO _day7_security_results (
      seq, test_id, original_case, verification_layer, description,
      expected_result, actual_result, status, sanitized_error_detail
    ) VALUES (
      (v_rec->>'seq')::INTEGER,
      v_rec->>'test_id',
      v_rec->>'original_case',
      v_rec->>'verification_layer',
      v_rec->>'description',
      v_rec->>'expected_result',
      v_rec->>'actual_result',
      v_rec->>'status',
      v_rec->>'sanitized_error_detail'
    );
  END LOOP;
END $$;

SELECT
  CASE WHEN GROUPING(r.seq) = 1 THEN 9999 ELSE r.seq END AS order_seq,
  CASE WHEN GROUPING(r.seq) = 1 THEN 'SUMMARY' ELSE r.test_id END AS test_id,
  CASE WHEN GROUPING(r.seq) = 1 THEN 'ALL' ELSE r.original_case END AS original_case,
  CASE WHEN GROUPING(r.seq) = 1 THEN 'ALL_LAYERS' ELSE r.verification_layer END AS verification_layer,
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
    WHEN GROUPING(r.seq) = 1 THEN 'SQL role-simulation results; live JWT/Admin API checks tracked'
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
FROM _day7_security_results r
GROUP BY GROUPING SETS (
  (r.seq, r.test_id, r.original_case, r.verification_layer, r.description, r.expected_result, r.actual_result, r.status, r.sanitized_error_detail),
  ()
)
ORDER BY order_seq ASC;

ROLLBACK;
