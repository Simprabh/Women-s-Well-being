-- ============================================================================
-- Day 14 / Prompt 40: Rollback-Safe Verification Script for Migration 008
-- ============================================================================
-- Run in Supabase SQL Editor AFTER applying 008_saferide_shared_mobility.sql.
-- Wrapped in BEGIN ... ROLLBACK so zero test records persist.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_table TEXT;
  v_rls BOOLEAN;
  v_anon_privs BOOLEAN;
  v_fn TEXT;
  v_driver UUID;
  v_passenger UUID;
  v_ride public.saferide_rides;
  v_booking public.saferide_bookings;
  v_failed BOOLEAN;
  v_after_ride public.saferide_rides;
  v_after_booking public.saferide_bookings;
  v_outsider UUID := gen_random_uuid();
BEGIN
  -- 1. Tables exist & RLS enabled & anon has zero privileges
  FOREACH v_table IN ARRAY ARRAY[
    'saferide_profiles',
    'saferide_rides',
    'saferide_bookings',
    'saferide_reports'
  ] LOOP
    SELECT relrowsecurity INTO v_rls
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = v_table;

    IF v_rls IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION 'CHECK FAILED: Table public.% missing or RLS disabled', v_table;
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM information_schema.role_table_grants
      WHERE table_schema = 'public'
        AND table_name = v_table
        AND grantee IN ('anon', 'PUBLIC')
    ) INTO v_anon_privs;

    IF v_anon_privs THEN
      RAISE EXCEPTION 'CHECK FAILED: Table public.% grants unexpected privileges to anon/PUBLIC', v_table;
    END IF;
  END LOOP;

  -- Explicitly deny direct mutations even if the platform default grants are broad.
  FOREACH v_table IN ARRAY ARRAY['saferide_profiles','saferide_rides','saferide_bookings'] LOOP
    IF has_table_privilege('authenticated', 'public.' || v_table, 'INSERT')
       OR has_table_privilege('authenticated', 'public.' || v_table, 'UPDATE')
       OR has_table_privilege('authenticated', 'public.' || v_table, 'DELETE') THEN
      RAISE EXCEPTION 'CHECK FAILED: direct authenticated mutation available for %', v_table;
    END IF;
  END LOOP;

  -- 2. Partial unique index preventing duplicate active bookings exists
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'saferide_bookings'
      AND indexname = 'uq_saferide_active_booking_per_passenger'
  ) THEN
    RAISE EXCEPTION 'CHECK FAILED: Missing uq_saferide_active_booking_per_passenger';
  END IF;

  -- 3. Atomic RPCs exist and are not executable by anon/PUBLIC
  FOREACH v_fn IN ARRAY ARRAY[
    'fn_saferide_upsert_profile(character varying,boolean,boolean,boolean,character varying)',
    'fn_saferide_create_ride(character varying,character varying,date,time without time zone,timestamp with time zone,smallint,character varying,character varying)',
    'fn_saferide_request_seat(uuid,smallint,character varying)',
    'fn_saferide_decide_booking(uuid,character varying)',
    'fn_saferide_cancel_booking(uuid)',
    'fn_saferide_update_ride_status(uuid,character varying)'
  ] LOOP
    IF has_function_privilege('anon', 'public.' || v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'CHECK FAILED: anon can execute public.%', v_fn;
    END IF;
  END LOOP;

  -- 4. Optional live behavioral assertions (only when >= 2 auth.users exist)
  SELECT id INTO v_driver FROM auth.users ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_passenger FROM auth.users WHERE id <> v_driver ORDER BY created_at ASC LIMIT 1;

  IF v_driver IS NULL OR v_passenger IS NULL THEN
    RAISE NOTICE 'SKIPPED behavioral row assertions: fewer than 2 rows exist in auth.users.';
    RETURN;
  END IF;

  EXECUTE 'SET LOCAL ROLE authenticated';
  IF current_user <> 'authenticated' THEN RAISE EXCEPTION 'CHECK FAILED: wrong test role'; END IF;

  -- Driver opt-in + create ride
  PERFORM set_config('request.jwt.claim.sub', v_driver::text, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_driver, 'role', 'authenticated')::TEXT, TRUE);
  PERFORM public.fn_saferide_upsert_profile('Verify Driver', TRUE, TRUE, TRUE, 'Compact hatchback');

  v_ride := public.fn_saferide_create_ride(
    'Central Station',
    'University Campus',
    (CURRENT_DATE + 2),
    TIME '09:00',
    NOW() + INTERVAL '2 days',
    1::SMALLINT,
    'Silver compact',
    'Public bus bay outside main entrance'
  );

  -- Self-booking must be rejected
  v_failed := FALSE;
  BEGIN
    PERFORM public.fn_saferide_request_seat(v_ride.id, 1::SMALLINT, NULL);
  EXCEPTION WHEN SQLSTATE '23514' THEN
    v_failed := TRUE;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'CHECK FAILED: Self-booking was not blocked';
  END IF;

  -- Passenger opt-in + request seat
  PERFORM set_config('request.jwt.claim.sub', v_passenger::text, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_passenger, 'role', 'authenticated')::TEXT, TRUE);
  PERFORM public.fn_saferide_upsert_profile('Verify Passenger', TRUE, TRUE, TRUE, NULL);
  v_booking := public.fn_saferide_request_seat(v_ride.id, 1::SMALLINT, 'At south entrance');

  -- These reads detect recursive RLS and prove participant access.
  IF NOT EXISTS (SELECT 1 FROM public.saferide_rides WHERE id = v_ride.id)
     OR NOT EXISTS (SELECT 1 FROM public.saferide_bookings WHERE id = v_booking.id) THEN
    RAISE EXCEPTION 'CHECK FAILED: participant cannot read own ride and booking';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', v_outsider::text, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_outsider, 'role', 'authenticated')::text, TRUE);
  IF EXISTS (SELECT 1 FROM public.saferide_rides WHERE id = v_ride.id)
     OR EXISTS (SELECT 1 FROM public.saferide_bookings WHERE id = v_booking.id) THEN
    RAISE EXCEPTION 'CHECK FAILED: non-member can view another participant record';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', v_passenger::text, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_passenger, 'role', 'authenticated')::text, TRUE);

  -- Duplicate active booking must be rejected
  v_failed := FALSE;
  BEGIN
    PERFORM public.fn_saferide_request_seat(v_ride.id, 1::SMALLINT, 'Second try');
  EXCEPTION WHEN unique_violation THEN
    v_failed := TRUE;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'CHECK FAILED: Duplicate active booking was not blocked';
  END IF;

  -- Passenger cannot accept own booking
  v_failed := FALSE;
  BEGIN
    PERFORM public.fn_saferide_decide_booking(v_booking.id, 'accepted');
  EXCEPTION WHEN SQLSTATE '42501' THEN
    v_failed := TRUE;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'CHECK FAILED: Passenger was able to approve own booking';
  END IF;

  -- Driver accepts booking -> seats_available decrements atomically to 0
  PERFORM set_config('request.jwt.claim.sub', v_driver::text, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_driver, 'role', 'authenticated')::TEXT, TRUE);
  IF NOT EXISTS (SELECT 1 FROM public.saferide_bookings WHERE id = v_booking.id) THEN
    RAISE EXCEPTION 'CHECK FAILED: driver cannot read incoming booking';
  END IF;
  v_after_booking := public.fn_saferide_decide_booking(v_booking.id, 'accepted');
  SELECT * INTO v_after_ride FROM public.saferide_rides WHERE id = v_ride.id;
  IF v_after_booking.status <> 'accepted' OR v_after_ride.seats_available <> 0 THEN
    RAISE EXCEPTION 'CHECK FAILED: Seat capacity did not decrement atomically on accept';
  END IF;

  -- Passenger cancels accepted booking -> seat restores to 1
  PERFORM set_config('request.jwt.claim.sub', v_passenger::text, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_passenger, 'role', 'authenticated')::TEXT, TRUE);
  v_after_booking := public.fn_saferide_cancel_booking(v_booking.id);
  SELECT * INTO v_after_ride FROM public.saferide_rides WHERE id = v_ride.id;
  IF v_after_booking.status <> 'cancelled' OR v_after_ride.seats_available <> 1 THEN
    RAISE EXCEPTION 'CHECK FAILED: Seat capacity did not restore atomically on cancel';
  END IF;

  -- Driver completes ride -> terminal status enforced
  PERFORM set_config('request.jwt.claim.sub', v_driver::text, TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_driver, 'role', 'authenticated')::TEXT, TRUE);
  v_after_ride := public.fn_saferide_update_ride_status(v_ride.id, 'completed');
  IF v_after_ride.status <> 'completed' THEN
    RAISE EXCEPTION 'CHECK FAILED: Ride failed to mark completed';
  END IF;

  v_failed := FALSE;
  BEGIN
    PERFORM public.fn_saferide_update_ride_status(v_ride.id, 'cancelled');
  EXCEPTION WHEN SQLSTATE '23514' THEN
    v_failed := TRUE;
  END;
  IF NOT v_failed THEN
    RAISE EXCEPTION 'CHECK FAILED: Terminal ride status transition was not blocked';
  END IF;

  EXECUTE 'RESET ROLE';
  RAISE NOTICE 'PASSED: Migration 008 schema, RLS, capacity, ownership, and transition checks passed.';
END;
$$;

ROLLBACK;
