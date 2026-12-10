-- =============================================================================
-- SafeStride — Prompt 33 Live Location Tracking Database & Security Test Suite
-- File: database/tests/day9_location_tracking_tests.sql
--
-- Purpose:
--   Verifies all 18 Prompt 33/33A live location tracking database, integrity,
--   privacy, privilege, lifecycle, SOS cascade, and retention requirements
--   (LT-T01 .. LT-T18) against database/migrations/005_live_location_tracking.sql
--   on top of the existing SafeStride baseline (schema.sql + security_policies.sql
--   + Migrations 001, 003, 004).
--
-- Execution Status Note:
--   - Created/updated for manual DBA review and execution in Supabase SQL Editor
--     or psql AFTER applying 005_live_location_tracking.sql.
--   - Has NOT been executed automatically against the live Supabase database.
--
-- Safety & Rollback Design:
--   1. READ-ONLY PERSISTENT EFFECT: Wrapped in BEGIN ... ROLLBACK AND an inner
--      PL/pgSQL sentinel subtransaction so all synthetic fixtures and test mutations
--      roll back unconditionally.
--   2. ISOLATED SYNTHETIC FIXTURES: Uses transaction-local synthetic users,
--      fictional contact numbers, synthetic WGS84 coordinates, and synthetic
--      SHA-256 hex hashes (never real users, real phones, or real sharing tokens).
--   3. NO STRUCTURAL OR PERMISSION MUTATIONS: Does not disable RLS, triggers, or
--      constraints; uses SET LOCAL ROLE with transaction-local JWT claims.
--
-- Execution Instructions (Supabase SQL Editor or psql):
--   - Execute as privileged SQL Editor role (postgres) after Migration 005.
--   - In psql: runs end-to-end and rolls back cleanly at the trailing ROLLBACK;.
--   - In Supabase SQL Editor: run from BEGIN; through the final SELECT query to
--     view results, then run ROLLBACK;.
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _day9_location_test_results (
  seq                    INTEGER PRIMARY KEY,
  test_id                TEXT    NOT NULL,
  description            TEXT    NOT NULL,
  expected_result        TEXT    NOT NULL,
  actual_result          TEXT    NOT NULL,
  status                 TEXT    NOT NULL CHECK (status IN ('PASS', 'FAIL', 'DEFERRED')),
  sanitized_error_detail TEXT    NULL
) ON COMMIT DROP;

DO $$
DECLARE
  v_results            JSONB   := '[]'::jsonb;
  v_seq                INTEGER := 0;
  v_run_id             TEXT    := replace(gen_random_uuid()::text, '-', '');

  -- Synthetic fixture identifiers
  v_u1                 UUID    := gen_random_uuid();
  v_u2                 UUID    := gen_random_uuid();
  v_u1_contact_active  UUID    := gen_random_uuid();
  v_u1_contact_off     UUID    := gen_random_uuid();
  v_u2_contact_active  UUID    := gen_random_uuid();
  v_sos_u1_active      UUID    := gen_random_uuid();
  v_sos_u2_active      UUID    := gen_random_uuid();
  v_sos_u1_resolved    UUID    := gen_random_uuid();
  v_sos_u2_term        UUID    := gen_random_uuid();

  v_has_users          BOOLEAN := false;
  v_user_defer_reason  TEXT    := '';

  -- Tracking & sharing state across tests
  v_sess_u1            UUID;
  v_sess_u1_exp        UUID    := gen_random_uuid();
  v_sess_u1_res        UUID    := gen_random_uuid();
  v_sess_u1_ret        UUID;
  v_sess_u2_sos        UUID;
  v_upd_u1_1           UUID;
  v_upd_u1_dup         UUID;
  v_tok_pending_id     UUID;
  v_tok_active_id      UUID;
  v_tok_u2_sos_id      UUID;
  v_tok_exp_id         UUID    := gen_random_uuid();
  v_tok_exp_pend_id    UUID    := gen_random_uuid();

  -- Deterministic synthetic 64-char SHA-256 hex hashes using built-in pg_catalog.sha256
  -- (independent of pgcrypto installation schema; never stores raw tokens)
  v_hash_pending       CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day9-syn-pending-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_hash_active        CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day9-syn-active-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_hash_expired       CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day9-syn-expired-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_hash_exp_pend      CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day9-syn-exp-pend-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_hash_cross         CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day9-syn-cross-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_hash_u2_sos        CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day9-syn-u2-sos-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);

  -- Diagnostics & counters
  v_sqlstate           TEXT;
  v_constraint         TEXT;
  v_sqlerrm            TEXT;
  v_b1                 BOOLEAN;
  v_b2                 BOOLEAN;
  v_b3                 BOOLEAN;
  v_b4                 BOOLEAN;
  v_b5                 BOOLEAN;
  v_b6                 BOOLEAN;
  v_b7                 BOOLEAN;
  v_b8                 BOOLEAN;
  v_b9                 BOOLEAN;
  v_n1                 INTEGER;
  v_n2                 INTEGER;
  v_n3                 INTEGER;
  v_n4                 INTEGER;
  v_n5                 INTEGER;
  v_tmp_uuid           UUID;
  v_tmp_status         VARCHAR(20);
  v_tmp_tok_status     VARCHAR(20);
  v_tmp_ended          TIMESTAMPTZ;
  v_tmp_retention      TIMESTAMPTZ;
  v_tmp_revoked        TIMESTAMPTZ;
  v_tmp_lat            DOUBLE PRECISION;
  v_rec                JSONB;
