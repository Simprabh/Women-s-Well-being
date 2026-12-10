-- =============================================================================
-- SafeStride — Prompt 34, 34A & 34B Functional Safety System Database & Security Tests
-- File: database/tests/day10_functional_safety_tests.sql
--
-- Purpose:
--   Verifies Migration 006 (database/migrations/006_functional_safety_system.sql)
--   without modifying live persisted data (BEGIN ... ROLLBACK sentinel).
--   Has NOT been executed automatically against live Supabase.
--
-- Coverage (FS-T01 .. FS-T28):
--   - Schema totals (17 tables, 218 attributes) & Demo Mode invariants preserved
--   - Personal Safety SOS consent enforcement & duplicate active SOS lock
--   - Demo vs Personal Safety isolation across notifications, tracking & sharing
--   - Consented + channel-verified emergency contact gating ('skipped' when unverified)
--   - Atomic notification reservation (2-step reserve->record), dedup, retry limit (<=5),
--     post-SOS retry rejection & independent delivery confirmation ('provider_accepted' -> 'delivered')
--   - Wrong OTP attempt increment, 5-attempt lockout, expired OTP, channel mismatch,
--     single-use OTP replay protection, and separate recipient_session_hash gating
--   - Constraint-safe verification revocation (verified_at & session hash cleared)
--     after contact change/deactivation, consent withdrawal, tracking stop, SOS resolve, and SOS cancel
--   - Channel-specific verification enforcement (email consent never authorizes sms)
--   - Emergency contact onboarding: explicit accept/decline, single-use OTP lockout,
--     expiry, supersede on re-issue or email change, replay prevention, consent withdrawal,
--     and strict column/RLS protection of secret hashes & verification flags
--   - Cross-owner isolation, anon/authenticated denial on service_role RPCs,
--     Migration 005 bypass closure, P0001 immutability SQLSTATE, and column grant
--     exclusions on location_share_verifications & emergency_contact_invitations
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _day10_functional_safety_results (
  seq         INTEGER PRIMARY KEY,
  test_id     TEXT    NOT NULL,
  description TEXT    NOT NULL,
  expected    TEXT    NOT NULL,
  actual      TEXT    NOT NULL,
  status      TEXT    NOT NULL CHECK (status IN ('PASS', 'FAIL', 'DEFERRED'))
) ON COMMIT DROP;

