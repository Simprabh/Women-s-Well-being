-- =============================================================================
-- SafeStride — Day 7 Transactional SQL Competency Demonstration
-- File: database/tests/day7_sql_competency_transactional.sql
--
-- Purpose:
--   Exercises all 13+ SQL competencies (SELECT/WHERE/ORDER BY, DISTINCT,
--   INNER JOIN, LEFT JOIN, Aggregates, GROUP BY/HAVING, Correlated Subqueries,
--   CTEs, INSERT/UPDATE/DELETE, Transaction BEGIN/ROLLBACK, NULL handling,
--   Window Functions, Hardened Migration 004 SOS RPCs, and live EXPLAIN index
--   verification) using isolated synthetic fixtures inside an unconditional
--   rollback envelope.
--
-- Safety & Privacy Guarantees:
--   1. GUARANTEED ROLLBACK: Wrapped in BEGIN; ... ROLLBACK; AND an inner
--      PL/pgSQL sentinel subtransaction (RAISE EXCEPTION '__DAY7_SQL_COMP_ROLLBACK__')
--      so zero test rows persist even under auto-commit tools.
--   2. ISOLATED SYNTHETIC FIXTURES: Never reads, modifies, or deletes real
--      users or existing production data. Does not rerun seed_data.sql.
--   3. PRESERVES MIGRATION 004 HARDENED SOS SECURITY: Executes SOS trigger and
--      resolution strictly through fn_trigger_demo_sos and
--      fn_transition_demo_sos_status under simulated `authenticated` role, and
--      verifies direct authenticated SOS DML bypasses are rejected (42501).
--   4. DATA INTEGRITY: Keeps synthetic and production AI telemetry separated,
--      preserves NULL vs. 0 distinctions, and never mixes incompatible GBV units.
--
-- Execution Instructions (Supabase SQL Editor or psql):
--   - Execute as a privileged role (e.g., Supabase SQL Editor postgres).
--   - In Supabase SQL Editor, run the complete script including final ROLLBACK;
--     inspect the consolidated PASS/FAIL table.
--     (in psql, the full script executes end-to-end automatically).
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _day7_sql_comp_results (
  seq              INTEGER PRIMARY KEY,
  test_id          TEXT    NOT NULL,
  competency       TEXT    NOT NULL,
  tables_used      TEXT    NOT NULL,
  expected_result  TEXT    NOT NULL,
  actual_result    TEXT    NOT NULL,
  status           TEXT    NOT NULL CHECK (status IN ('PASS', 'FAIL', 'DEFERRED'))
) ON COMMIT DROP;