BEGIN
  -- Sentinel subtransaction guarantees zero persistent database mutations
  BEGIN
    -- -------------------------------------------------------------------------
    -- 0. ISOLATED SYNTHETIC TEST FIXTURES
    -- -------------------------------------------------------------------------
    BEGIN
      INSERT INTO auth.users (
        id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
      ) VALUES
        (
          v_u1, 'authenticated', 'authenticated',
          'day9-loc-u1-' || v_run_id || '@example.invalid',
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"synthetic_test_fixture":true}'::jsonb,
          now(), now()
        ),
        (
          v_u2, 'authenticated', 'authenticated',
          'day9-loc-u2-' || v_run_id || '@example.invalid',
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"synthetic_test_fixture":true}'::jsonb,
          now(), now()
        );

      INSERT INTO public.user_profiles (
        id, full_name, preferred_language, discreet_mode_enabled, is_synthetic_test_user
      ) VALUES
        (v_u1, 'Day9 Synthetic User One', 'en', false, true),
        (v_u2, 'Day9 Synthetic User Two', 'en', true, true);

      INSERT INTO public.emergency_contacts (
        id, user_id, contact_name, relationship, phone_number, priority_order, is_active
      ) VALUES
        (v_u1_contact_active, v_u1, 'Day9 U1 Primary', 'Sister', '+00 000 000 9101', 1, true),
        (v_u1_contact_off,    v_u1, 'Day9 U1 Inactive', 'Friend', '+00 000 000 9102', 2, false),
        (v_u2_contact_active, v_u2, 'Day9 U2 Primary', 'Partner', '+00 000 000 9201', 1, true);

      INSERT INTO public.sos_events (
        id, user_id, is_demo_mode, coarse_area_label, status, triggered_at, resolved_at
      ) VALUES
        (v_sos_u1_active,   v_u1, true, 'Demo Mode - Omitted', 'active', now() - interval '15 minutes', NULL),
        (v_sos_u1_resolved, v_u1, true, 'Demo Mode - Campus Sample Zone', 'resolved', now() - interval '2 hours', now() - interval '1 hour'),
        (v_sos_u2_active,   v_u2, true, 'Demo Mode - Transit Sample Zone', 'active', now() - interval '10 minutes', NULL);

      v_has_users := true;
    EXCEPTION
      WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_has_users := false;
        v_user_defer_reason := 'Unable to create transaction-local synthetic auth.users fixture (' || v_sqlstate || '); deferred.';
    END;

    -- =========================================================================
    -- LT-T01: VALID TRACKING SESSION CREATION
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T01',
        'description', 'Authenticated user starts consented tracking session linked to own active SOS event',
        'expected_result', 'Session created with status=active, duration<=120m, and non-null consent_timestamp',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT r.session_id, r.status
        INTO v_sess_u1, v_tmp_status
        FROM public.fn_start_location_tracking_session(v_sos_u1_active, true, 120) r;

        RESET ROLE;

        v_b1 := (v_sess_u1 IS NOT NULL AND v_tmp_status = 'active');
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T01',
          'description', 'Authenticated user starts consented tracking session linked to own active SOS event',
          'expected_result', 'Session created with status=active, duration<=120m, and non-null consent_timestamp',
          'actual_result', format('session_created=%s, status=%s', v_sess_u1 IS NOT NULL, COALESCE(v_tmp_status, '<null>')),
          'status', CASE WHEN v_b1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T01',
          'description', 'Authenticated user starts consented tracking session linked to own active SOS event',
          'expected_result', 'Session created with status=active, duration<=120m, and non-null consent_timestamp',
          'actual_result', 'Unexpected error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T02: INVALID OR MISSING CONSENT, INVALID CONSENT TIMESTAMP, > 2H CAP
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T02',
        'description', 'Reject false/NULL consent, consent_timestamp > started_at, and duration > 120m',
        'expected_result', 'All seven invalid consent/timestamp/duration checks rejected',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        -- 2a. consent_granted = false via RPC
        BEGIN
          PERFORM * FROM public.fn_start_location_tracking_session(v_sos_u2_active, false, 60);
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23514');
        END;

        -- 2b. consent_granted = NULL via RPC
        BEGIN
          PERFORM * FROM public.fn_start_location_tracking_session(v_sos_u2_active, NULL, 60);
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b2 := (v_sqlstate = '23514');
        END;

        -- 2c. duration > 120 minutes via RPC
        BEGIN
          PERFORM * FROM public.fn_start_location_tracking_session(v_sos_u2_active, true, 180);
          v_b3 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b3 := (v_sqlstate = '23514');
        END;

        RESET ROLE;

        -- 2d. Direct table insert with consent_granted = false (chk_lts_consent_required)
        BEGIN
          INSERT INTO public.location_tracking_sessions (
            user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at
          ) VALUES (
            v_u2, v_sos_u2_active, false, now(), 'active', now(), now() + interval '1 hour'
          );
          v_b4 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b4 := (v_sqlstate = '23514' AND v_constraint = 'chk_lts_consent_required');
        END;

        -- 2e. Direct table insert with consent_granted = NULL (NOT NULL 23502)
        BEGIN
          INSERT INTO public.location_tracking_sessions (
            user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at
          ) VALUES (
            v_u2, v_sos_u2_active, NULL, now(), 'active', now(), now() + interval '1 hour'
          );
          v_b5 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b5 := (v_sqlstate = '23502');
        END;

        -- 2f. Direct table insert with consent_timestamp > started_at (chk_lts_consent_timeline)
        BEGIN
          INSERT INTO public.location_tracking_sessions (
            user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at
          ) VALUES (
            v_u2, v_sos_u2_active, true, now() + interval '5 minutes', 'active', now(), now() + interval '1 hour'
          );
          v_b6 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b6 := (v_sqlstate = '23514' AND v_constraint = 'chk_lts_consent_timeline');
        END;

        -- 2g. Direct table insert with duration > 2 hours (chk_lts_duration_cap)
        BEGIN
          INSERT INTO public.location_tracking_sessions (
            user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at
          ) VALUES (
            v_u2, v_sos_u2_active, true, now(), 'active', now(), now() + interval '3 hours'
          );
          v_b7 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b7 := (v_sqlstate = '23514' AND v_constraint = 'chk_lts_duration_cap');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T02',
          'description', 'Reject false/NULL consent, consent_timestamp > started_at, and duration > 120m',
          'expected_result', 'rpc_false=true, rpc_null=true, rpc_over2h=true, tbl_false=true, tbl_null=true, tbl_ts=true, tbl_over2h=true',
          'actual_result', format('rpc_f=%s, rpc_null=%s, rpc_2h=%s, tbl_f=%s, tbl_null=%s, tbl_ts=%s, tbl_2h=%s',
            v_b1, v_b2, v_b3, v_b4, v_b5, v_b6, v_b7),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 AND v_b5 AND v_b6 AND v_b7 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T02',
          'description', 'Reject false/NULL consent, consent_timestamp > started_at, and duration > 120m',
          'expected_result', 'All seven invalid consent/timestamp/duration checks rejected',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T03: DUPLICATE ACTIVE TRACKING SESSIONS
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T03',
        'description', 'Prevent multiple simultaneous active tracking sessions for the same user (RPC + partial unique index)',
        'expected_result', 'Both RPC and direct table insert reject second active session with SQLSTATE 23505',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        BEGIN
          PERFORM * FROM public.fn_start_location_tracking_session(NULL, true, 60);
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23505');
        END;

        RESET ROLE;

        BEGIN
          INSERT INTO public.location_tracking_sessions (
            user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at
          ) VALUES (
            v_u1, NULL, true, now(), 'active', now(), now() + interval '1 hour'
          );
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b2 := (v_sqlstate = '23505' AND v_constraint = 'uq_lts_one_active_per_user');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T03',
          'description', 'Prevent multiple simultaneous active tracking sessions for the same user (RPC + partial unique index)',
          'expected_result', 'Both RPC and uq_lts_one_active_per_user reject duplicate active session (23505)',
          'actual_result', format('rpc_dup_23505=%s, idx_dup_23505=%s', v_b1, v_b2),
          'status', CASE WHEN v_b1 AND v_b2 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T03',
          'description', 'Prevent multiple simultaneous active tracking sessions for the same user (RPC + partial unique index)',
          'expected_result', 'Both RPC and uq_lts_one_active_per_user reject duplicate active session (23505)',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T04: CROSS-USER SOS ASSOCIATION (23503) & INACTIVE OWNED SOS (23514)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T04',
        'description', 'Cross-user SOS link raises 23503; inactive owned SOS event raises 23514',
        'expected_result', 'Cross-user RPC+FK=23503; inactive owned SOS direct insert=23514',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        -- 4a. Cross-user SOS via RPC -> 23503
        BEGIN
          PERFORM * FROM public.fn_start_location_tracking_session(v_sos_u1_active, true, 60);
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23503');
        END;

        RESET ROLE;

        -- 4b. Cross-user SOS via direct table INSERT -> fk_lts_sos_event_owner (23503)
        BEGIN
          INSERT INTO public.location_tracking_sessions (
            user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at
          ) VALUES (
            v_u2, v_sos_u1_active, true, now(), 'active', now(), now() + interval '1 hour'
          );
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b2 := (v_sqlstate = '23503' AND v_constraint = 'fk_lts_sos_event_owner');
        END;

        -- 4c. Owned inactive (resolved) SOS event via direct table INSERT -> 23514
        BEGIN
          INSERT INTO public.location_tracking_sessions (
            user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at
          ) VALUES (
            v_u1, v_sos_u1_resolved, true, now(), 'active', now(), now() + interval '1 hour'
          );
          v_b3 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b3 := (v_sqlstate = '23514');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T04',
          'description', 'Cross-user SOS link raises 23503; inactive owned SOS event raises 23514',
          'expected_result', 'rpc_cross_23503=true, fk_cross_23503=true, inactive_owned_23514=true',
          'actual_result', format('rpc_cross=%s, fk_cross=%s, inactive_own=%s', v_b1, v_b2, v_b3),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T04',
          'description', 'Cross-user SOS link raises 23503; inactive owned SOS event raises 23514',
          'expected_result', 'rpc_cross_23503=true, fk_cross_23503=true, inactive_owned_23514=true',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T05: VALID LOCATION UPDATES
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T05',
        'description', 'Accept valid synthetic WGS84 coordinates and return latest owner update',
        'expected_result', 'Location update inserted via RPC with duplicate_ignored=false and readable by owner',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT r.location_update_id, r.duplicate_ignored
        INTO v_upd_u1_1, v_b1
        FROM public.fn_record_location_update(
          v_sess_u1, 'evt-valid-001-' || left(v_run_id, 8), -1.292100, 36.821900, 8.5, now()
        ) r;

        SELECT lu.latitude INTO v_tmp_lat
        FROM public.location_updates lu
        WHERE lu.tracking_session_id = v_sess_u1
        ORDER BY lu.recorded_at DESC, lu.received_at DESC
        LIMIT 1;

        RESET ROLE;

        v_b2 := (v_upd_u1_1 IS NOT NULL AND v_b1 = false AND v_tmp_lat = -1.292100);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T05',
          'description', 'Accept valid synthetic WGS84 coordinates and return latest owner update',
          'expected_result', 'Location update inserted via RPC with duplicate_ignored=false and readable by owner',
          'actual_result', format('update_id=%s, dup=%s, read_lat=%s', v_upd_u1_1 IS NOT NULL, v_b1, v_tmp_lat),
          'status', CASE WHEN v_b2 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T05',
          'description', 'Accept valid synthetic WGS84 coordinates and return latest owner update',
          'expected_result', 'Location update inserted via RPC with duplicate_ignored=false and readable by owner',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T06: INVALID LATITUDE & LONGITUDE (OUT OF RANGE, NaN, +Inf, -Inf)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T06',
        'description', 'Reject out-of-range coordinates, NaN, +Infinity, and -Infinity (RPC + table CHECK)',
        'expected_result', 'All nine coordinate boundary/non-finite tests rejected with SQLSTATE 23514',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        -- lat > 90
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-bad-lat-hi', 90.0001, 0.0, 5.0, now());
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23514');
        END;

        -- lat < -90
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-bad-lat-lo', -90.5, 0.0, 5.0, now());
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b2 := (v_sqlstate = '23514');
        END;

        -- lon > 180
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-bad-lon-hi', 0.0, 180.1, 5.0, now());
          v_b3 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b3 := (v_sqlstate = '23514');
        END;

        -- lon < -180
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-bad-lon-lo', 0.0, -181.0, 5.0, now());
          v_b4 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b4 := (v_sqlstate = '23514');
        END;

        -- NaN latitude
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-bad-lat-nan', 'NaN'::double precision, 0.0, 5.0, now());
          v_b5 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b5 := (v_sqlstate = '23514');
        END;

        -- +Infinity longitude
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-bad-lon-inf', 0.0, 'Infinity'::double precision, 5.0, now());
          v_b6 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b6 := (v_sqlstate = '23514');
        END;

        -- -Infinity latitude
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-bad-lat-ninf', '-Infinity'::double precision, 0.0, 5.0, now());
          v_b7 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b7 := (v_sqlstate = '23514');
        END;

        -- -Infinity longitude
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-bad-lon-ninf', 0.0, '-Infinity'::double precision, 5.0, now());
          v_b8 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b8 := (v_sqlstate = '23514');
        END;

        RESET ROLE;

        -- Direct table CHECK constraint verification for -Infinity longitude
        BEGIN
          INSERT INTO public.location_updates (
            tracking_session_id, user_id, client_event_id, latitude, longitude, accuracy_meters, recorded_at
          ) VALUES (
            v_sess_u1, v_u1, 'evt-tbl-lon-ninf', 0.0, '-Infinity'::double precision, 5.0, now()
          );
          v_b9 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b9 := (v_sqlstate = '23514' AND v_constraint = 'chk_lu_longitude_finite_bounds');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T06',
          'description', 'Reject out-of-range coordinates, NaN, +Infinity, and -Infinity (RPC + table CHECK)',
          'expected_result', 'All nine coordinate boundary/non-finite checks rejected (23514)',
          'actual_result', format('lat_hi=%s, lat_lo=%s, lon_hi=%s, lon_lo=%s, nan=%s, +inf=%s, lat_-inf=%s, lon_-inf=%s, tbl_-inf=%s',
            v_b1, v_b2, v_b3, v_b4, v_b5, v_b6, v_b7, v_b8, v_b9),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 AND v_b5 AND v_b6 AND v_b7 AND v_b8 AND v_b9 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T06',
          'description', 'Reject out-of-range coordinates, NaN, +Infinity, and -Infinity (RPC + table CHECK)',
          'expected_result', 'All nine coordinate boundary/non-finite checks rejected (23514)',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T07: INVALID ACCURACY (NEGATIVE, NaN, +Inf, -Inf, > 10000M)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T07',
        'description', 'Reject negative, NaN, +Infinity, -Infinity, and >10000m accuracy_meters values',
        'expected_result', 'All six invalid accuracy attempts rejected with SQLSTATE 23514',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-acc-neg', -1.29, 36.82, -1.0, now());
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23514');
        END;

        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-acc-nan', -1.29, 36.82, 'NaN'::double precision, now());
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b2 := (v_sqlstate = '23514');
        END;

        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-acc-inf', -1.29, 36.82, 'Infinity'::double precision, now());
          v_b3 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b3 := (v_sqlstate = '23514');
        END;

        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-acc-ninf', -1.29, 36.82, '-Infinity'::double precision, now());
          v_b4 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b4 := (v_sqlstate = '23514');
        END;

        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-acc-huge', -1.29, 36.82, 25000.0, now());
          v_b5 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b5 := (v_sqlstate = '23514');
        END;

        RESET ROLE;

        BEGIN
          INSERT INTO public.location_updates (
            tracking_session_id, user_id, client_event_id, latitude, longitude, accuracy_meters, recorded_at
          ) VALUES (
            v_sess_u1, v_u1, 'evt-tbl-acc-ninf', -1.29, 36.82, '-Infinity'::double precision, now()
          );
          v_b6 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b6 := (v_sqlstate = '23514' AND v_constraint = 'chk_lu_accuracy_finite_bounds');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T07',
          'description', 'Reject negative, NaN, +Infinity, -Infinity, and >10000m accuracy_meters values',
          'expected_result', 'All six invalid accuracy attempts rejected with SQLSTATE 23514',
          'actual_result', format('neg=%s, nan=%s, +inf=%s, -inf=%s, over_10k=%s, tbl_-inf=%s',
            v_b1, v_b2, v_b3, v_b4, v_b5, v_b6),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 AND v_b5 AND v_b6 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T07',
          'description', 'Reject negative, NaN, +Infinity, -Infinity, and >10000m accuracy_meters values',
          'expected_result', 'All six invalid accuracy attempts rejected with SQLSTATE 23514',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T08: DUPLICATE LOCATION EVENTS
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T08',
        'description', 'Prevent duplicate client_event_id persistence via RPC idempotency and table unique constraint',
        'expected_result', 'RPC returns duplicate_ignored=true with same UUID; direct duplicate insert fails 23505',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT r.location_update_id, r.duplicate_ignored
        INTO v_upd_u1_dup, v_b1
        FROM public.fn_record_location_update(
          v_sess_u1, 'evt-valid-001-' || left(v_run_id, 8), -1.292100, 36.821900, 8.5, now()
        ) r;

        RESET ROLE;

        BEGIN
          INSERT INTO public.location_updates (
            tracking_session_id, user_id, client_event_id, latitude, longitude, accuracy_meters, recorded_at
          ) VALUES (
            v_sess_u1, v_u1, 'evt-valid-001-' || left(v_run_id, 8), -1.292100, 36.821900, 8.5, now()
          );
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b2 := (v_sqlstate = '23505' AND v_constraint = 'uq_location_updates_session_event');
        END;

        SELECT COUNT(*) INTO v_n1
        FROM public.location_updates
        WHERE tracking_session_id = v_sess_u1
          AND client_event_id = 'evt-valid-001-' || left(v_run_id, 8);

        v_b3 := (v_upd_u1_dup = v_upd_u1_1 AND v_b1 = true AND v_b2 = true AND v_n1 = 1);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T08',
          'description', 'Prevent duplicate client_event_id persistence via RPC idempotency and table unique constraint',
          'expected_result', 'RPC duplicate_ignored=true (same ID), direct INSERT fails 23505, row count=1',
          'actual_result', format('same_id=%s, rpc_dup=%s, tbl_23505=%s, count=%s', v_upd_u1_dup = v_upd_u1_1, v_b1, v_b2, v_n1),
          'status', CASE WHEN v_b3 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T08',
          'description', 'Prevent duplicate client_event_id persistence via RPC idempotency and table unique constraint',
          'expected_result', 'RPC duplicate_ignored=true (same ID), direct INSERT fails 23505, row count=1',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T09: UPDATES TO INACTIVE OR EXPIRED SESSIONS (EXCLUSIVE BOUNDARY)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T09',
        'description', 'Reject location updates to resolved sessions, overdue sessions, and sessions AT exact expires_at',
        'expected_result', 'All inactive, expired, and exact-expires_at boundary updates rejected (23514)',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- Resolved session fixture for User 1
        INSERT INTO public.location_tracking_sessions (
          id, user_id, sos_event_id, consent_granted, consent_timestamp,
          status, started_at, expires_at, ended_at, retention_until
        ) VALUES (
          v_sess_u1_res, v_u1, v_sos_u1_resolved, true, now() - interval '2 hours',
          'resolved', now() - interval '2 hours', now(), now() - interval '1 hour', now() + interval '23 hours'
        );

        -- Exact expiration boundary fixture (expires_at = now()) for User 2
        INSERT INTO public.location_tracking_sessions (
          id, user_id, sos_event_id, consent_granted, consent_timestamp,
          status, started_at, expires_at, ended_at, retention_until
        ) VALUES (
          v_sess_u1_exp, v_u2, v_sos_u2_active, true, now() - interval '30 minutes',
          'active', now() - interval '30 minutes', now(), NULL, NULL
        );

        -- 9a. Update targeting resolved session as User 1
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1_res, 'evt-inactive-01', -1.29, 36.82, 10.0, now());
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23514');
        END;

        RESET ROLE;

        -- 9b. Direct insert into resolved session
        BEGIN
          INSERT INTO public.location_updates (
            tracking_session_id, user_id, client_event_id, latitude, longitude, accuracy_meters, recorded_at
          ) VALUES (
            v_sess_u1_res, v_u1, 'evt-inactive-dir', -1.29, 36.82, 10.0, now() - interval '90 minutes'
          );
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b2 := (v_sqlstate = '23514');
        END;

        -- 9c. Update targeting session AT exact expires_at (now() >= expires_at) as User 2
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1_exp, 'evt-expired-rpc', -1.29, 36.82, 10.0, now() - interval '2 minutes');
          v_b3 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b3 := (v_sqlstate = '23514');
        END;

        RESET ROLE;

        -- 9d. Direct trigger check AT exact expires_at boundary (now() >= expires_at)
        BEGIN
          INSERT INTO public.location_updates (
            tracking_session_id, user_id, client_event_id, latitude, longitude, accuracy_meters, recorded_at, received_at
          ) VALUES (
            v_sess_u1_exp, v_u2, 'evt-expired-dir', -1.29, 36.82, 10.0, now() - interval '5 minutes', now()
          );
          v_b4 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b4 := (v_sqlstate = '23514');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T09',
          'description', 'Reject location updates to resolved sessions, overdue sessions, and sessions AT exact expires_at',
          'expected_result', 'All four inactive/exact-expires_at update attempts rejected with SQLSTATE 23514',
          'actual_result', format('rpc_res=%s, trig_res=%s, rpc_at_exp=%s, trig_at_exp=%s', v_b1, v_b2, v_b3, v_b4),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T09',
          'description', 'Reject location updates to resolved sessions, overdue sessions, and sessions AT exact expires_at',
          'expected_result', 'All four inactive/exact-expires_at update attempts rejected with SQLSTATE 23514',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T10: CROSS-USER LOCATION ACCESS
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T10',
        'description', 'Enforce owner-only RLS and RPC isolation preventing User 2 from reading or mutating User 1 location data',
        'expected_result', 'User 2 sees 0 User 1 sessions/updates/tokens and cannot push updates or stop User 1 session',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- Issue a token for User 1 first (as service_role) so User 2 token SELECT isolation is also checked
        SELECT t.token_id INTO v_tok_pending_id
        FROM public.fn_issue_location_sharing_token(v_u1, v_sess_u1, v_u1_contact_active, v_hash_pending, NULL) t;

        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT COUNT(*) INTO v_n1 FROM public.location_tracking_sessions WHERE id = v_sess_u1;
        SELECT COUNT(*) INTO v_n2 FROM public.location_updates WHERE tracking_session_id = v_sess_u1;
        SELECT COUNT(*) INTO v_n3 FROM public.location_sharing_tokens WHERE id = v_tok_pending_id;

        -- Cross-user update RPC rejected
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-hijack-u2', -1.29, 36.82, 5.0, now());
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23503');
        END;

        -- Cross-user stop session RPC returns 0 rows
        SELECT COUNT(*) INTO v_n4 FROM public.fn_stop_location_tracking_session(v_sess_u1, 'cancelled');

        -- Cross-user token revoke RPC returns 0 rows
        SELECT COUNT(*) INTO v_n5 FROM public.fn_revoke_location_sharing_token(v_tok_pending_id);

        RESET ROLE;

        v_b2 := (v_n1 = 0 AND v_n2 = 0 AND v_n3 = 0 AND v_b1 AND v_n4 = 0 AND v_n5 = 0);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T10',
          'description', 'Enforce owner-only RLS and RPC isolation preventing User 2 from reading or mutating User 1 location data',
          'expected_result', 'sel=(0,0,0), cross_upd_blocked=true, stop_rows=0, revoke_rows=0',
          'actual_result', format('sel=(%s,%s,%s), cross_upd_23503=%s, stop_rows=%s, revoke_rows=%s', v_n1, v_n2, v_n3, v_b1, v_n4, v_n5),
          'status', CASE WHEN v_b2 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T10',
          'description', 'Enforce owner-only RLS and RPC isolation preventing User 2 from reading or mutating User 1 location data',
          'expected_result', 'sel=(0,0,0), cross_upd_blocked=true, stop_rows=0, revoke_rows=0',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T11: CROSS-USER EMERGENCY CONTACT ASSOCIATION (AND INACTIVE CONTACT)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T11',
        'description', 'Reject sharing tokens referencing another user emergency contact or inactive own contact',
        'expected_result', 'Cross-user contact rejected via FK/RPC (23503); inactive contact rejected (23514)',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- 11a. RPC cross-user contact
        BEGIN
          PERFORM * FROM public.fn_issue_location_sharing_token(v_u1, v_sess_u1, v_u2_contact_active, v_hash_cross, NULL);
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23503');
        END;

        -- 11b. Direct INSERT cross-user contact (fk_lst_contact_owner)
        BEGIN
          INSERT INTO public.location_sharing_tokens (
            tracking_session_id, user_id, emergency_contact_id, token_hash, status, expires_at
          ) VALUES (
            v_sess_u1, v_u1, v_u2_contact_active, v_hash_cross, 'pending', now() + interval '30 minutes'
          );
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_constraint = CONSTRAINT_NAME;
          v_b2 := (v_sqlstate = '23503' AND v_constraint = 'fk_lst_contact_owner');
        END;

        -- 11c. Inactive own contact rejected via RPC (23514)
        BEGIN
          PERFORM * FROM public.fn_issue_location_sharing_token(v_u1, v_sess_u1, v_u1_contact_off, v_hash_cross, NULL);
          v_b3 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b3 := (v_sqlstate = '23514');
        END;

        -- 11d. Inactive own contact rejected via direct INSERT trigger (23514)
        BEGIN
          INSERT INTO public.location_sharing_tokens (
            tracking_session_id, user_id, emergency_contact_id, token_hash, status, expires_at
          ) VALUES (
            v_sess_u1, v_u1, v_u1_contact_off, v_hash_cross, 'pending', now() + interval '30 minutes'
          );
          v_b4 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b4 := (v_sqlstate = '23514');
        END;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T11',
          'description', 'Reject sharing tokens referencing another user emergency contact (23503) or inactive own contact (23514)',
          'expected_result', 'rpc_cross_23503=true, fk_cross_23503=true, rpc_inactive_23514=true, tbl_inactive_23514=true',
          'actual_result', format('rpc_cross=%s, fk_cross=%s, rpc_inact=%s, tbl_inact=%s', v_b1, v_b2, v_b3, v_b4),
          'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T11',
          'description', 'Reject sharing tokens referencing another user emergency contact (23503) or inactive own contact (23514)',
          'expected_result', 'rpc_cross_23503=true, fk_cross_23503=true, rpc_inactive_23514=true, tbl_inactive_23514=true',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T12: EXPIRED SHARING AUTHORIZATION (EXCLUSIVE BOUNDARY & CAP)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T12',
        'description', 'Block access at or after sharing expiration, refuse late acceptance, and cap token expiry at session expiration',
        'expected_result', 'Token > session.expires_at rejected; at-or-past expiry read=0 rows; late acceptance=0 rows',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- 12a. Direct INSERT attempting token expiration > parent session expiration rejected
        BEGIN
          INSERT INTO public.location_sharing_tokens (
            tracking_session_id, user_id, emergency_contact_id, token_hash, status, expires_at
          ) VALUES (
            v_sess_u1, v_u1, v_u1_contact_active, v_hash_expired, 'pending', now() + interval '5 hours'
          );
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23514');
        END;

        -- Close U2 boundary session fixture from LT-T09 to 'expired' cleanly
        UPDATE public.location_tracking_sessions SET status = 'expired' WHERE id = v_sess_u1_exp;

        INSERT INTO public.location_tracking_sessions (
          user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at
        ) VALUES (
          v_u2, v_sos_u2_active, true, now() - interval '20 minutes', 'active', now() - interval '20 minutes', now() + interval '30 minutes'
        )
        RETURNING id INTO v_tmp_uuid;

        INSERT INTO public.location_updates (
          tracking_session_id, user_id, client_event_id, latitude, longitude, accuracy_meters, recorded_at
        ) VALUES (
          v_tmp_uuid, v_u2, 'evt-u2-t12-' || left(v_run_id, 6), 51.5074, -0.1278, 12.0, now()
        );

        -- 12b. Accepted token AT exact expiration boundary (expires_at = now()) must return 0 rows
        INSERT INTO public.location_sharing_tokens (
          id, tracking_session_id, user_id, emergency_contact_id, token_hash,
          status, accepted_at, created_at, expires_at
        ) VALUES (
          v_tok_exp_id, v_tmp_uuid, v_u2, v_u2_contact_active, v_hash_expired,
          'active', now() - interval '5 minutes', now() - interval '10 minutes', now() + interval '5 minutes'
        );

        -- Privileged synthetic fixture adjustment: simulate passage of time without
        -- disabling triggers or changing the transaction clock.
        UPDATE public.location_sharing_tokens SET expires_at = now() WHERE id = v_tok_exp_id;
        SELECT COUNT(*) INTO v_n1 FROM public.fn_get_authorized_shared_location(v_hash_expired);

        -- 12c. Expire that token and verify pending token AT exact expires_at = now() cannot be accepted
        UPDATE public.location_sharing_tokens SET status = 'expired' WHERE id = v_tok_exp_id;

        INSERT INTO public.location_sharing_tokens (
          id, tracking_session_id, user_id, emergency_contact_id, token_hash,
          status, created_at, expires_at
        ) VALUES (
          v_tok_exp_pend_id, v_tmp_uuid, v_u2, v_u2_contact_active, v_hash_exp_pend,
          'pending', now() - interval '10 minutes', now() + interval '5 minutes'
        );

        UPDATE public.location_sharing_tokens SET expires_at = now() WHERE id = v_tok_exp_pend_id;
        SELECT COUNT(*) INTO v_n2 FROM public.fn_accept_location_sharing_token(v_hash_exp_pend);

        -- Clean up U2 temporary session to 'resolved' for clean state
        UPDATE public.location_tracking_sessions SET status = 'resolved' WHERE id = v_tmp_uuid;

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T12',
          'description', 'Block access at or after sharing expiration, refuse late acceptance, and cap token expiry at session expiration',
          'expected_result', 'cap_23514=true, at_exp_read=0, at_exp_accept=0',
          'actual_result', format('cap_23514=%s, at_exp_read=%s, at_exp_accept=%s', v_b1, v_n1, v_n2),
          'status', CASE WHEN v_b1 AND v_n1 = 0 AND v_n2 = 0 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T12',
          'description', 'Block access at or after sharing expiration, refuse late acceptance, and cap token expiry at session expiration',
          'expected_result', 'cap_23514=true, at_exp_read=0, at_exp_accept=0',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T13: RECIPIENT ACCEPTANCE & REVOKED SHARING AUTHORIZATION
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T13',
        'description', 'Require recipient acceptance before reading location, then immediately block access upon revocation',
        'expected_result', 'Pending read=0 rows; after accept read=1 row; after owner revoke read=0 rows and cannot reopen',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- 13a. Pending (unaccepted) token returns 0 rows
        SELECT COUNT(*) INTO v_n1 FROM public.fn_get_authorized_shared_location(v_hash_pending);

        -- 13b. Recipient accepts pending token -> transitions to active & reads 1 latest coordinate
        SELECT a.status INTO v_tmp_status
        FROM public.fn_accept_location_sharing_token(v_hash_pending) a;

        SELECT COUNT(*), MAX(g.latitude)
        INTO v_n2, v_tmp_lat
        FROM public.fn_get_authorized_shared_location(v_hash_pending) g;

        -- 13c. Owner revokes token immediately -> subsequent read returns 0 rows & cannot re-accept
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT r.status INTO v_tmp_status
        FROM public.fn_revoke_location_sharing_token(v_tok_pending_id) r;

        RESET ROLE;

        SELECT COUNT(*) INTO v_n3 FROM public.fn_get_authorized_shared_location(v_hash_pending);
        SELECT COUNT(*) INTO v_n4 FROM public.fn_accept_location_sharing_token(v_hash_pending);

        v_b1 := (v_n1 = 0 AND v_n2 = 1 AND v_tmp_lat = -1.292100 AND v_tmp_status = 'revoked' AND v_n3 = 0 AND v_n4 = 0);
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T13',
          'description', 'Require recipient acceptance before reading location, then immediately block access upon revocation',
          'expected_result', 'pending_read=0, accepted_read=1 (lat=-1.2921), revoke_status=revoked, post_revoke_read=0, reopen=0',
          'actual_result', format('pend=%s, acc=%s (lat=%s), status=%s, after_rev=%s, reopen=%s', v_n1, v_n2, v_tmp_lat, v_tmp_status, v_n3, v_n4),
          'status', CASE WHEN v_b1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T13',
          'description', 'Require recipient acceptance before reading location, then immediately block access upon revocation',
          'expected_result', 'pending_read=0, accepted_read=1 (lat=-1.2921), revoke_status=revoked, post_revoke_read=0, reopen=0',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T14: UNAUTHORIZED ANONYMOUS ACCESS
    -- =========================================================================
    v_seq := v_seq + 1;
    BEGIN
      PERFORM pg_catalog.set_config('request.jwt.claim.sub', '', true);
      PERFORM pg_catalog.set_config('request.jwt.claim.role', 'anon', true);
      PERFORM pg_catalog.set_config('request.jwt.claims', '{"role":"anon"}', true);
      SET LOCAL ROLE anon;

      BEGIN
        PERFORM * FROM public.location_tracking_sessions LIMIT 1;
        v_b1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b1 := (v_sqlstate = '42501');
      END;

      BEGIN
        PERFORM * FROM public.location_updates LIMIT 1;
        v_b2 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b2 := (v_sqlstate = '42501');
      END;

      BEGIN
        PERFORM * FROM public.location_sharing_tokens LIMIT 1;
        v_b3 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b3 := (v_sqlstate = '42501');
      END;

      BEGIN
        PERFORM * FROM public.fn_get_authorized_shared_location(v_hash_active);
        v_b4 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b4 := (v_sqlstate = '42501');
      END;

      BEGIN
        PERFORM * FROM public.fn_start_location_tracking_session(NULL, true, 30);
        v_b5 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b5 := (v_sqlstate = '42501');
      END;

      RESET ROLE;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T14',
        'description', 'Deny all anonymous (anon) table queries and location RPC invocations',
        'expected_result', 'All anon table selects and RPC calls rejected with SQLSTATE 42501',
        'actual_result', format('lts=%s, lu=%s, lst=%s, shared_rpc=%s, start_rpc=%s', v_b1, v_b2, v_b3, v_b4, v_b5),
        'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 AND v_b5 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      RESET ROLE;
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T14',
        'description', 'Deny all anonymous (anon) table queries and location RPC invocations',
        'expected_result', 'All anon table selects and RPC calls rejected with SQLSTATE 42501',
        'actual_result', 'Error SQLSTATE ' || v_sqlstate,
        'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- =========================================================================
    -- LT-T15: TRACKING TERMINATION & AUTOMATIC SHARING CASCADE STOP
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T15',
        'description', 'Stopping tracking session sets ended_at & 24h retention_until and immediately revokes open tokens',
        'expected_result', 'Session becomes resolved, open token becomes revoked, shared read=0 rows, reactivation rejected',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- Issue & accept a fresh sharing token for User 1 active session
        SELECT t.token_id INTO v_tok_active_id
        FROM public.fn_issue_location_sharing_token(v_u1, v_sess_u1, v_u1_contact_active, v_hash_active, NULL) t;
        PERFORM * FROM public.fn_accept_location_sharing_token(v_hash_active);

        -- Verify shared read works before termination
        SELECT COUNT(*) INTO v_n1 FROM public.fn_get_authorized_shared_location(v_hash_active);

        -- Owner stops tracking session
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT s.status, s.ended_at, s.retention_until, s.tokens_stopped
        INTO v_tmp_status, v_tmp_ended, v_tmp_retention, v_n2
        FROM public.fn_stop_location_tracking_session(v_sess_u1, 'resolved') s;

        -- Post-stop update rejected
        BEGIN
          PERFORM * FROM public.fn_record_location_update(v_sess_u1, 'evt-after-stop', -1.29, 36.82, 5.0, now());
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23514');
        END;

        RESET ROLE;

        -- Verify shared read immediately stops and token is revoked
        SELECT COUNT(*) INTO v_n3 FROM public.fn_get_authorized_shared_location(v_hash_active);
        SELECT lst.status INTO v_tmp_status FROM public.location_sharing_tokens lst WHERE lst.id = v_tok_active_id;

        -- Terminal session cannot be reactivated directly
        BEGIN
          UPDATE public.location_tracking_sessions SET status = 'active' WHERE id = v_sess_u1;
          v_b2 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b2 := (v_sqlstate = '23514');
        END;

        v_b3 := (
          v_n1 = 1
          AND v_n2 = 1
          AND v_n3 = 0
          AND v_tmp_status = 'revoked'
          AND v_tmp_retention = v_tmp_ended + interval '24 hours'
          AND v_b1
          AND v_b2
        );

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T15',
          'description', 'Stopping tracking session sets ended_at & 24h retention_until and immediately revokes open tokens',
          'expected_result', 'before_read=1, stopped=1, after_read=0, tok_status=revoked, ret=end+24h, post_upd_23514=true, reactivate_23514=true',
          'actual_result', format('before=%s, stopped=%s, after=%s, tok=%s, ret_ok=%s, post_upd=%s, reactivate=%s',
            v_n1, v_n2, v_n3, v_tmp_status, v_tmp_retention = v_tmp_ended + interval '24 hours', v_b1, v_b2),
          'status', CASE WHEN v_b3 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T15',
          'description', 'Stopping tracking session sets ended_at & 24h retention_until and immediately revokes open tokens',
          'expected_result', 'before_read=1, stopped=1, after_read=0, tok_status=revoked, ret=end+24h, post_upd_23514=true, reactivate_23514=true',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T16: RESTRICTED DATABASE PRIVILEGES (token_hash, writes, AI writer)
    -- =========================================================================
    v_seq := v_seq + 1;
    BEGIN
      -- Test authenticated column restriction (token_hash hidden) & direct write block
      IF v_has_users THEN
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
      END IF;
      SET LOCAL ROLE authenticated;

      BEGIN
        PERFORM token_hash FROM public.location_sharing_tokens LIMIT 1;
        v_b1 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b1 := (v_sqlstate = '42501');
      END;

      BEGIN
        INSERT INTO public.location_tracking_sessions (
          user_id, consent_granted, consent_timestamp, expires_at
        ) VALUES (
          COALESCE(v_u1, gen_random_uuid()), true, now(), now() + interval '1 hour'
        );
        v_b2 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b2 := (v_sqlstate = '42501');
      END;

      BEGIN
        DELETE FROM public.location_updates;
        v_b3 := false;
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_b3 := (v_sqlstate = '42501');
      END;

      RESET ROLE;

      -- authenticated must NOT execute service_role-only or trigger functions
      v_b4 := NOT (
        pg_catalog.has_function_privilege('authenticated', 'public.fn_issue_location_sharing_token(uuid,uuid,uuid,character,timestamp with time zone)', 'EXECUTE')
        OR pg_catalog.has_function_privilege('authenticated', 'public.fn_accept_location_sharing_token(character)', 'EXECUTE')
        OR pg_catalog.has_function_privilege('authenticated', 'public.fn_get_authorized_shared_location(character)', 'EXECUTE')
        OR pg_catalog.has_function_privilege('authenticated', 'public.fn_cleanup_expired_location_data(integer,timestamp with time zone)', 'EXECUTE')
        OR pg_catalog.has_function_privilege('authenticated', 'public.fn_cascade_stop_tracking_on_sos_end()', 'EXECUTE')
      );

      -- safestride_ai_monitor_writer must hold ZERO privileges on location tables & RPCs
      IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'safestride_ai_monitor_writer') THEN
        v_b5 := NOT (
          pg_catalog.has_table_privilege('safestride_ai_monitor_writer', 'public.location_tracking_sessions', 'SELECT, INSERT, UPDATE, DELETE')
          OR pg_catalog.has_table_privilege('safestride_ai_monitor_writer', 'public.location_updates', 'SELECT, INSERT, UPDATE, DELETE')
          OR pg_catalog.has_table_privilege('safestride_ai_monitor_writer', 'public.location_sharing_tokens', 'SELECT, INSERT, UPDATE, DELETE')
          OR pg_catalog.has_function_privilege('safestride_ai_monitor_writer', 'public.fn_get_authorized_shared_location(character)', 'EXECUTE')
          OR pg_catalog.has_function_privilege('safestride_ai_monitor_writer', 'public.fn_start_location_tracking_session(uuid,boolean,integer)', 'EXECUTE')
          OR pg_catalog.has_function_privilege('safestride_ai_monitor_writer', 'public.fn_cascade_stop_tracking_on_sos_end()', 'EXECUTE')
        );
      ELSE
        v_b5 := true;
      END IF;

      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T16',
        'description', 'Verify token_hash omission, direct write blocks, service_role RPC isolation, and AI writer exclusion',
        'expected_result', 'token_hash_42501=true, dir_ins_42501=true, dir_del_42501=true, svc_rpc_isolated=true, ai_writer_denied=true',
        'actual_result', format('hash_42501=%s, ins_42501=%s, del_42501=%s, svc_iso=%s, ai_denied=%s', v_b1, v_b2, v_b3, v_b4, v_b5),
        'status', CASE WHEN v_b1 AND v_b2 AND v_b3 AND v_b4 AND v_b5 THEN 'PASS' ELSE 'FAIL' END,
        'sanitized_error_detail', NULL
      );
    EXCEPTION WHEN OTHERS THEN
      RESET ROLE;
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T16',
        'description', 'Verify token_hash omission, direct write blocks, service_role RPC isolation, and AI writer exclusion',
        'expected_result', 'token_hash_42501=true, dir_ins_42501=true, dir_del_42501=true, svc_rpc_isolated=true, ai_writer_denied=true',
        'actual_result', 'Error SQLSTATE ' || v_sqlstate,
        'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
      );
    END;

    -- =========================================================================
    -- LT-T17: ISOLATED RETENTION & TERMINAL-STATE CLEANUP SAFETY
    --         (Zero dependency on counts of unrelated existing production rows)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T17',
        'description', 'Verify synthetic 24h retention, isolated purge, and preservation of terminal/revoked states during cleanup',
        'expected_result', 'Synthetic update retained at now(), purged at +24h1m; active session expires; resolved/revoked preserved',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- Before 24h retention deadline: User 1 resolved synthetic session update must remain retained
        PERFORM * FROM public.fn_cleanup_expired_location_data(5000, now());

        SELECT COUNT(*) INTO v_n1
        FROM public.location_updates
        WHERE tracking_session_id = v_sess_u1;

        -- Start another active session (no SOS link) expiring in 30m
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u1::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT r.session_id INTO v_sess_u1_ret
        FROM public.fn_start_location_tracking_session(NULL, true, 30) r;

        RESET ROLE;

        -- After 24h1m: terminated v_sess_u1 update purged, v_sess_u1_ret expired,
        -- and already-resolved session + revoked token remain unchanged (not overwritten)
        PERFORM * FROM public.fn_cleanup_expired_location_data(5000, now() + interval '24 hours 1 minute');

        SELECT COUNT(*) INTO v_n2
        FROM public.location_updates
        WHERE tracking_session_id = v_sess_u1;

        SELECT lts.status INTO v_tmp_status
        FROM public.location_tracking_sessions lts
        WHERE lts.id = v_sess_u1_ret;

        SELECT lts.status INTO v_tmp_tok_status
        FROM public.location_tracking_sessions lts
        WHERE lts.id = v_sess_u1;

        SELECT lst.status INTO v_sqlerrm
        FROM public.location_sharing_tokens lst
        WHERE lst.id = v_tok_pending_id;

        v_b1 := (
          v_n1 = 1
          AND v_n2 = 0
          AND v_tmp_status = 'expired'
          AND v_tmp_tok_status = 'resolved'
          AND v_sqlerrm = 'revoked'
        );

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T17',
          'description', 'Verify synthetic 24h retention, isolated purge, and preservation of terminal/revoked states during cleanup',
          'expected_result', 'within_24h=1, after_24h=0, overdue_status=expired, resolved_kept=resolved, revoked_kept=revoked',
          'actual_result', format('retained=%s, after=%s, overdue=%s, term_sess=%s, rev_tok=%s',
            v_n1, v_n2, v_tmp_status, v_tmp_tok_status, v_sqlerrm),
          'status', CASE WHEN v_b1 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T17',
          'description', 'Verify synthetic 24h retention, isolated purge, and preservation of terminal/revoked states during cleanup',
          'expected_result', 'within_24h=1, after_24h=0, overdue_status=expired, resolved_kept=resolved, revoked_kept=revoked',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- =========================================================================
    -- LT-T18: SOS TERMINATION CASCADE (TRACKING STOP + SHARING REVOCATION)
    -- =========================================================================
    v_seq := v_seq + 1;
    IF NOT v_has_users THEN
      v_results := v_results || jsonb_build_object(
        'seq', v_seq, 'test_id', 'LT-T18',
        'description', 'Resolving or cancelling an SOS event cascades termination to linked tracking and revokes sharing',
        'expected_result', 'SOS resolved -> session resolved, token revoked, updates blocked (23514), shared read=0 rows',
        'actual_result', v_user_defer_reason, 'status', 'DEFERRED', 'sanitized_error_detail', v_user_defer_reason
      );
    ELSE
      BEGIN
        -- Reuse U2's existing active synthetic SOS; one active SOS per user.
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        SELECT r.session_id INTO v_sess_u2_sos
        FROM public.fn_start_location_tracking_session(v_sos_u2_active, true, 60) r;

        PERFORM * FROM public.fn_record_location_update(
          v_sess_u2_sos, 'evt-sos-cascade-' || left(v_run_id, 6), -1.286389, 36.817223, 6.0, now()
        );

        RESET ROLE;

        SELECT t.token_id INTO v_tok_u2_sos_id
        FROM public.fn_issue_location_sharing_token(v_u2, v_sess_u2_sos, v_u2_contact_active, v_hash_u2_sos, NULL) t;
        PERFORM * FROM public.fn_accept_location_sharing_token(v_hash_u2_sos);

        SELECT COUNT(*) INTO v_n1 FROM public.fn_get_authorized_shared_location(v_hash_u2_sos);

        -- Owner resolves linked SOS event via hardened Migration 004 RPC
        PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_u2::text, true);
        PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
        PERFORM pg_catalog.set_config('request.jwt.claims', jsonb_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;

        PERFORM * FROM public.fn_transition_demo_sos_status(v_sos_u2_active, 'resolved');

        -- Post-SOS-termination location update must fail (23514)
        BEGIN
          PERFORM * FROM public.fn_record_location_update(
            v_sess_u2_sos, 'evt-after-sos-stop', -1.2870, 36.8180, 6.0, now()
          );
          v_b1 := false;
        EXCEPTION WHEN OTHERS THEN
          GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
          v_b1 := (v_sqlstate = '23514');
        END;

        RESET ROLE;

        SELECT lts.status, lts.ended_at, lts.retention_until
        INTO v_tmp_status, v_tmp_ended, v_tmp_retention
        FROM public.location_tracking_sessions lts
        WHERE lts.id = v_sess_u2_sos;

        SELECT lst.status, lst.revoked_at
        INTO v_tmp_tok_status, v_tmp_revoked
        FROM public.location_sharing_tokens lst
        WHERE lst.id = v_tok_u2_sos_id;

        SELECT COUNT(*) INTO v_n2 FROM public.fn_get_authorized_shared_location(v_hash_u2_sos);

        v_b2 := (
          v_n1 = 1
          AND v_b1
          AND v_tmp_status = 'resolved'
          AND v_tmp_ended IS NOT NULL
          AND v_tmp_retention = v_tmp_ended + interval '24 hours'
          AND v_tmp_tok_status = 'revoked'
          AND v_tmp_revoked IS NOT NULL
          AND v_n2 = 0
        );

        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T18',
          'description', 'Resolving or cancelling an SOS event cascades termination to linked tracking and revokes sharing',
          'expected_result', 'before=1, upd_23514=true, sess=resolved, tok=revoked, after=0',
          'actual_result', format('before=%s, upd_23514=%s, sess=%s, tok=%s, after=%s',
            v_n1, v_b1, v_tmp_status, v_tmp_tok_status, v_n2),
          'status', CASE WHEN v_b2 THEN 'PASS' ELSE 'FAIL' END,
          'sanitized_error_detail', NULL
        );
      EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
        v_results := v_results || jsonb_build_object(
          'seq', v_seq, 'test_id', 'LT-T18',
          'description', 'Resolving or cancelling an SOS event cascades termination to linked tracking and revokes sharing',
          'expected_result', 'before=1, upd_23514=true, sess=resolved, tok=revoked, after=0',
          'actual_result', 'Error SQLSTATE ' || v_sqlstate,
          'status', 'FAIL', 'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END;
    END IF;

    -- Always abort outer sentinel subtransaction so zero test rows remain
    RAISE EXCEPTION '__DAY9_ROLLBACK_SENTINEL__';
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      IF v_sqlerrm <> '__DAY9_ROLLBACK_SENTINEL__' THEN
        v_results := v_results || jsonb_build_object(
          'seq', v_seq + 1,
          'test_id', 'LT-HARNESS-ERR',
          'description', 'Sentinel subtransaction caught unexpected failure',
          'expected_result', 'Clean sentinel rollback',
          'actual_result', 'SQLSTATE ' || v_sqlstate,
          'status', 'FAIL',
          'sanitized_error_detail', left(v_sqlerrm, 160)
        );
      END IF;
  END;

  FOR v_rec IN SELECT value FROM jsonb_array_elements(v_results)
  LOOP
    INSERT INTO _day9_location_test_results (
      seq, test_id, description, expected_result, actual_result, status, sanitized_error_detail
    ) VALUES (
      (v_rec->>'seq')::INTEGER,
      v_rec->>'test_id',
      v_rec->>'description',
      v_rec->>'expected_result',
      v_rec->>'actual_result',
      v_rec->>'status',
      v_rec->>'sanitized_error_detail'
    );
  END LOOP;
END
$$;

SELECT
  seq,
  test_id,
  status,
  description,
  expected_result,
  actual_result,
  sanitized_error_detail
FROM _day9_location_test_results
ORDER BY seq;

SELECT
  COUNT(*) FILTER (WHERE status = 'PASS')     AS pass_count,
  COUNT(*) FILTER (WHERE status = 'FAIL')     AS fail_count,
  COUNT(*) FILTER (WHERE status = 'DEFERRED') AS deferred_count,
  COUNT(*)                                    AS total_count
FROM _day9_location_test_results;

ROLLBACK;