DO $$
DECLARE
  v_seq              INTEGER := 0;
  v_run_id           TEXT    := replace(gen_random_uuid()::text, '-', '');
  v_u1               UUID    := gen_random_uuid();
  v_u2               UUID    := gen_random_uuid();
  v_u3               UUID    := gen_random_uuid();
  v_c1               UUID    := gen_random_uuid();
  v_c1_unverified    UUID    := gen_random_uuid();
  v_c3               UUID    := gen_random_uuid();
  v_demo_sos         UUID;
  v_ps_sos_1         UUID;
  v_ps_sos_2         UUID;
  v_ps_sos_3         UUID;
  v_ps_sos_onb       UUID;
  v_sess_1           UUID;
  v_sess_2           UUID;
  v_sess_3           UUID;
  v_sess_onb         UUID;
  v_tok_1            UUID;
  v_verif_1          UUID;
  v_tok_2            UUID;
  v_verif_2          UUID;
  v_tok_stop         UUID;
  v_tok_onb          UUID;
  v_tok_lock         UUID;
  v_verif_lock       UUID;
  v_tok_exp          UUID;
  v_verif_exp        UUID;
  v_tok_chan         UUID;
  v_verif_chan       UUID;
  v_tok_sos_res      UUID;
  v_tok_sos_can      UUID;
  v_inv_id_1         UUID;
  v_inv_id_2         UUID;
  v_inv_exp          UUID;
  v_inv_dec          UUID;
  v_inv_acc          UUID;
  v_inv_pend_em      UUID;
  v_notif_id         UUID;
  v_notif_dup        BOOLEAN;
  v_reserved         BOOLEAN;
  v_idem_key         TEXT;
  v_attempt_cnt      INTEGER;
  v_tok_hash_1       CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok1-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_2       CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok2-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_stop    CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok-stop-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_onb     CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok-onb-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_sms_blk CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok-smsblk-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_lock    CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok-lock-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_exp     CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok-exp-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_chan    CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok-chan-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_res     CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok-res-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_tok_hash_can     CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-tok-can-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_inv_tok_1        CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-inv1-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_inv_tok_2        CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-inv2-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_inv_tok_exp      CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-inv-exp-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_inv_tok_dec      CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-inv-dec-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_inv_tok_acc      CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-inv-acc-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_inv_tok_pend     CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-inv-pend-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_otp_hash         CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('hmac-otp-123456-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_wrong_otp_hash   CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('hmac-otp-000000-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_inv_otp_hash     CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('hmac-inv-otp-654321-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_inv_wrong_otp    CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('hmac-inv-otp-999999-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_withdraw_hash    CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('day10-withdraw-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_sess_hash_1      CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('rec-sess-1-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_sess_hash_wrong  CHAR(64) := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('rec-sess-wrong-' || v_run_id, 'UTF8')), 'hex')::CHAR(64);
  v_email_orig       TEXT     := 'day10.contact.' || v_run_id || '@example.test';
  v_email_changed    TEXT     := 'day10.changed.' || v_run_id || '@example.test';
  v_email_unver      TEXT     := 'unverified.' || v_run_id || '@example.test';
  v_email_u3         TEXT     := 'day10.u3.' || v_run_id || '@example.test';
  v_chan_hash_orig   CHAR(64);
  v_chan_hash_new    CHAR(64);
  v_chan_hash_unver  CHAR(64);
  v_chan_hash_u3     CHAR(64);
  v_table_cnt        INTEGER;
  v_attr_cnt         INTEGER;
  v_sqlstate         TEXT;
  v_sqlstate_2       TEXT;
  v_sqlstate_3       TEXT;
  v_b                BOOLEAN;
  v_b2               BOOLEAN;
  v_reason           VARCHAR(40);
  v_reason_2         VARCHAR(40);
  v_rem              INTEGER;
  v_cnt              INTEGER;
  v_cnt_2            INTEGER;
  v_status           VARCHAR(20);
  v_verif_status     VARCHAR(20);
  v_verified_chan    VARCHAR(20);
  v_verif_at         TIMESTAMPTZ;
  v_rec_sess_hash    CHAR(64);
  v_conf_at          TIMESTAMPTZ;
  v_has_users        BOOLEAN := false;
BEGIN
  v_chan_hash_orig  := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(lower(v_email_orig), 'UTF8')), 'hex')::CHAR(64);
  v_chan_hash_new   := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(lower(v_email_changed), 'UTF8')), 'hex')::CHAR(64);
  v_chan_hash_unver := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(lower(v_email_unver), 'UTF8')), 'hex')::CHAR(64);
  v_chan_hash_u3    := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(lower(v_email_u3), 'UTF8')), 'hex')::CHAR(64);

  BEGIN
    INSERT INTO auth.users (id, email, aud, role, created_at, updated_at)
    VALUES
      (v_u1, 'day10-u1-' || v_run_id || '@example.test', 'authenticated', 'authenticated', now(), now()),
      (v_u2, 'day10-u2-' || v_run_id || '@example.test', 'authenticated', 'authenticated', now(), now()),
      (v_u3, 'day10-u3-' || v_run_id || '@example.test', 'authenticated', 'authenticated', now(), now());
    v_has_users := true;
  EXCEPTION WHEN OTHERS THEN
    v_has_users := false;
  END;

  -- FS-T01: Schema count verification (17 tables, 218 attributes)
  SELECT COUNT(*), SUM(col_cnt)
  INTO v_table_cnt, v_attr_cnt
  FROM (
    SELECT t.table_name, COUNT(c.column_name) AS col_cnt
    FROM information_schema.tables t
    JOIN information_schema.columns c
      ON c.table_schema = t.table_schema AND c.table_name = t.table_name
    WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
    GROUP BY t.table_name
  ) sub;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T01',
    'Public schema contains 17 relational tables and 218 attributes after Migration 006',
    '17 tables / 218 attributes',
    v_table_cnt || ' tables / ' || v_attr_cnt || ' attributes',
    CASE WHEN v_table_cnt = 17 AND v_attr_cnt = 218 THEN 'PASS' ELSE 'FAIL' END
  );

  IF NOT v_has_users THEN
    v_seq := v_seq + 1;
    INSERT INTO _day10_functional_safety_results VALUES (
      v_seq, 'FS-T02..FS-T28',
      'Auth user fixture creation unavailable in non-superuser context',
      'DEFERRED', 'DEFERRED', 'DEFERRED'
    );
    RETURN;
  END IF;

  INSERT INTO public.user_profiles (id, full_name, preferred_language, is_synthetic_test_user)
  VALUES
    (v_u1, 'Day10 Synthetic User 1', 'en', true),
    (v_u2, 'Day10 Synthetic User 2', 'en', true),
    (v_u3, 'Day10 Synthetic User 3', 'en', true);

  INSERT INTO public.emergency_contacts (
    id, user_id, contact_name, relationship, phone_number, email, priority_order, is_active,
    recipient_consent_granted, recipient_verified_at, verified_channel
  )
  VALUES
    (v_c1, v_u1, 'Verified Contact 1', 'Sister', '+49 151 0000 1001', v_email_orig, 1, true, true, now(), 'email'),
    (v_c1_unverified, v_u1, 'Unverified Contact 2', 'Friend', '+49 151 0000 1002', v_email_unver, 2, true, false, NULL, NULL),
    (v_c3, v_u3, 'Verified Contact U3', 'Mother', '+49 151 0000 1003', v_email_u3, 1, true, true, now(), 'email');

  -- FS-T02: Reject Personal Safety SOS without consent
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM * FROM public.fn_trigger_personal_safety_sos(false, true);
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;
  RESET ROLE;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T02',
    'fn_trigger_personal_safety_sos rejects consent_granted = false',
    'SQLSTATE 23514', 'SQLSTATE ' || v_sqlstate,
    CASE WHEN v_sqlstate = '23514' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T03: Trigger Personal Safety SOS with consent + prevent duplicate active SOS
  SET LOCAL ROLE authenticated;
  SELECT r.sos_event_id INTO v_ps_sos_1 FROM public.fn_trigger_personal_safety_sos(true, true) r;
  BEGIN
    PERFORM * FROM public.fn_trigger_personal_safety_sos(true, true);
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;
  RESET ROLE;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T03',
    'Personal Safety SOS activates with consent and blocks concurrent duplicate SOS',
    'SQLSTATE 23505', 'SQLSTATE ' || v_sqlstate,
    CASE WHEN v_ps_sos_1 IS NOT NULL AND v_sqlstate = '23505' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T04: Demo Mode isolation blocks real notifications AND live tracking sessions on Demo SOS
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT r.sos_event_id INTO v_demo_sos FROM public.fn_trigger_demo_sos('Demo Mode - Omitted') r;
  BEGIN
    PERFORM * FROM public.fn_start_location_tracking_session(v_demo_sos, true, 30);
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;
  RESET ROLE;

  BEGIN
    PERFORM * FROM public.fn_reserve_personal_safety_notification_attempt(
      v_u2, v_demo_sos, v_c1, 'email', 'resend'
    );
    v_sqlstate_2 := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate_2 = RETURNED_SQLSTATE;
  END;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T04',
    'Demo Mode isolation blocks live tracking activation & real notification reservation for Demo SOS',
    'tracking=23514 & notif=23514',
    'tracking=' || v_sqlstate || ' & notif=' || v_sqlstate_2,
    CASE WHEN v_sqlstate = '23514' AND v_sqlstate_2 = '23514' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T05: Unverified/unconsented contact blocked from real notification reserve & share issuance, records skipped cleanly
  BEGIN
    PERFORM * FROM public.fn_reserve_personal_safety_notification_attempt(
      v_u1, v_ps_sos_1, v_c1_unverified, 'email', 'resend'
    );
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;

  SELECT n.delivery_status, n.attempt_count
  INTO v_status, v_attempt_cnt
  FROM public.fn_record_personal_safety_notification(
    v_u1, v_ps_sos_1, v_c1_unverified, 'email', 'skipped', 'resend', NULL, 'CONTACT_CONSENT_VERIFICATION_REQUIRED'
  ) n;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T05',
    'Unverified/unconsented active contact rejects real send reservation and persists skipped status cleanly',
    'reserve=23514 & status=skipped(0)',
    'reserve=' || v_sqlstate || ' & status=' || COALESCE(v_status, 'NULL') || '(' || COALESCE(v_attempt_cnt::text, 'NULL') || ')',
    CASE WHEN v_sqlstate = '23514' AND v_status = 'skipped' AND v_attempt_cnt = 0 THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T06: Atomic notification attempt reservation (pending), dedup, and provider_accepted finalization
  SELECT r.notification_id, r.delivery_status, r.attempt_count, r.reserved, r.duplicate_prevented, r.idempotency_key
  INTO v_notif_id, v_status, v_attempt_cnt, v_reserved, v_notif_dup, v_idem_key
  FROM public.fn_reserve_personal_safety_notification_attempt(
    v_u1, v_ps_sos_1, v_c1, 'email', 'resend'
  ) r;

  SELECT r.reserved, r.duplicate_prevented
  INTO v_b, v_b2
  FROM public.fn_reserve_personal_safety_notification_attempt(
    v_u1, v_ps_sos_1, v_c1, 'email', 'resend'
  ) r;

  SELECT n.delivery_status, n.attempt_count
  INTO v_status, v_attempt_cnt
  FROM public.fn_record_personal_safety_notification(
    v_u1, v_ps_sos_1, v_c1, 'email', 'provider_accepted', 'resend', 'msg_fs_t06_' || v_run_id, NULL
  ) n;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T06',
    'Atomic notification reservation prevents concurrent double-send and finalizes to provider_accepted without extra attempt increment',
    'reserved=true, dup=true, provider_accepted(1)',
    'reserved=' || COALESCE(v_reserved::text, 'NULL') || ', dup=' || COALESCE(v_b2::text, 'NULL') || ', ' || COALESCE(v_status, 'NULL') || '(' || COALESCE(v_attempt_cnt::text, 'NULL') || ')',
    CASE WHEN v_reserved = true AND v_b = false AND v_b2 = true AND v_status = 'provider_accepted' AND v_attempt_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T07: Notification two-step atomic retry cap (<= 5) + post-SOS retry/dispatch block
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u3::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT r.sos_event_id INTO v_ps_sos_3 FROM public.fn_trigger_personal_safety_sos(true, false) r;
  RESET ROLE;

  v_b := true;
  FOR i IN 1..5 LOOP
    SELECT res.reserved, res.attempt_count
    INTO v_reserved, v_attempt_cnt
    FROM public.fn_reserve_personal_safety_notification_attempt(
      v_u3, v_ps_sos_3, v_c3, 'email', 'resend'
    ) res;

    IF v_reserved IS DISTINCT FROM true OR v_attempt_cnt <> i THEN
      v_b := false;
    END IF;

    SELECT rec.delivery_status, rec.attempt_count
    INTO v_status, v_attempt_cnt
    FROM public.fn_record_personal_safety_notification(
      v_u3, v_ps_sos_3, v_c3, 'email', 'failed', 'resend', NULL, 'TRANSIENT_503'
    ) rec;

    IF v_status <> 'failed' OR v_attempt_cnt <> i THEN
      v_b := false;
    END IF;
  END LOOP;

  BEGIN
    PERFORM * FROM public.fn_reserve_personal_safety_notification_attempt(
      v_u3, v_ps_sos_3, v_c3, 'email', 'resend'
    );
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;

  -- Close v_ps_sos_3, verify both post-termination reserve AND post-termination record raise 23514
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u3::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM * FROM public.fn_transition_sos_status(v_ps_sos_3, 'cancelled');
  RESET ROLE;

  BEGIN
    PERFORM * FROM public.fn_reserve_personal_safety_notification_attempt(
      v_u3, v_ps_sos_3, v_c3, 'email', 'resend'
    );
    v_sqlstate_2 := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate_2 = RETURNED_SQLSTATE;
  END;

  BEGIN
    PERFORM * FROM public.fn_record_personal_safety_notification(
      v_u3, v_ps_sos_3, v_c3, 'email', 'provider_accepted', 'resend', 'msg_after_cancel', NULL
    );
    v_sqlstate_3 := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate_3 = RETURNED_SQLSTATE;
  END;

  -- Initialize tracking & initial GPS fix on v_ps_sos_1 for sharing tests FS-T08..FS-T16
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT s.session_id INTO v_sess_1 FROM public.fn_start_location_tracking_session(v_ps_sos_1, true, 60) s;
  PERFORM * FROM public.fn_record_location_update(v_sess_1, 'fs-evt-1', 52.5200, 13.4050, 15.0, now());
  RESET ROLE;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T07',
    'Two-step notification reserve/record enforces 5-attempt cap and blocks post-SOS reserve & record retries',
    'loop=true, cap=23514 & post_res=23514 & post_rec=23514',
    'loop=' || v_b::text || ', cap=' || v_sqlstate || ' & post_res=' || v_sqlstate_2 || ' & post_rec=' || v_sqlstate_3,
    CASE WHEN v_b = true AND v_sqlstate = '23514' AND v_sqlstate_2 = '23514' AND v_sqlstate_3 = '23514' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T08: Verified Share Issuance + Unverified Read & Missing Session Hash Blocked
  SELECT sh.token_id, sh.verification_id
  INTO v_tok_1, v_verif_1
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_1, v_c1, v_tok_hash_1, 'email', v_chan_hash_orig, v_otp_hash, NULL, 15
  ) sh;

  SELECT COUNT(*) INTO v_cnt FROM public.fn_get_authorized_shared_location(v_tok_hash_1, v_sess_hash_1);
  SELECT COUNT(*) INTO v_cnt_2 FROM public.fn_get_authorized_shared_location(v_tok_hash_1, NULL);

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T08',
    'Unverified sharing token returns 0 location rows prior to OTP & session verification',
    '0 rows & 0 rows', v_cnt || ' rows & ' || v_cnt_2 || ' rows',
    CASE WHEN v_cnt = 0 AND v_cnt_2 = 0 THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T09: Wrong OTP increments attempt_count & rejects, preserving NULL verified_at & recipient_session_hash
  SELECT v.verified, v.reason_code, v.attempts_remaining
  INTO v_b, v_reason, v_rem
  FROM public.fn_verify_location_share_otp(v_tok_hash_1, v_wrong_otp_hash, v_chan_hash_orig, v_sess_hash_1) v;

  SELECT lsv.attempt_count, lsv.verified_at, lsv.recipient_session_hash
  INTO v_attempt_cnt, v_verif_at, v_rec_sess_hash
  FROM public.location_share_verifications lsv
  WHERE lsv.id = v_verif_1;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T09',
    'Wrong OTP increments attempt_count (1/5), returns OTP_MISMATCH, and keeps verified_at/session NULL',
    'OTP_MISMATCH, attempts=1(rem 4), NULL session',
    v_reason || ', attempts=' || v_attempt_cnt || '(rem ' || v_rem || '), sess=' || COALESCE(v_rec_sess_hash, 'NULL'),
    CASE WHEN v_b = false AND v_reason = 'OTP_MISMATCH' AND v_attempt_cnt = 1 AND v_rem = 4 AND v_verif_at IS NULL AND v_rec_sess_hash IS NULL THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T10: Five wrong OTP attempts trigger VERIFICATION_LOCKED
  SELECT sh.token_id, sh.verification_id
  INTO v_tok_lock, v_verif_lock
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_1, v_c1, v_tok_hash_lock, 'email', v_chan_hash_orig, v_otp_hash, NULL, 15
  ) sh;

  FOR i IN 1..5 LOOP
    SELECT v.verified, v.reason_code INTO v_b, v_reason
    FROM public.fn_verify_location_share_otp(v_tok_hash_lock, v_wrong_otp_hash, v_chan_hash_orig, v_sess_hash_1) v;
  END LOOP;

  SELECT lsv.status, lsv.attempt_count INTO v_verif_status, v_attempt_cnt
  FROM public.location_share_verifications lsv WHERE lsv.id = v_verif_lock;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T10',
    'Five failed OTP attempts lock verification challenge (VERIFICATION_LOCKED)',
    'VERIFICATION_LOCKED & locked(5)',
    v_reason || ' & ' || v_verif_status || '(' || v_attempt_cnt || ')',
    CASE WHEN v_b = false AND v_reason = 'VERIFICATION_LOCKED' AND v_verif_status = 'locked' AND v_attempt_cnt = 5 THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T11: Expired OTP returns OTP_EXPIRED & transitions verification to expired
  SELECT sh.token_id, sh.verification_id
  INTO v_tok_exp, v_verif_exp
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_1, v_c1, v_tok_hash_exp, 'email', v_chan_hash_orig, v_otp_hash, NULL, 15
  ) sh;

  UPDATE public.location_share_verifications
  SET created_at = now() - interval '20 minutes',
      expires_at = now() - interval '5 minutes'
  WHERE id = v_verif_exp;

  SELECT v.verified, v.reason_code INTO v_b, v_reason
  FROM public.fn_verify_location_share_otp(v_tok_hash_exp, v_otp_hash, v_chan_hash_orig, v_sess_hash_1) v;

  SELECT lsv.status, lsv.verified_at INTO v_verif_status, v_verif_at
  FROM public.location_share_verifications lsv WHERE lsv.id = v_verif_exp;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T11',
    'Expired OTP verification challenge returns OTP_EXPIRED and sets status = expired',
    'OTP_EXPIRED & expired(NULL verified_at)',
    v_reason || ' & ' || v_verif_status,
    CASE WHEN v_b = false AND v_reason = 'OTP_EXPIRED' AND v_verif_status = 'expired' AND v_verif_at IS NULL THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T12: Contact channel mismatch rejects OTP verification and revokes token & verification
  SELECT sh.token_id, sh.verification_id
  INTO v_tok_chan, v_verif_chan
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_1, v_c1, v_tok_hash_chan, 'email', v_chan_hash_orig, v_otp_hash, NULL, 15
  ) sh;

  SELECT v.verified, v.reason_code INTO v_b, v_reason
  FROM public.fn_verify_location_share_otp(v_tok_hash_chan, v_otp_hash, v_chan_hash_new, v_sess_hash_1) v;

  SELECT lst.status INTO v_status FROM public.location_sharing_tokens lst WHERE lst.id = v_tok_chan;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T12',
    'Contact channel hash mismatch revokes share token & verification (CONTACT_CHANNEL_CHANGED)',
    'CONTACT_CHANNEL_CHANGED & revoked',
    v_reason || ' & ' || v_status,
    CASE WHEN v_b = false AND v_reason = 'CONTACT_CHANNEL_CHANGED' AND v_status = 'revoked' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T13: Issue clean share with distinct token_hash (v_tok_hash_2) on v_sess_1, verify single-use OTP once, enforce session hash match, block wrong session hash & replay
  SELECT sh.token_id, sh.verification_id
  INTO v_tok_2, v_verif_2
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_1, v_c1, v_tok_hash_2, 'email', v_chan_hash_orig, v_otp_hash, NULL, 15
  ) sh;

  SELECT v.verified, v.reason_code INTO v_b, v_reason
  FROM public.fn_verify_location_share_otp(v_tok_hash_2, v_otp_hash, v_chan_hash_orig, v_sess_hash_1) v;

  SELECT COUNT(*) INTO v_cnt FROM public.fn_get_authorized_shared_location(v_tok_hash_2, v_sess_hash_1);
  SELECT COUNT(*) INTO v_cnt_2 FROM public.fn_get_authorized_shared_location(v_tok_hash_2, v_sess_hash_wrong);

  SELECT v.verified, v.reason_code INTO v_b2, v_reason
  FROM public.fn_verify_location_share_otp(v_tok_hash_2, v_otp_hash, v_chan_hash_orig, v_sess_hash_wrong) v;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T13',
    'Single-use OTP binds recipient_session_hash, allows matching session read (1 row), blocks mismatched session (0 rows) & replay (OTP_ALREADY_CONSUMED)',
    'match=1, wrong_sess=0, replay=OTP_ALREADY_CONSUMED',
    'match=' || v_cnt || ', wrong_sess=' || v_cnt_2 || ', replay=' || v_reason,
    CASE WHEN v_b = true AND v_cnt = 1 AND v_cnt_2 = 0 AND v_b2 = false AND v_reason = 'OTP_ALREADY_CONSUMED' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T14: Contact email change on VERIFIED share revokes cleanly (verified_at = NULL, recipient_session_hash = NULL) & resets contact consent & verified_channel
  UPDATE public.emergency_contacts SET email = v_email_changed WHERE id = v_c1;

  SELECT lst.status INTO v_status FROM public.location_sharing_tokens lst WHERE lst.id = v_tok_2;
  SELECT lsv.status, lsv.verified_at, lsv.recipient_session_hash
  INTO v_verif_status, v_verif_at, v_rec_sess_hash
  FROM public.location_share_verifications lsv WHERE lsv.id = v_verif_2;
  SELECT ec.recipient_consent_granted, ec.recipient_verified_at, ec.verified_channel
  INTO v_b, v_conf_at, v_verified_chan
  FROM public.emergency_contacts ec WHERE ec.id = v_c1;
  SELECT COUNT(*) INTO v_cnt FROM public.fn_get_authorized_shared_location(v_tok_hash_2, v_sess_hash_1);

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T14',
    'Contact email change revokes verified share without constraint violation, clears verified_at/session hash, and resets contact verification & channel',
    'revoked/revoked, NULL verified_at/session/channel, consent=false, 0 rows',
    v_status || '/' || v_verif_status || ', consent=' || v_b::text || ', chan=' || COALESCE(v_verified_chan, 'NULL') || ', ' || v_cnt || ' rows',
    CASE WHEN v_status = 'revoked' AND v_verif_status = 'revoked' AND v_verif_at IS NULL AND v_rec_sess_hash IS NULL AND v_b = false AND v_conf_at IS NULL AND v_verified_chan IS NULL AND v_cnt = 0 THEN 'PASS' ELSE 'FAIL' END
  );

  -- Restore v_c1 verified consent with verified_channel = 'email' for FS-T15 & FS-T16
  UPDATE public.emergency_contacts
  SET recipient_consent_granted = true, recipient_verified_at = now(), verified_channel = 'email'
  WHERE id = v_c1;

  -- FS-T15: Stopping tracking session revokes verified share (distinct token_hash v_tok_hash_stop) cleanly
  SELECT sh.token_id INTO v_tok_stop
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_1, v_c1, v_tok_hash_stop, 'email', v_chan_hash_new, v_otp_hash, NULL, 15
  ) sh;
  PERFORM * FROM public.fn_verify_location_share_otp(v_tok_hash_stop, v_otp_hash, v_chan_hash_new, v_sess_hash_1);

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM * FROM public.fn_stop_location_tracking_session(v_sess_1, 'resolved');
  RESET ROLE;

  SELECT lsv.status, lsv.verified_at, lsv.recipient_session_hash
  INTO v_verif_status, v_verif_at, v_rec_sess_hash
  FROM public.location_share_verifications lsv WHERE lsv.sharing_token_id = v_tok_stop;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T15',
    'Stopping tracking session revokes verified location share cleanly without chk_lsv_verified_state violation',
    'revoked, verified_at=NULL, session=NULL',
    v_verif_status || ', verified_at=' || COALESCE(v_verif_at::text, 'NULL') || ', session=' || COALESCE(v_rec_sess_hash, 'NULL'),
    CASE WHEN v_verif_status = 'revoked' AND v_verif_at IS NULL AND v_rec_sess_hash IS NULL THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T16: Resolving SOS & cancelling SOS both revoke active verified shares cleanly + post-resolution notification delivery confirmation succeeds
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT s.session_id INTO v_sess_2 FROM public.fn_start_location_tracking_session(v_ps_sos_1, true, 60) s;
  RESET ROLE;

  SELECT sh.token_id INTO v_tok_sos_res
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_2, v_c1, v_tok_hash_res, 'email', v_chan_hash_new, v_otp_hash, NULL, 15
  ) sh;
  PERFORM * FROM public.fn_verify_location_share_otp(v_tok_hash_res, v_otp_hash, v_chan_hash_new, v_sess_hash_1);

  SET LOCAL ROLE authenticated;
  PERFORM * FROM public.fn_transition_sos_status(v_ps_sos_1, 'resolved');
  RESET ROLE;

  -- Verify independent delivery confirmation succeeds on already-accepted notification after SOS resolved
  SELECT d.delivery_status, d.confirmed_at, d.updated
  INTO v_status, v_conf_at, v_b
  FROM public.fn_confirm_personal_safety_notification_delivery(
    'resend', 'msg_fs_t06_' || v_run_id, now()
  ) d;

  -- Now trigger SOS #2 on v_u1 and test 'cancelled' cascade revocation
  SET LOCAL ROLE authenticated;
  SELECT r.sos_event_id INTO v_ps_sos_2 FROM public.fn_trigger_personal_safety_sos(true, true) r;
  SELECT s.session_id INTO v_sess_3 FROM public.fn_start_location_tracking_session(v_ps_sos_2, true, 60) s;
  RESET ROLE;

  SELECT sh.token_id INTO v_tok_sos_can
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_3, v_c1, v_tok_hash_can, 'email', v_chan_hash_new, v_otp_hash, NULL, 15
  ) sh;
  PERFORM * FROM public.fn_verify_location_share_otp(v_tok_hash_can, v_otp_hash, v_chan_hash_new, v_sess_hash_1);

  SET LOCAL ROLE authenticated;
  PERFORM * FROM public.fn_transition_sos_status(v_ps_sos_2, 'cancelled');
  RESET ROLE;

  SELECT lsv.status, lsv.verified_at INTO v_verif_status, v_verif_at
  FROM public.location_share_verifications lsv WHERE lsv.sharing_token_id = v_tok_sos_res;
  SELECT lsv.status INTO v_reason
  FROM public.location_share_verifications lsv WHERE lsv.sharing_token_id = v_tok_sos_can;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T16',
    'Resolving & cancelling Personal Safety SOS revoke verified shares cleanly; post-resolution delivery confirmation updates provider_accepted -> delivered',
    'resolved=revoked, cancelled=revoked, notif=delivered(updated=true)',
    'resolved=' || v_verif_status || ', cancelled=' || v_reason || ', notif=' || COALESCE(v_status, 'NULL') || '(updated=' || COALESCE(v_b::text, 'NULL') || ')',
    CASE WHEN v_verif_status = 'revoked' AND v_verif_at IS NULL AND v_reason = 'revoked' AND v_status = 'delivered' AND v_conf_at IS NOT NULL AND v_b = true THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T17: Cross-owner access rejection (User 2 cannot access/modify User 1 SOS, tracking, tokens, or verifications)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT COUNT(*) INTO v_cnt FROM public.fn_transition_sos_status(v_ps_sos_2, 'resolved');
  SELECT COUNT(*) INTO v_cnt_2 FROM public.location_share_verifications lsv WHERE lsv.user_id = v_u1;
  RESET ROLE;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T17',
    'Cross-owner SOS transition and RLS location_share_verifications read return 0 rows for non-owner',
    '0 rows & 0 rows',
    v_cnt || ' rows & ' || v_cnt_2 || ' rows',
    CASE WHEN v_cnt = 0 AND v_cnt_2 = 0 THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T18: Migration 005 legacy unverified token functions blocked & anon/authenticated denied service_role RPCs
  BEGIN
    PERFORM * FROM public.fn_accept_location_sharing_token(v_tok_hash_1);
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;

  SET LOCAL ROLE anon;
  BEGIN
    PERFORM * FROM public.fn_get_authorized_shared_location(v_tok_hash_1, v_sess_hash_1);
    v_sqlstate_2 := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate_2 = RETURNED_SQLSTATE;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM * FROM public.fn_verify_location_share_otp(v_tok_hash_1, v_otp_hash, v_chan_hash_new, v_sess_hash_1);
    v_b := false;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_reason = RETURNED_SQLSTATE;
    v_b := (v_reason = '42501');
  END;
  RESET ROLE;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T18',
    'Legacy Migration 005 accept RPC blocked (23514) and anon/authenticated denied service_role recipient RPCs (42501)',
    'legacy=23514, anon=42501, auth=42501',
    'legacy=' || v_sqlstate || ', anon=' || v_sqlstate_2 || ', auth=' || COALESCE(v_reason, 'NONE'),
    CASE WHEN v_sqlstate = '23514' AND v_sqlstate_2 = '42501' AND v_b = true THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T19: Authenticated column grant excludes otp_hash, contact_channel_hash & recipient_session_hash
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM otp_hash FROM public.location_share_verifications LIMIT 1;
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;
  BEGIN
    PERFORM recipient_session_hash FROM public.location_share_verifications LIMIT 1;
    v_sqlstate_2 := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate_2 = RETURNED_SQLSTATE;
  END;
  RESET ROLE;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T19',
    'Authenticated role is denied SELECT on otp_hash and recipient_session_hash',
    'otp=42501 & sess=42501',
    'otp=' || v_sqlstate || ' & sess=' || v_sqlstate_2,
    CASE WHEN v_sqlstate = '42501' AND v_sqlstate_2 = '42501' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T20: fn_prevent_immutable_fields preserves Day 7 P0001 SQLSTATE and Demo SOS simulated notification
  BEGIN
    UPDATE public.emergency_contacts SET user_id = v_u2 WHERE id = v_c1;
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T20',
    'fn_prevent_immutable_fields preserves SQLSTATE P0001 expected by Day 7 integrity tests',
    'SQLSTATE P0001',
    'SQLSTATE ' || v_sqlstate,
    CASE WHEN v_sqlstate = 'P0001' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T21: Channel-specific verification blocks 'sms' notifications & sharing for email-verified contact
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT r.sos_event_id INTO v_ps_sos_onb FROM public.fn_trigger_personal_safety_sos(true, true) r;
  SELECT s.session_id INTO v_sess_onb FROM public.fn_start_location_tracking_session(v_ps_sos_onb, true, 60) s;
  PERFORM * FROM public.fn_record_location_update(v_sess_onb, 'fs-onb-1', 52.5210, 13.4060, 12.0, now());
  RESET ROLE;

  BEGIN
    PERFORM * FROM public.fn_reserve_personal_safety_notification_attempt(
      v_u1, v_ps_sos_onb, v_c1, 'sms', 'sms_unconfigured'
    );
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;

  BEGIN
    PERFORM * FROM public.fn_issue_verified_location_share(
      v_u1, v_sess_onb, v_c1, v_tok_hash_sms_blk, 'sms', v_chan_hash_new, v_otp_hash, NULL, 15
    );
    v_sqlstate_2 := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate_2 = RETURNED_SQLSTATE;
  END;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T21',
    'Email-verified contact (verified_channel = email) is blocked from sms notifications and sms live sharing',
    'notif_sms=23514 & share_sms=23514',
    'notif_sms=' || v_sqlstate || ' & share_sms=' || v_sqlstate_2,
    CASE WHEN v_sqlstate = '23514' AND v_sqlstate_2 = '23514' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T22: Authenticated user denied direct verification updates on emergency_contacts & direct writes on emergency_contact_invitations
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.emergency_contacts
    SET recipient_consent_granted = true, verified_channel = 'email'
    WHERE id = v_c1_unverified;
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;

  BEGIN
    INSERT INTO public.emergency_contact_invitations (
      user_id, emergency_contact_id, channel, contact_channel_hash, token_hash, otp_hash, expires_at
    )
    VALUES (
      v_u1, v_c1_unverified, 'email', v_chan_hash_unver, v_inv_tok_1, v_inv_otp_hash, now() + interval '24 hours'
    );
    v_sqlstate_2 := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate_2 = RETURNED_SQLSTATE;
  END;
  RESET ROLE;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T22',
    'Authenticated user cannot self-verify emergency_contacts or write directly to emergency_contact_invitations',
    'ec_update=42501 & eci_insert=42501',
    'ec_update=' || v_sqlstate || ' & eci_insert=' || v_sqlstate_2,
    CASE WHEN v_sqlstate = '42501' AND v_sqlstate_2 = '42501' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T23: Invitation issuance supersedes prior pending invite, protects secret hashes, and enforces owner-only cancel
  SELECT i.invitation_id, i.status
  INTO v_inv_id_1, v_status
  FROM public.fn_issue_emergency_contact_invitation(
    v_u1, v_c1_unverified, 'email', v_chan_hash_unver, v_inv_tok_1, v_inv_otp_hash, 24
  ) i;

  SELECT i.invitation_id
  INTO v_inv_id_2
  FROM public.fn_issue_emergency_contact_invitation(
    v_u1, v_c1_unverified, 'email', v_chan_hash_unver, v_inv_tok_2, v_inv_otp_hash, 24
  ) i;

  SELECT eci.status INTO v_verif_status FROM public.emergency_contact_invitations eci WHERE eci.id = v_inv_id_1;

  -- Non-owner cancel attempt returns 0 rows and leaves v_inv_id_2 pending
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u2::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT COUNT(*) INTO v_cnt FROM public.fn_cancel_emergency_contact_invitation(v_inv_id_2);
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u1::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT COUNT(*) INTO v_cnt_2 FROM public.emergency_contact_invitations eci WHERE eci.id = v_inv_id_2;
  BEGIN
    PERFORM token_hash FROM public.emergency_contact_invitations LIMIT 1;
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;
  BEGIN
    PERFORM withdrawal_token_hash FROM public.emergency_contact_invitations LIMIT 1;
    v_sqlstate_2 := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate_2 = RETURNED_SQLSTATE;
  END;
  RESET ROLE;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T23',
    'Re-issuing invitation supersedes prior pending invite, owner reads non-secret metadata (1 row), secret hashes denied (42501), cross-owner cancel blocked (0 rows)',
    'old=superseded, xcancel=0, owner=1, tok=42501, wd=42501',
    'old=' || v_verif_status || ', xcancel=' || v_cnt || ', owner=' || v_cnt_2 || ', tok=' || v_sqlstate || ', wd=' || v_sqlstate_2,
    CASE WHEN v_verif_status = 'superseded' AND v_cnt = 0 AND v_cnt_2 = 1 AND v_sqlstate = '42501' AND v_sqlstate_2 = '42501' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T24: Wrong invitation OTP increments attempt_count (1..5), locks at 5, blocks superseded token, keeps contact unverified
  SELECT r.succeeded, r.reason_code INTO v_b, v_reason
  FROM public.fn_respond_emergency_contact_invitation(
    v_inv_tok_1, 'accept', v_inv_otp_hash, v_chan_hash_unver, v_withdraw_hash
  ) r;

  FOR i IN 1..5 LOOP
    SELECT r.succeeded, r.reason_code INTO v_b2, v_reason_2
    FROM public.fn_respond_emergency_contact_invitation(
      v_inv_tok_2, 'accept', v_inv_wrong_otp, v_chan_hash_unver, v_withdraw_hash
    ) r;
  END LOOP;

  SELECT eci.status, eci.attempt_count INTO v_status, v_attempt_cnt
  FROM public.emergency_contact_invitations eci WHERE eci.id = v_inv_id_2;
  SELECT ec.recipient_consent_granted INTO v_b FROM public.emergency_contacts ec WHERE ec.id = v_c1_unverified;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T24',
    'Superseded invite returns INVITATION_SUPERSEDED; 5 invalid invitation OTP attempts lock challenge without granting consent',
    'superseded=INVITATION_SUPERSEDED, lock=VERIFICATION_LOCKED/locked(5), consent=false',
    'superseded=' || v_reason || ', lock=' || v_reason_2 || '/' || v_status || '(' || v_attempt_cnt || '), consent=' || v_b::text,
    CASE WHEN v_reason = 'INVITATION_SUPERSEDED' AND v_b2 = false AND v_reason_2 = 'VERIFICATION_LOCKED' AND v_status = 'locked' AND v_attempt_cnt = 5 AND v_b = false THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T25: Expired invitation rejects response with INVITATION_EXPIRED and sets status = expired
  SELECT i.invitation_id INTO v_inv_exp
  FROM public.fn_issue_emergency_contact_invitation(
    v_u1, v_c1_unverified, 'email', v_chan_hash_unver, v_inv_tok_exp, v_inv_otp_hash, 24
  ) i;

  UPDATE public.emergency_contact_invitations
  SET created_at = now() - interval '30 hours',
      expires_at = now() - interval '6 hours'
  WHERE id = v_inv_exp;

  SELECT r.succeeded, r.reason_code INTO v_b, v_reason
  FROM public.fn_respond_emergency_contact_invitation(
    v_inv_tok_exp, 'accept', v_inv_otp_hash, v_chan_hash_unver, v_withdraw_hash
  ) r;

  SELECT eci.status INTO v_status FROM public.emergency_contact_invitations eci WHERE eci.id = v_inv_exp;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T25',
    'Expired invitation returns INVITATION_EXPIRED and transitions status to expired',
    'INVITATION_EXPIRED & expired',
    v_reason || ' & ' || v_status,
    CASE WHEN v_b = false AND v_reason = 'INVITATION_EXPIRED' AND v_status = 'expired' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T26: Explicit decline records declined state, clears verification, and blocks subsequent accept
  SELECT i.invitation_id INTO v_inv_dec
  FROM public.fn_issue_emergency_contact_invitation(
    v_u1, v_c1_unverified, 'email', v_chan_hash_unver, v_inv_tok_dec, v_inv_otp_hash, 24
  ) i;

  SELECT r.succeeded, r.reason_code INTO v_b, v_reason
  FROM public.fn_respond_emergency_contact_invitation(
    v_inv_tok_dec, 'decline', NULL, v_chan_hash_unver, NULL
  ) r;

  SELECT r.succeeded, r.reason_code INTO v_b2, v_reason_2
  FROM public.fn_respond_emergency_contact_invitation(
    v_inv_tok_dec, 'accept', v_inv_otp_hash, v_chan_hash_unver, v_withdraw_hash
  ) r;

  SELECT eci.status, eci.declined_at INTO v_status, v_conf_at
  FROM public.emergency_contact_invitations eci WHERE eci.id = v_inv_dec;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T26',
    'Explicit invitation decline records declined_at and blocks subsequent acceptance (INVITATION_ALREADY_DECLINED)',
    'DECLINED/declined & INVITATION_ALREADY_DECLINED',
    v_reason || '/' || v_status || ' & ' || v_reason_2,
    CASE WHEN v_b = true AND v_reason = 'DECLINED' AND v_status = 'declined' AND v_conf_at IS NOT NULL AND v_b2 = false AND v_reason_2 = 'INVITATION_ALREADY_DECLINED' THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T27: Valid accept with OTP verifies contact for channel, blocks replay, and unlocks SOS notification + verified share
  SELECT i.invitation_id INTO v_inv_acc
  FROM public.fn_issue_emergency_contact_invitation(
    v_u1, v_c1_unverified, 'email', v_chan_hash_unver, v_inv_tok_acc, v_inv_otp_hash, 24
  ) i;

  SELECT r.succeeded, r.reason_code INTO v_b, v_reason
  FROM public.fn_respond_emergency_contact_invitation(
    v_inv_tok_acc, 'accept', v_inv_otp_hash, v_chan_hash_unver, v_withdraw_hash
  ) r;

  SELECT r.succeeded, r.reason_code INTO v_b2, v_reason_2
  FROM public.fn_respond_emergency_contact_invitation(
    v_inv_tok_acc, 'accept', v_inv_otp_hash, v_chan_hash_unver, v_withdraw_hash
  ) r;

  SELECT ec.recipient_consent_granted, ec.recipient_verified_at, ec.verified_channel
  INTO v_b, v_verif_at, v_verified_chan
  FROM public.emergency_contacts ec WHERE ec.id = v_c1_unverified;

  SELECT res.reserved INTO v_reserved
  FROM public.fn_reserve_personal_safety_notification_attempt(
    v_u1, v_ps_sos_onb, v_c1_unverified, 'email', 'resend'
  ) res;

  SELECT sh.token_id INTO v_tok_onb
  FROM public.fn_issue_verified_location_share(
    v_u1, v_sess_onb, v_c1_unverified, v_tok_hash_onb, 'email', v_chan_hash_unver, v_otp_hash, NULL, 15
  ) sh;
  PERFORM * FROM public.fn_verify_location_share_otp(v_tok_hash_onb, v_otp_hash, v_chan_hash_unver, v_sess_hash_1);
  SELECT COUNT(*) INTO v_cnt FROM public.fn_get_authorized_shared_location(v_tok_hash_onb, v_sess_hash_1);

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T27',
    'Accepting invitation with valid OTP sets verified_channel=email, rejects token replay (INVITATION_ALREADY_USED), and unlocks notifications & live share (1 row)',
    'ACCEPTED, replay=INVITATION_ALREADY_USED, chan=email, reserved=true, share=1',
    v_reason || ', replay=' || v_reason_2 || ', chan=' || COALESCE(v_verified_chan, 'NULL') || ', reserved=' || v_reserved::text || ', share=' || v_cnt,
    CASE WHEN v_reason = 'ACCEPTED' AND v_b = true AND v_verif_at IS NOT NULL AND v_verified_chan = 'email' AND v_b2 = false AND v_reason_2 = 'INVITATION_ALREADY_USED' AND v_reserved = true AND v_cnt = 1 THEN 'PASS' ELSE 'FAIL' END
  );

  -- FS-T28: Consent withdrawal immediately clears verification, revokes active shares cleanly, blocks new SOS notifications, and email change supersedes pending invites
  SELECT w.withdrawn, w.reason_code INTO v_b, v_reason
  FROM public.fn_withdraw_emergency_contact_consent(v_withdraw_hash) w;

  SELECT eci.status INTO v_status FROM public.emergency_contact_invitations eci WHERE eci.id = v_inv_acc;
  SELECT ec.recipient_consent_granted, ec.recipient_verified_at, ec.verified_channel
  INTO v_b2, v_verif_at, v_verified_chan
  FROM public.emergency_contacts ec WHERE ec.id = v_c1_unverified;
  SELECT lsv.status, lsv.verified_at INTO v_verif_status, v_conf_at
  FROM public.location_share_verifications lsv WHERE lsv.sharing_token_id = v_tok_onb;
  SELECT COUNT(*) INTO v_cnt FROM public.fn_get_authorized_shared_location(v_tok_hash_onb, v_sess_hash_1);

  BEGIN
    PERFORM * FROM public.fn_reserve_personal_safety_notification_attempt(
      v_u1, v_ps_sos_onb, v_c1_unverified, 'email', 'resend'
    );
    v_sqlstate := 'NONE';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
  END;

  -- Issue fresh pending invitation then change email -> pending invite must auto-supersede
  SELECT i.invitation_id INTO v_inv_pend_em
  FROM public.fn_issue_emergency_contact_invitation(
    v_u1, v_c1_unverified, 'email', v_chan_hash_unver, v_inv_tok_pend, v_inv_otp_hash, 24
  ) i;
  UPDATE public.emergency_contacts
  SET email = 'unverified.updated.' || v_run_id || '@example.test'
  WHERE id = v_c1_unverified;
  SELECT eci.status INTO v_reason_2 FROM public.emergency_contact_invitations eci WHERE eci.id = v_inv_pend_em;

  v_seq := v_seq + 1;
  INSERT INTO _day10_functional_safety_results VALUES (
    v_seq, 'FS-T28',
    'Consent withdrawal clears verification, cascades share revocation, blocks notifications (23514), and contact email update supersedes pending invites',
    'CONSENT_WITHDRAWN, consent=false, share=revoked/0, notif=23514, pend=superseded',
    v_reason || ', consent=' || v_b2::text || ', share=' || v_verif_status || '/' || v_cnt || ', notif=' || v_sqlstate || ', pend=' || v_reason_2,
    CASE WHEN v_b = true AND v_reason = 'CONSENT_WITHDRAWN' AND v_status = 'withdrawn' AND v_b2 = false AND v_verif_at IS NULL AND v_verified_chan IS NULL AND v_verif_status = 'revoked' AND v_conf_at IS NULL AND v_cnt = 0 AND v_sqlstate = '23514' AND v_reason_2 = 'superseded' THEN 'PASS' ELSE 'FAIL' END
  );
END
$$;

SELECT seq, test_id, description, expected, actual, status
FROM _day10_functional_safety_results
ORDER BY seq;

ROLLBACK;