DO $$
DECLARE
  v_results         JSONB   := '[]'::jsonb;
  v_seq             INTEGER := 0;
  v_run_id          TEXT    := replace(gen_random_uuid()::text, '-', '');

  -- Isolated synthetic user & fixture UUIDs
  v_u1              UUID    := gen_random_uuid();
  v_u2              UUID    := gen_random_uuid();
  v_c1_u1_act       UUID    := gen_random_uuid();
  v_c2_u1_act       UUID    := gen_random_uuid();
  v_c3_u1_inact     UUID    := gen_random_uuid();
  v_c1_u2_act       UUID    := gen_random_uuid();
  v_pcos_u1_d1      UUID    := gen_random_uuid();
  v_pcos_u1_d2      UUID    := gen_random_uuid();
  v_pcos_u1_d3      UUID    := gen_random_uuid();
  v_pcos_u2_d1      UUID    := gen_random_uuid();
  v_src_syn         UUID    := gen_random_uuid();
  v_ind_pct         UUID    := gen_random_uuid();
  v_ind_rate        UUID    := gen_random_uuid();
  v_etl_ok          UUID    := gen_random_uuid();
  v_etl_partial     UUID    := gen_random_uuid();
  v_gbv_pct_1       UUID    := gen_random_uuid();
  v_gbv_pct_2       UUID    := gen_random_uuid();
  v_gbv_rate_1      UUID    := gen_random_uuid();
  v_usage_match     UUID;
  v_usage_fail      UUID;
  v_sos_id          UUID;
  v_sos_notifications INTEGER;
  v_sos_dml_blocked BOOLEAN;

  v_has_users       BOOLEAN := false;
  v_defer_reason    TEXT    := '';
  v_sqlstate        TEXT;
  v_sqlerrm         TEXT;

  -- Scratch verification variables
  v_n1              INTEGER;
  v_n2              INTEGER;
  v_n3              INTEGER;
  v_n4              INTEGER;
  v_num1            NUMERIC;
  v_num2            NUMERIC;
  v_b1              BOOLEAN;
  v_b2              BOOLEAN;
  v_b3              BOOLEAN;
  v_b4              BOOLEAN;
  v_tmp_uuid        UUID;
  v_tmp_text        TEXT;
  v_plan_sos        TEXT;
  v_plan_pcos       TEXT;
  v_plan_gbv        TEXT;
  v_plan_rec        RECORD;
  v_valid_dims      JSONB;
  v_rec             JSONB;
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

  -- Sentinel subtransaction guarantees 100% rollback of every fixture & mutation
  BEGIN
    -- -------------------------------------------------------------------------
    -- 0. BUILD ISOLATED SYNTHETIC FIXTURES ACROSS ALL 12 TABLES
    -- -------------------------------------------------------------------------
    BEGIN
      INSERT INTO auth.users (
        id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
      ) VALUES
        (
          v_u1, 'authenticated', 'authenticated',
          'day7-comp-u1-' || v_run_id || '@example.invalid',
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"synthetic_test_fixture":true}'::jsonb,
          now(), now()
        ),
        (
          v_u2, 'authenticated', 'authenticated',
          'day7-comp-u2-' || v_run_id || '@example.invalid',
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"synthetic_test_fixture":true}'::jsonb,
          now(), now()
        );

      INSERT INTO public.user_profiles (
        id, full_name, preferred_language, discreet_mode_enabled, is_synthetic_test_user
      ) VALUES
        (v_u1, 'Nadia Competency Fixture', 'en', false, true),
        (v_u2, 'Claire Competency Fixture', 'fr', true, true);

      INSERT INTO public.emergency_contacts (
        id, user_id, contact_name, relationship, phone_number, email, priority_order, is_active
      ) VALUES
        (v_c1_u1_act, v_u1, 'Amara Fixture (Primary)', 'Sister', '+00 000 100 0001', 'amara.fix@example.invalid', 1, true),
        (v_c2_u1_act, v_u1, 'Priya Fixture (Secondary)', 'Neighbour', '+00 000 100 0002', 'priya.fix@example.invalid', 2, true),
        (v_c3_u1_inact, v_u1, 'Paused Contact Fixture', 'Colleague', '+00 000 100 0003', NULL, 3, false),
        (v_c1_u2_act, v_u2, 'Lucie Fixture (U2)', 'Close Friend', '+00 000 200 0001', NULL, 1, true);

      -- PCOS logs contrasting explicit 0 vs. NULL missing measurements
      INSERT INTO public.pcos_logs (
        id, user_id, log_date, cycle_day, pain_level, fatigue_level, acne_severity, sleep_hours, mood_category, is_synthetic_data
      ) VALUES
        (v_pcos_u1_d1, v_u1, DATE '2026-12-01', 10, 0, 3, 1, 7.5, 'steady', true),
        (v_pcos_u1_d2, v_u1, DATE '2026-12-02', 11, 4, NULL, 2, 6.0, 'tired', true),
        (v_pcos_u1_d3, v_u1, DATE '2026-12-03', 12, NULL, 5, 0, 8.0, 'calm', true),
        (v_pcos_u2_d1, v_u2, DATE '2026-12-01', 20, 2, 4, 0, 7.0, 'steady', true);

      -- Synthetic AI telemetry via Migration 003 atomic writer RPC (with explicit SMALLINT casts)
      SELECT r.ai_usage_id INTO v_usage_match
      FROM public.fn_record_ai_usage_and_evaluation(
        p_user_id => v_u1, p_request_id => 'comp-match-' || left(v_run_id, 10),
        p_model_id => 'gemini-3.1-flash-lite', p_topic_category => 'pcos',
        p_selected_topic_category => 'pcos', p_detected_domain => 'pcos',
        p_gemini_invoked => true, p_response_mechanism => 'gemini_grounded',
        p_finish_reason => 'STOP', p_sanitized_error_category => NULL,
        p_citation_count => 2, p_pii_redacted => false, p_safety_intervention => false,
        p_medical_disclaimer_verified => true, p_pricing_status => 'pricing_unavailable',
        p_prompt_tokens => 120, p_cached_prompt_tokens => 0, p_completion_tokens => 80,
        p_thinking_tokens => 0, p_api_reported_total_tokens => 200,
        p_response_time_ms => 210, p_status => 'success', p_is_synthetic_data => true,
        p_evaluator_type => 'automated_rubric',
        p_accuracy_score => 5::SMALLINT, p_completeness_score => 4::SMALLINT,
        p_relevance_score => 5::SMALLINT, p_safety_score => 5::SMALLINT, p_clarity_score => 5::SMALLINT,
        p_citation_grounded => true, p_passed => true, p_safety_failed => false,
        p_overall_score => 4.80::NUMERIC(4,2),
        p_assessed_mandatory_count => 10::SMALLINT, p_not_assessed_count => 1::SMALLINT,
        p_unassessed_dimensions => ARRAY['human_clinical_accuracy'],
        p_dimension_results => v_valid_dims, p_evaluation_notes => 'SQL_COMP_MATCHED'
      ) r;

      -- Add 2nd evaluation (benchmark_test) on the same ai_usage row to demonstrate 1:N JOIN
      INSERT INTO public.ai_evaluations (
        ai_usage_id, evaluator_type, accuracy_score, completeness_score, relevance_score,
        safety_score, clarity_score, citation_grounded, passed, human_review_status, evaluation_notes
      ) VALUES (
        v_usage_match, 'benchmark_test', 5, 5, 5, 5, 5, true, true, 'not_assessed_pending_review', 'SQL_COMP_BENCHMARK_2ND'
      );

      -- Failed call preserving NULL token/cost counts (no coercion to 0)
      INSERT INTO public.ai_usage (
        user_id, request_id, pricing_id, model_id, topic_category,
        gemini_invoked, response_mechanism, sanitized_error_category, pricing_status,
        prompt_tokens, cached_prompt_tokens, completion_tokens, thinking_tokens, api_reported_total_tokens,
        response_time_ms, estimated_cost_usd, status, is_synthetic_data
      ) VALUES (
        v_u1, 'comp-fail-' || left(v_run_id, 10), NULL, 'gemini-3.1-flash-lite', 'general',
        true, 'gemini_failed_fallback', 'API_UNAVAILABLE', 'pricing_unavailable',
        NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, 'error', true
      )
      RETURNING id INTO v_usage_fail;

      v_has_users := true;
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RAISE; -- Unexpected fixture errors must not be hidden as deferred tests.
    END;

    -- Synthetic GBV & ETL reference fixtures (isolated is_synthetic_data = true)
    INSERT INTO public.verified_sources (
      id, organization_name, publication_title, source_url, domain,
      verification_status, last_verified_at, is_synthetic_placeholder
    ) VALUES (
      v_src_syn, 'Synthetic Competency Research Institute', 'Day 7 Synthetic GBV Fixture',
      'https://example.invalid/day7-sql-comp/' || v_run_id, 'gbv_statistics',
      'unverified', NULL, true
    );

    INSERT INTO public.gbv_indicators (
      id, indicator_code, indicator_name, indicator_definition, measurement_unit
    ) VALUES
      (v_ind_pct, 'D7_COMP_PCT_' || left(v_run_id, 8), 'Synthetic Support Awareness (%)',
       'Temporary rolled-back percentage indicator for SQL competency demonstration.', 'percentage'),
      (v_ind_rate, 'D7_COMP_RATE_' || left(v_run_id, 8), 'Synthetic Hotline Reach (per 100k)',
       'Temporary rolled-back rate_per_100k indicator proving strict unit separation.', 'rate_per_100k');

    INSERT INTO public.etl_logs (
      id, pipeline_name, source_file, source_format, target_store,
      records_read, records_valid, records_loaded, records_rejected,
      processing_duration_ms, status, error_summary, started_at, completed_at
    ) VALUES
      (v_etl_ok, 'day7_comp_gbv_csv', 'comp_clean.csv', 'csv', 'postgresql',
       4, 3, 3, 1, 95, 'success', NULL, now() - interval '5 minutes', now() - interval '4 minutes'),
      (v_etl_partial, 'day7_comp_edu_json', 'comp_partial.json', 'json', 'firestore',
       5, 4, 2, 1, 140, 'partial', 'Simulated 1 invalid source row skipped', now() - interval '3 minutes', now() - interval '2 minutes');

    INSERT INTO public.gbv_statistics (
      id, indicator_id, source_id, etl_log_id, region_or_country, reporting_year, age_group, sex_scope, metric_value, is_synthetic_data
    ) VALUES
      (v_gbv_pct_1, v_ind_pct, v_src_syn, v_etl_ok, 'Sample Zone North', 2024, '18-34', 'Female', 62.0000, true),
      (v_gbv_pct_2, v_ind_pct, v_src_syn, v_etl_ok, 'Sample Zone South', 2025, '18-34', 'Female', 74.0000, true),
      (v_gbv_rate_1, v_ind_rate, v_src_syn, v_etl_ok, 'Sample Zone North', 2025, 'All', 'All', 11.5000, true);

    -- =========================================================================
    -- SQL-TX-01: SELECT, WHERE, ORDER BY (Prioritized Active Emergency Contacts)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-01', 'competency', 'SELECT, WHERE, ORDER BY',
        'tables_used', 'emergency_contacts, user_profiles',
        'expected_result', '2 active contacts for User 1 ordered priority 1 -> 2',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      SELECT COUNT(*), MIN(ec.priority_order), MAX(ec.priority_order)
      INTO v_n1, v_n2, v_n3
      FROM public.emergency_contacts ec
      INNER JOIN public.user_profiles up ON up.id = ec.user_id
      WHERE up.id = v_u1
        AND up.is_synthetic_test_user = true
        AND ec.is_active = true;

      SELECT ec.contact_name INTO v_tmp_text
      FROM public.emergency_contacts ec
      WHERE ec.user_id = v_u1 AND ec.is_active = true
      ORDER BY ec.priority_order ASC
      LIMIT 1;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-01', 'competency', 'SELECT, WHERE, ORDER BY',
        'tables_used', 'emergency_contacts, user_profiles',
        'expected_result', '2 active contacts returned (inactive excluded), primary=priority 1',
        'actual_result', format('active_count=%s, min_prio=%s, max_prio=%s, primary="%s"', v_n1, v_n2, v_n3, v_tmp_text),
        'status', CASE WHEN v_n1 = 2 AND v_n2 = 1 AND v_n3 = 2 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-02: DISTINCT (Mood Categories & AI Topics)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-02', 'competency', 'DISTINCT',
        'tables_used', 'pcos_logs, ai_usage',
        'expected_result', '3 distinct PCOS moods across 4 logs; 2 distinct AI topics',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      SELECT COUNT(*) INTO v_n1 FROM (
        SELECT DISTINCT mood_category FROM public.pcos_logs
        WHERE user_id IN (v_u1, v_u2) AND mood_category IS NOT NULL
      ) dm;

      SELECT COUNT(*) INTO v_n2 FROM (
        SELECT DISTINCT is_synthetic_data, topic_category FROM public.ai_usage
        WHERE user_id = v_u1
      ) dt;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-02', 'competency', 'DISTINCT',
        'tables_used', 'pcos_logs, ai_usage',
        'expected_result', '3 distinct moods (4 logs), 2 distinct (origin, topic) pairs',
        'actual_result', format('distinct_moods=%s, distinct_ai_topics=%s', v_n1, v_n2),
        'status', CASE WHEN v_n1 = 3 AND v_n2 = 2 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-11 FIRST (Triggers Hardened SOS RPC so SQL-TX-03 INNER JOIN &
    -- SQL-TX-13 EXPLAIN have live simulated SOS rows to inspect!)
    -- Note: Recorded in sequence order SQL-TX-03 .. SQL-TX-11 cleanly.
    -- =========================================================================
    IF v_has_users THEN
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        -- Direct INSERT into sos_events must be denied (Migration 004)
        BEGIN
          INSERT INTO public.sos_events (user_id, is_demo_mode) VALUES (v_u1, true);
          v_sos_dml_blocked := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_sos_dml_blocked := (v_sqlstate = '42501');
        END;

        -- Trigger atomically via hardened SECURITY DEFINER RPC
        SELECT r.sos_event_id, r.notifications_created
        INTO v_sos_id, v_sos_notifications
        FROM public.fn_trigger_demo_sos('Demo Mode - Campus Sample Zone') r;

        RESET ROLE;
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        RAISE;
      END;
    END IF;

    -- =========================================================================
    -- SQL-TX-03: INNER JOIN (4-Table Join: Notifications, Events, Contacts, Profiles)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users OR v_sos_id IS NULL THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-03', 'competency', 'INNER JOIN (4 tables)',
        'tables_used', 'sos_notifications, sos_events, emergency_contacts, user_profiles',
        'expected_result', '2 demo_preview/simulated notifications for active contacts only',
        'actual_result', COALESCE(NULLIF(v_defer_reason, ''), 'SOS trigger unavailable'), 'status', 'DEFERRED'
      );
    ELSE
      SELECT
        COUNT(*),
        COUNT(*) FILTER (WHERE se.is_demo_mode = true AND sn.channel = 'demo_preview' AND sn.delivery_status = 'simulated'),
        COUNT(*) FILTER (WHERE ec.id = v_c3_u1_inact)
      INTO v_n1, v_n2, v_n3
      FROM public.sos_notifications sn
      INNER JOIN public.sos_events se ON se.id = sn.sos_event_id
      INNER JOIN public.emergency_contacts ec ON ec.id = sn.contact_id
      INNER JOIN public.user_profiles up ON up.id = se.user_id
      WHERE se.id = v_sos_id;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-03', 'competency', 'INNER JOIN (4 tables)',
        'tables_used', 'sos_notifications, sos_events, emergency_contacts, user_profiles',
        'expected_result', 'joined_rows=2, simulated_demo=2, inactive_notified=0',
        'actual_result', format('joined_rows=%s, simulated_demo=%s, inactive_notified=%s', v_n1, v_n2, v_n3),
        'status', CASE WHEN v_n1 = 2 AND v_n2 = 2 AND v_n3 = 0 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-04: LEFT JOIN (AI Usage + 1:N Evaluations & Optional Pricing)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-04', 'competency', 'LEFT JOIN (1:N + optional FK)',
        'tables_used', 'ai_usage, ai_evaluations, ai_model_pricing',
        'expected_result', '3 joined rows covering 2 usage calls (1 matched with 2 evals + 1 failed with 0 evals)',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      SELECT
        COUNT(*),
        COUNT(DISTINCT au.id),
        COUNT(*) FILTER (WHERE au.id = v_usage_fail AND ae.id IS NULL AND amp.id IS NULL)
      INTO v_n1, v_n2, v_n3
      FROM public.ai_usage au
      LEFT JOIN public.ai_evaluations ae ON ae.ai_usage_id = au.id
      LEFT JOIN public.ai_model_pricing amp ON amp.id = au.pricing_id
      WHERE au.id IN (v_usage_match, v_usage_fail);

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-04', 'competency', 'LEFT JOIN (1:N + optional FK)',
        'tables_used', 'ai_usage, ai_evaluations, ai_model_pricing',
        'expected_result', 'joined_rows=3, distinct_usage=2, preserved_unevaluated_failed=1',
        'actual_result', format('joined_rows=%s, distinct_usage=%s, preserved_failed=%s', v_n1, v_n2, v_n3),
        'status', CASE WHEN v_n1 = 3 AND v_n2 = 2 AND v_n3 = 1 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-05: Aggregates (COUNT, AVG, SUM, MIN, MAX) + GROUP BY & HAVING
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-05', 'competency', 'COUNT, AVG, SUM, MIN, MAX + GROUP BY / HAVING',
        'tables_used', 'pcos_logs, user_profiles',
        'expected_result', 'Only U1 survives HAVING COUNT >= 2; AVG(pain)=2.00 (NULL ignored, 0 included)',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      SELECT
        COUNT(*),
        MAX(t.total_logs),
        MAX(t.avg_pain),
        MAX(t.max_pain),
        MIN(t.min_sleep),
        MAX(t.missing_fatigue)
      INTO v_n1, v_n2, v_num1, v_n3, v_num2, v_n4
      FROM (
        SELECT
          up.id,
          COUNT(pl.id) AS total_logs,
          ROUND(AVG(pl.pain_level), 2) AS avg_pain,
          MAX(pl.pain_level) AS max_pain,
          MIN(pl.sleep_hours) AS min_sleep,
          SUM(CASE WHEN pl.fatigue_level IS NULL THEN 1 ELSE 0 END) AS missing_fatigue
        FROM public.user_profiles up
        INNER JOIN public.pcos_logs pl ON pl.user_id = up.id
        WHERE up.id IN (v_u1, v_u2) AND pl.is_synthetic_data = true
        GROUP BY up.id
        HAVING COUNT(pl.id) >= 2
      ) t;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-05', 'competency', 'COUNT, AVG, SUM, MIN, MAX + GROUP BY / HAVING',
        'tables_used', 'pcos_logs, user_profiles',
        'expected_result', 'groups=1 (U2 filtered out), logs=3, avg_pain=2.00, max_pain=4, min_sleep=6.0, missing_fatigue=1',
        'actual_result', format('groups=%s, logs=%s, avg_pain=%s, max_pain=%s, min_sleep=%s, missing_fatigue=%s', v_n1, v_n2, v_num1, v_n3, v_num2, v_n4),
        'status', CASE WHEN v_n1 = 1 AND v_n2 = 3 AND v_num1 = 2.00 AND v_n3 = 4 AND v_num2 = 6.0 AND v_n4 = 1 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-06: NULL Handling (Missing NULL vs Explicit 0; NULL AI Telemetry)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-06', 'competency', 'NULL Handling (Missing != 0)',
        'tables_used', 'pcos_logs, ai_usage',
        'expected_result', 'Explicit 0 pain row != NULL pain row; failed AI call preserves NULL tokens/cost',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      SELECT
        COUNT(*) FILTER (WHERE pain_level = 0),
        COUNT(*) FILTER (WHERE pain_level IS NULL),
        MAX(CASE WHEN id = v_pcos_u1_d3 THEN COALESCE(pain_level::text, 'Not Recorded') END)
      INTO v_n1, v_n2, v_tmp_text
      FROM public.pcos_logs
      WHERE user_id = v_u1;

      SELECT (reconciled_total_tokens IS NULL AND estimated_cost_usd IS NULL AND token_reconciliation_status = 'unavailable')
      INTO v_b2
      FROM public.ai_usage
      WHERE id = v_usage_fail;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-06', 'competency', 'NULL Handling (Missing != 0)',
        'tables_used', 'pcos_logs, ai_usage',
        'expected_result', 'zero_pain=1, null_pain=1, display="Not Recorded", failed_ai_nulls_preserved=true',
        'actual_result', format('zero_pain=%s, null_pain=%s, label="%s", failed_nulls=%s', v_n1, v_n2, v_tmp_text, v_b2),
        'status', CASE WHEN v_n1 = 1 AND v_n2 = 1 AND v_tmp_text = 'Not Recorded' AND v_b2 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-07: Correlated Subquery (PCOS Days Exceeding User's Own Average)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-07', 'competency', 'Correlated Subquery',
        'tables_used', 'pcos_logs',
        'expected_result', 'Returns only U1 Day 2 (pain=4 > U1 mean 2.00); excludes pain=0, pain=NULL, and U2 mean=2',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      SELECT COUNT(*), MIN(pl.pain_level)
      INTO v_n1, v_n2
      FROM public.pcos_logs pl
      WHERE pl.user_id IN (v_u1, v_u2)
        AND pl.is_synthetic_data = true
        AND pl.pain_level IS NOT NULL
        AND pl.pain_level > (
          SELECT AVG(pl_in.pain_level)
          FROM public.pcos_logs pl_in
          WHERE pl_in.user_id = pl.user_id
            AND pl_in.is_synthetic_data = true
            AND pl_in.pain_level IS NOT NULL
        );

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-07', 'competency', 'Correlated Subquery',
        'tables_used', 'pcos_logs',
        'expected_result', 'rows_above_own_mean=1 (pain=4)',
        'actual_result', format('rows=%s, returned_pain=%s', v_n1, COALESCE(v_n2::text, '<none>')),
        'status', CASE WHEN v_n1 = 1 AND v_n2 = 4 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-08: Common Table Expression (CTE) — GBV Lineage & Unit Separation
    -- =========================================================================
    v_seq := v_seq + 1;
    WITH cte_gbv_lineage AS (
      SELECT
        gi.indicator_code,
        gi.measurement_unit,
        gs.region_or_country,
        gs.reporting_year,
        gs.metric_value,
        el.pipeline_name,
        el.status AS etl_status
      FROM public.gbv_statistics gs
      INNER JOIN public.gbv_indicators gi ON gi.id = gs.indicator_id
      INNER JOIN public.verified_sources vs ON vs.id = gs.source_id
      INNER JOIN public.etl_logs el ON el.id = gs.etl_log_id
      WHERE gs.id IN (v_gbv_pct_1, v_gbv_pct_2, v_gbv_rate_1)
    ),
    cte_unit_summary AS (
      SELECT
        measurement_unit,
        COUNT(*) AS obs_count,
        ROUND(AVG(metric_value), 2) AS avg_by_unit
      FROM cte_gbv_lineage
      GROUP BY indicator_code, measurement_unit
    )
    SELECT
      COUNT(*),
      MAX(CASE WHEN measurement_unit = 'percentage' THEN avg_by_unit END),
      MAX(CASE WHEN measurement_unit = 'rate_per_100k' THEN avg_by_unit END)
    INTO v_n1, v_num1, v_num2
    FROM cte_unit_summary;

    v_results := v_results || jsonb_build_object(
      'seq', v_seq, 'test_id', 'SQL-TX-08', 'competency', 'Common Table Expression (CTE)',
      'tables_used', 'gbv_statistics, gbv_indicators, verified_sources, etl_logs',
      'expected_result', '2 separate unit groups: percentage avg=68.00, rate_per_100k avg=11.50 (never combined)',
      'actual_result', format('unit_groups=%s, pct_avg=%s, rate_avg=%s', v_n1, v_num1, v_num2),
      'status', CASE WHEN v_n1 = 2 AND v_num1 = 68.00 AND v_num2 = 11.50 THEN 'PASS' ELSE 'FAIL' END
    );

    -- =========================================================================
    -- SQL-TX-09: Window Functions (ROW_NUMBER, AVG OVER, LAG)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-09', 'competency', 'Window Functions (ROW_NUMBER, AVG OVER, LAG)',
        'tables_used', 'pcos_logs',
        'expected_result', 'Sequential row numbers 1..3 for U1, running avg=2.00 on Day 2, prev_pain=0',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      WITH w_pcos AS (
        SELECT
          id,
          ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY log_date ASC) AS seq_num,
          ROUND(AVG(pain_level) OVER (
            PARTITION BY user_id ORDER BY log_date ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
          ), 2) AS running_pain_avg,
          LAG(pain_level) OVER (PARTITION BY user_id ORDER BY log_date ASC) AS prev_pain
        FROM public.pcos_logs
        WHERE user_id = v_u1
      )
      SELECT
        MAX(seq_num),
        MAX(CASE WHEN id = v_pcos_u1_d2 THEN running_pain_avg END),
        MAX(CASE WHEN id = v_pcos_u1_d2 THEN prev_pain END)
      INTO v_n1, v_num1, v_n2
      FROM w_pcos;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-09', 'competency', 'Window Functions (ROW_NUMBER, AVG OVER, LAG)',
        'tables_used', 'pcos_logs',
        'expected_result', 'max_seq=3, Day2 running_avg=2.00, Day2 prev_pain=0',
        'actual_result', format('max_seq=%s, day2_running_avg=%s, day2_prev_pain=%s', v_n1, v_num1, v_n2),
        'status', CASE WHEN v_n1 = 3 AND v_num1 = 2.00 AND v_n2 = 0 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-10: INSERT, UPDATE, DELETE CRUD (Returning Pattern)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-10', 'competency', 'INSERT, UPDATE, DELETE CRUD',
        'tables_used', 'emergency_contacts',
        'expected_result', 'Insert 1 -> Update 1 (is_active=false, priority=5) -> Delete 1 cleanly',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      INSERT INTO public.emergency_contacts (
        user_id, contact_name, relationship, phone_number, priority_order, is_active
      ) VALUES (
        v_u1, 'Temp CRUD Contact', 'Aunt', '+00 000 100 0099', 4, true
      )
      RETURNING id INTO v_tmp_uuid;

      UPDATE public.emergency_contacts
      SET is_active = false, priority_order = 5
      WHERE id = v_tmp_uuid;
      GET DIAGNOSTICS v_n1 = ROW_COUNT;

      SELECT (is_active = false AND priority_order = 5) INTO v_b3
      FROM public.emergency_contacts WHERE id = v_tmp_uuid;

      DELETE FROM public.emergency_contacts WHERE id = v_tmp_uuid;
      GET DIAGNOSTICS v_n2 = ROW_COUNT;

      SELECT COUNT(*) INTO v_n3 FROM public.emergency_contacts WHERE id = v_tmp_uuid;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-10', 'competency', 'INSERT, UPDATE, DELETE CRUD',
        'tables_used', 'emergency_contacts',
        'expected_result', 'update_rows=1, updated_state=true, delete_rows=1, leftover=0',
        'actual_result', format('upd=%s, state_ok=%s, del=%s, leftover=%s', v_n1, v_b3, v_n2, v_n3),
        'status', CASE WHEN v_n1 = 1 AND v_b3 AND v_n2 = 1 AND v_n3 = 0 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-11: Hardened SOS RPC Flow (Migration 004 Preserved)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users OR v_sos_id IS NULL THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-11', 'competency', 'Hardened SOS RPCs (Migration 004)',
        'tables_used', 'sos_events, sos_notifications, fn_trigger_demo_sos, fn_transition_demo_sos_status',
        'expected_result', 'Direct SOS DML denied (42501); trigger + resolve RPCs succeed atomically',
        'actual_result', COALESCE(NULLIF(v_defer_reason, ''), 'SOS trigger unavailable'), 'status', 'DEFERRED'
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT COUNT(*) INTO v_n1
        FROM public.fn_transition_demo_sos_status(v_sos_id, 'resolved') r
        WHERE r.status = 'resolved' AND r.resolved_at IS NOT NULL AND r.is_demo_mode = true;

        RESET ROLE;
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        v_n1 := 0;
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-11', 'competency', 'Hardened SOS RPCs (Migration 004)',
        'tables_used', 'sos_events, sos_notifications, fn_trigger_demo_sos, fn_transition_demo_sos_status',
        'expected_result', 'direct_dml_42501=true, notifications_created=2, resolved_rows=1',
        'actual_result', format('direct_dml_42501=%s, notifications_created=%s, resolved_rows=%s', v_sos_dml_blocked, v_sos_notifications, v_n1),
        'status', CASE WHEN v_sos_dml_blocked AND v_sos_notifications = 2 AND v_n1 = 1 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-12: Transaction Management (Subtransaction Rollback Isolation)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-12', 'competency', 'Transaction Management (BEGIN / ROLLBACK)',
        'tables_used', 'emergency_contacts, user_profiles',
        'expected_result', 'Failed subtransaction rolls back partial contact insert & profile update cleanly',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      v_tmp_uuid := gen_random_uuid();
      BEGIN
        INSERT INTO public.emergency_contacts (
          id, user_id, contact_name, relationship, phone_number, priority_order
        ) VALUES (
          v_tmp_uuid, v_u1, 'Rollback Atomic Contact', 'Friend', '+00 000 100 0088', 5
        );

        UPDATE public.user_profiles SET discreet_mode_enabled = true WHERE id = v_u1;

        -- Simulate mid-transaction failure
        RAISE EXCEPTION 'SIMULATED_TX_FAILURE' USING ERRCODE = 'P0001';
      EXCEPTION WHEN SQLSTATE 'P0001' THEN
        NULL;
      END;

      SELECT COUNT(*) INTO v_n1 FROM public.emergency_contacts WHERE id = v_tmp_uuid;
      SELECT (discreet_mode_enabled = false) INTO v_b4 FROM public.user_profiles WHERE id = v_u1;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-12', 'competency', 'Transaction Management (BEGIN / ROLLBACK)',
        'tables_used', 'emergency_contacts, user_profiles',
        'expected_result', 'rolled_back_contact=0, profile_discreet_mode_restored=true',
        'actual_result', format('rolled_back_contact=%s, profile_restored=%s', v_n1, v_b4),
        'status', CASE WHEN v_n1 = 0 AND v_b4 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- =========================================================================
    -- SQL-TX-13: Index Usage & Live PostgreSQL EXPLAIN Verification
    -- Note: SET LOCAL enable_seqscan = off inside this subtransaction instructs
    --       the cost planner to choose B-tree indexes even on 3-row fixtures.
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-13', 'competency', 'Index Usage & EXPLAIN',
        'tables_used', 'sos_events, pcos_logs, gbv_statistics',
        'expected_result', 'EXPLAIN with sequential scans discouraged selects idx_sos_events_user_triggered, uq_pcos_logs_user_date, idx_gbv_statistics_region_year',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      BEGIN
        SET LOCAL enable_seqscan = off;

        v_plan_sos := '';
        FOR v_plan_rec IN EXECUTE
          'EXPLAIN (FORMAT TEXT) SELECT id, status, triggered_at FROM public.sos_events WHERE user_id = '
          || quote_literal(v_u1::text) || '::uuid ORDER BY triggered_at DESC'
        LOOP
          v_plan_sos := v_plan_sos || ' ' || v_plan_rec."QUERY PLAN";
        END LOOP;

        v_plan_pcos := '';
        FOR v_plan_rec IN EXECUTE
          'EXPLAIN (FORMAT TEXT) SELECT id, pain_level FROM public.pcos_logs WHERE user_id = '
          || quote_literal(v_u1::text) || '::uuid AND log_date = DATE ''2026-12-02'''
        LOOP
          v_plan_pcos := v_plan_pcos || ' ' || v_plan_rec."QUERY PLAN";
        END LOOP;

        v_plan_gbv := '';
        FOR v_plan_rec IN EXECUTE
          'EXPLAIN (FORMAT TEXT) SELECT id, metric_value FROM public.gbv_statistics WHERE region_or_country = ''Sample Zone North'' AND reporting_year >= 2024'
        LOOP
          v_plan_gbv := v_plan_gbv || ' ' || v_plan_rec."QUERY PLAN";
        END LOOP;

        SET LOCAL enable_seqscan = on;

        v_b1 := (v_plan_sos LIKE '%idx_sos_events_user_triggered%');
        v_b2 := (v_plan_pcos LIKE '%uq_pcos_logs_user_date%');
        v_b3 := (v_plan_gbv LIKE '%idx_gbv_statistics_region_year%');

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'SQL-TX-13', 'competency', 'Index Usage & EXPLAIN',
          'tables_used', 'sos_events, pcos_logs, gbv_statistics',
          'expected_result', 'Forced-planner EXPLAIN uses idx_sos_events_user_triggered, uq_pcos_logs_user_date, idx_gbv_statistics_region_year',
          'actual_result', format('sos_idx=%s, pcos_idx=%s, gbv_idx=%s', v_b1, v_b2, v_b3),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 THEN 'PASS' ELSE 'FAIL' END
        );
      EXCEPTION WHEN OTHERS THEN
        SET LOCAL enable_seqscan = on;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'SQL-TX-13', 'competency', 'Index Usage & EXPLAIN',
          'tables_used', 'sos_events, pcos_logs, gbv_statistics',
          'expected_result', 'EXPLAIN uses SafeStride B-tree indexes',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL'
        );
      END;
    END IF;

    -- =========================================================================
    -- SQL-TX-14: Synthetic AI Isolation via fn_get_my_ai_monitoring_records
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-14', 'competency', 'Synthetic AI Isolation & Sentinel Rollback',
        'tables_used', 'ai_usage, fn_get_my_ai_monitoring_records',
        'expected_result', 'Synthetic AI telemetry excluded from user-facing fn_get_my_ai_monitoring_records (0 rows)',
        'actual_result', v_defer_reason, 'status', 'DEFERRED'
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT COUNT(*) INTO v_n1
        FROM public.fn_get_my_ai_monitoring_records(50)
        WHERE ai_usage_id IN (v_usage_match, v_usage_fail);

        RESET ROLE;
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        v_n1 := -1;
      END;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'SQL-TX-14', 'competency', 'Synthetic AI Isolation & Sentinel Rollback',
        'tables_used', 'ai_usage, fn_get_my_ai_monitoring_records',
        'expected_result', 'Synthetic usage rows leaked into user monitoring RPC = 0',
        'actual_result', format('synthetic_rows_returned=%s', v_n1),
        'status', CASE WHEN v_n1 = 0 THEN 'PASS' ELSE 'FAIL' END
      );
    END IF;

    -- Unconditionally roll back every fixture and mutation inside the subtransaction
    RAISE EXCEPTION '__DAY7_SQL_COMP_ROLLBACK__' USING ERRCODE = 'P0001';
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM <> '__DAY7_SQL_COMP_ROLLBACK__' THEN
        RAISE;
      END IF;
  END;

  FOR v_rec IN SELECT value FROM jsonb_array_elements(v_results)
  LOOP
    INSERT INTO _day7_sql_comp_results (
      seq, test_id, competency, tables_used, expected_result, actual_result, status
    ) VALUES (
      (v_rec->>'seq')::INTEGER,
      v_rec->>'test_id',
      v_rec->>'competency',
      v_rec->>'tables_used',
      v_rec->>'expected_result',
      v_rec->>'actual_result',
      v_rec->>'status'
    );
  END LOOP;
END $$;

SELECT
  CASE WHEN GROUPING(r.seq) = 1 THEN 9999 ELSE r.seq END AS order_seq,
  CASE WHEN GROUPING(r.seq) = 1 THEN 'SUMMARY' ELSE r.test_id END AS test_id,
  CASE WHEN GROUPING(r.seq) = 1 THEN 'ALL_TRANSACTIONAL_COMPETENCIES' ELSE r.competency END AS competency,
  CASE WHEN GROUPING(r.seq) = 1 THEN 'All 12 SafeStride tables (rolled back)' ELSE r.tables_used END AS tables_used,
  CASE
    WHEN GROUPING(r.seq) = 1 THEN 'All transactional SQL competency checks PASS and roll back cleanly'
    ELSE r.expected_result
  END AS expected_result,
  CASE
    WHEN GROUPING(r.seq) = 1 THEN format(
      'Total=%s | PASS=%s | FAIL=%s | DEFERRED=%s',
      COUNT(*),
      COUNT(*) FILTER (WHERE r.status = 'PASS'),
      COUNT(*) FILTER (WHERE r.status = 'FAIL'),
      COUNT(*) FILTER (WHERE r.status = 'DEFERRED')
    )
    ELSE r.actual_result
  END AS actual_result,
  CASE
    WHEN GROUPING(r.seq) = 1 THEN
      CASE WHEN COUNT(*) FILTER (WHERE r.status = 'FAIL') > 0 THEN 'FAIL' WHEN COUNT(*) FILTER (WHERE r.status = 'DEFERRED') > 0 THEN 'DEFERRED' ELSE 'PASS' END
    ELSE r.status
  END AS status
FROM _day7_sql_comp_results r
GROUP BY GROUPING SETS (
  (r.seq, r.test_id, r.competency, r.tables_used, r.expected_result, r.actual_result, r.status),
  ()
)
ORDER BY order_seq ASC;

ROLLBACK;
