-- ============================================================================
-- Migration 008: SafeRide Women-Focused Shared Mobility (Prompt 40)
-- ============================================================================
-- Additive migration ONLY. Does NOT alter or drop objects from 001–007.
-- Safe to review and run idempotently in Supabase PostgreSQL SQL Editor.
--
-- Scope & Design Notes:
--   * Normalized relational schema for SafeRide, an academic community
--     carpooling prototype (no payments, commissions, dispatch, or fake rides).
--   * Eligibility declarations are explicitly SELF-ATTESTED, never claimed as
--     independently verified identity or gender verification.
--   * Private contact details (email, phone, home address, exact GPS) are
--     NEVER stored or exposed on public ride/booking records.
--   * Seat capacity and lifecycle transitions are enforced atomically in
--     PostgreSQL using row-level locks (FOR UPDATE) inside SECURITY DEFINER
--     functions scoped to auth.uid().
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Helper triggers (self-contained so migration 008 never alters 007)
-- ----------------------------------------------------------------------------
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_saferide_enforce_driver_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.driver_user_id IS DISTINCT FROM OLD.driver_user_id THEN
    RAISE EXCEPTION 'SAFERIDE_IMMUTABLE_OWNER: driver_user_id cannot be modified.'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.is_demo_data IS DISTINCT FROM OLD.is_demo_data THEN
    RAISE EXCEPTION 'SAFERIDE_IMMUTABLE_DEMO_FLAG: is_demo_data cannot be modified.'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.seats_total IS DISTINCT FROM OLD.seats_total THEN
    RAISE EXCEPTION 'SAFERIDE_IMMUTABLE_CAPACITY: seats_total cannot be modified after creation.'
      USING ERRCODE = '23514';
  END IF;
  IF OLD.status IN ('cancelled', 'completed') AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'SAFERIDE_INVALID_TRANSITION: Cannot change status from terminal state %.', OLD.status
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_saferide_enforce_profile_owner_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'SAFERIDE_IMMUTABLE_OWNER: user_id cannot be modified.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. public.saferide_profiles (explicit community opt-in & self-attestation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saferide_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name VARCHAR(60) NOT NULL,
  community_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  eligibility_self_attested BOOLEAN NOT NULL DEFAULT FALSE,
  eligibility_attested_at TIMESTAMPTZ,
  guidelines_accepted_at TIMESTAMPTZ,
  vehicle_summary VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_saferide_profiles_display_name
    CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 60),
  CONSTRAINT chk_saferide_profiles_opt_in_attestation
    CHECK (
      community_opt_in = FALSE OR (
        eligibility_self_attested = TRUE
        AND eligibility_attested_at IS NOT NULL
        AND guidelines_accepted_at IS NOT NULL
      )
    ),
  CONSTRAINT chk_saferide_profiles_vehicle_len
    CHECK (vehicle_summary IS NULL OR char_length(btrim(vehicle_summary)) BETWEEN 1 AND 120)
);

DROP TRIGGER IF EXISTS trg_saferide_profiles_updated_at ON public.saferide_profiles;
CREATE TRIGGER trg_saferide_profiles_updated_at
  BEFORE UPDATE ON public.saferide_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_saferide_profiles_immutable_owner ON public.saferide_profiles;
CREATE TRIGGER trg_saferide_profiles_immutable_owner
  BEFORE UPDATE ON public.saferide_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_saferide_enforce_profile_owner_immutable();

ALTER TABLE public.saferide_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.saferide_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.saferide_profiles TO authenticated;

DROP POLICY IF EXISTS saferide_profiles_select_own ON public.saferide_profiles;
CREATE POLICY saferide_profiles_select_own
  ON public.saferide_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.saferide_profiles IS
  'Opt-in community participation records for SafeRide. Eligibility is strictly self-attested and not independently verified.';

-- ----------------------------------------------------------------------------
-- 3. public.saferide_rides (driver ride offers)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saferide_rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  driver_display_name VARCHAR(60) NOT NULL,
  departure_area VARCHAR(120) NOT NULL,
  destination_area VARCHAR(120) NOT NULL,
  departure_date DATE NOT NULL,
  departure_time TIME NOT NULL,
  estimated_departure_at TIMESTAMPTZ NOT NULL,
  seats_total SMALLINT NOT NULL,
  seats_available SMALLINT NOT NULL,
  vehicle_info VARCHAR(120),
  notes VARCHAR(300),
  status VARCHAR(20) NOT NULL DEFAULT 'available',
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  cancelled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_saferide_rides_driver_name
    CHECK (char_length(btrim(driver_display_name)) BETWEEN 2 AND 60),
  CONSTRAINT chk_saferide_rides_departure_area
    CHECK (char_length(btrim(departure_area)) BETWEEN 2 AND 120),
  CONSTRAINT chk_saferide_rides_destination_area
    CHECK (char_length(btrim(destination_area)) BETWEEN 2 AND 120),
  CONSTRAINT chk_saferide_rides_distinct_areas
    CHECK (lower(btrim(departure_area)) <> lower(btrim(destination_area))),
  CONSTRAINT chk_saferide_rides_seats_total
    CHECK (seats_total BETWEEN 1 AND 6),
  CONSTRAINT chk_saferide_rides_seats_available
    CHECK (seats_available >= 0 AND seats_available <= seats_total),
  CONSTRAINT chk_saferide_rides_vehicle_info
    CHECK (vehicle_info IS NULL OR char_length(btrim(vehicle_info)) BETWEEN 1 AND 120),
  CONSTRAINT chk_saferide_rides_notes
    CHECK (notes IS NULL OR char_length(btrim(notes)) BETWEEN 1 AND 300),
  CONSTRAINT chk_saferide_rides_status
    CHECK (status IN ('available', 'cancelled', 'completed')),
  CONSTRAINT chk_saferide_rides_status_timestamps
    CHECK (
      (status = 'available' AND cancelled_at IS NULL AND completed_at IS NULL)
      OR (status = 'cancelled' AND cancelled_at IS NOT NULL AND completed_at IS NULL)
      OR (status = 'completed' AND completed_at IS NOT NULL AND cancelled_at IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_saferide_rides_search
  ON public.saferide_rides (status, departure_date, estimated_departure_at)
  WHERE is_demo_data = FALSE;

CREATE INDEX IF NOT EXISTS idx_saferide_rides_driver_created
  ON public.saferide_rides (driver_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_saferide_rides_areas_date
  ON public.saferide_rides (lower(departure_area), lower(destination_area), departure_date);

DROP TRIGGER IF EXISTS trg_saferide_rides_updated_at ON public.saferide_rides;
CREATE TRIGGER trg_saferide_rides_updated_at
  BEFORE UPDATE ON public.saferide_rides
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_saferide_rides_guard ON public.saferide_rides;
CREATE TRIGGER trg_saferide_rides_guard
  BEFORE UPDATE ON public.saferide_rides
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_saferide_enforce_driver_immutable();

ALTER TABLE public.saferide_rides ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.saferide_rides FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.saferide_rides TO authenticated;

COMMENT ON TABLE public.saferide_rides IS
  'SafeRide community carpooling offers. Broad departure/destination areas only; no private home addresses, emails, phones, or exact GPS coordinates.';

-- ----------------------------------------------------------------------------
-- 4. public.saferide_bookings (passenger seat requests & bookings)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saferide_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES public.saferide_rides(id) ON DELETE CASCADE,
  passenger_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  passenger_display_name VARCHAR(60) NOT NULL,
  seats_requested SMALLINT NOT NULL DEFAULT 1,
  status VARCHAR(20) NOT NULL DEFAULT 'requested',
  note VARCHAR(240),
  decided_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_saferide_bookings_passenger_name
    CHECK (char_length(btrim(passenger_display_name)) BETWEEN 2 AND 60),
  CONSTRAINT chk_saferide_bookings_seats
    CHECK (seats_requested BETWEEN 1 AND 4),
  CONSTRAINT chk_saferide_bookings_status
    CHECK (status IN ('requested', 'accepted', 'declined', 'cancelled', 'completed')),
  CONSTRAINT chk_saferide_bookings_note
    CHECK (note IS NULL OR char_length(btrim(note)) BETWEEN 1 AND 240),
  CONSTRAINT chk_saferide_bookings_timestamps
    CHECK (
      (status = 'requested' AND decided_at IS NULL AND cancelled_at IS NULL AND completed_at IS NULL)
      OR (status = 'accepted' AND decided_at IS NOT NULL AND cancelled_at IS NULL AND completed_at IS NULL)
      OR (status = 'declined' AND decided_at IS NOT NULL AND cancelled_at IS NULL AND completed_at IS NULL)
      OR (status = 'cancelled' AND cancelled_at IS NOT NULL AND completed_at IS NULL)
      OR (status = 'completed' AND completed_at IS NOT NULL AND cancelled_at IS NULL)
    )
);

-- Prevent duplicate active seat requests from the same passenger on the same ride
CREATE UNIQUE INDEX IF NOT EXISTS uq_saferide_active_booking_per_passenger
  ON public.saferide_bookings (ride_id, passenger_user_id)
  WHERE status IN ('requested', 'accepted');

CREATE INDEX IF NOT EXISTS idx_saferide_bookings_passenger_created
  ON public.saferide_bookings (passenger_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_saferide_bookings_ride_status
  ON public.saferide_bookings (ride_id, status);

DROP TRIGGER IF EXISTS trg_saferide_bookings_updated_at ON public.saferide_bookings;
CREATE TRIGGER trg_saferide_bookings_updated_at
  BEFORE UPDATE ON public.saferide_bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE public.saferide_bookings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.saferide_bookings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.saferide_bookings TO authenticated;

-- Narrow SECURITY DEFINER predicates avoid recursive cross-table RLS.
-- The caller identity is always derived from auth.uid(), never an argument.
CREATE OR REPLACE FUNCTION public.fn_saferide_is_opted_in()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (SELECT 1 FROM public.saferide_profiles
    WHERE user_id = auth.uid() AND community_opt_in)
$$;

CREATE OR REPLACE FUNCTION public.fn_saferide_owns_ride(p_ride UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (SELECT 1 FROM public.saferide_rides
    WHERE id = p_ride AND driver_user_id = auth.uid() AND NOT is_demo_data)
$$;

CREATE OR REPLACE FUNCTION public.fn_saferide_has_booking(p_ride UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (SELECT 1 FROM public.saferide_bookings
    WHERE ride_id = p_ride AND passenger_user_id = auth.uid())
$$;

REVOKE ALL ON FUNCTION public.fn_saferide_is_opted_in() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_saferide_owns_ride(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_saferide_has_booking(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_saferide_is_opted_in() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_saferide_owns_ride(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_saferide_has_booking(UUID) TO authenticated;

DROP POLICY IF EXISTS saferide_rides_select_community ON public.saferide_rides;
CREATE POLICY saferide_rides_select_community
  ON public.saferide_rides FOR SELECT TO authenticated
  USING (
    NOT is_demo_data AND (
      driver_user_id = auth.uid()
      OR public.fn_saferide_has_booking(id)
      OR (status = 'available' AND estimated_departure_at >= NOW()
          AND public.fn_saferide_is_opted_in())
    )
  );

DROP POLICY IF EXISTS saferide_bookings_select_authorized ON public.saferide_bookings;
CREATE POLICY saferide_bookings_select_authorized
  ON public.saferide_bookings FOR SELECT TO authenticated
  USING (
    passenger_user_id = auth.uid()
    OR public.fn_saferide_owns_ride(ride_id)
  );

COMMENT ON TABLE public.saferide_bookings IS
  'Passenger seat requests and booking statuses for SafeRide. Mutations are restricted to atomic PostgreSQL functions enforcing row locks, ownership, and capacity.';

-- ----------------------------------------------------------------------------
-- 5. public.saferide_reports (safety & conduct reporting)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saferide_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ride_id UUID REFERENCES public.saferide_rides(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES public.saferide_bookings(id) ON DELETE SET NULL,
  reason_category VARCHAR(40) NOT NULL,
  details VARCHAR(1000) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'submitted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_saferide_reports_reason
    CHECK (
      reason_category IN (
        'safety_concern',
        'harassment_or_conduct',
        'privacy_violation',
        'no_show_or_cancellation',
        'false_listing',
        'other'
      )
    ),
  CONSTRAINT chk_saferide_reports_details
    CHECK (char_length(btrim(details)) BETWEEN 10 AND 1000),
  CONSTRAINT chk_saferide_reports_status
    CHECK (status IN ('submitted', 'under_review', 'closed'))
);

CREATE INDEX IF NOT EXISTS idx_saferide_reports_reporter_created
  ON public.saferide_reports (reporter_user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_saferide_reports_updated_at ON public.saferide_reports;
CREATE TRIGGER trg_saferide_reports_updated_at
  BEFORE UPDATE ON public.saferide_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE public.saferide_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.saferide_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.saferide_reports TO authenticated;

DROP POLICY IF EXISTS saferide_reports_select_own ON public.saferide_reports;
CREATE POLICY saferide_reports_select_own
  ON public.saferide_reports
  FOR SELECT
  TO authenticated
  USING (reporter_user_id = auth.uid());

DROP POLICY IF EXISTS saferide_reports_insert_own ON public.saferide_reports;
CREATE POLICY saferide_reports_insert_own
  ON public.saferide_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    reporter_user_id = auth.uid()
    AND status = 'submitted'
    AND (ride_id IS NULL OR EXISTS (
      SELECT 1 FROM public.saferide_rides r WHERE r.id = saferide_reports.ride_id
    ))
    AND (booking_id IS NULL OR EXISTS (
      SELECT 1 FROM public.saferide_bookings b
      WHERE b.id = saferide_reports.booking_id
        AND (saferide_reports.ride_id IS NULL OR b.ride_id = saferide_reports.ride_id)
    ))
    AND EXISTS (
      SELECT 1 FROM public.saferide_profiles sp
      WHERE sp.user_id = auth.uid()
        AND sp.community_opt_in = TRUE
    )
  );

COMMENT ON TABLE public.saferide_reports IS
  'Private safety and conduct reports submitted by opted-in SafeRide participants. Reporters can read only their own submissions.';

-- ----------------------------------------------------------------------------
-- 6. Atomic Transactional PostgreSQL Functions (SECURITY DEFINER)
-- ----------------------------------------------------------------------------

-- 6a. Upsert SafeRide participation profile
CREATE OR REPLACE FUNCTION public.fn_saferide_upsert_profile(
  p_display_name VARCHAR,
  p_community_opt_in BOOLEAN,
  p_eligibility_self_attested BOOLEAN,
  p_guidelines_accepted BOOLEAN,
  p_vehicle_summary VARCHAR DEFAULT NULL
)
RETURNS public.saferide_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_name VARCHAR(60) := btrim(COALESCE(p_display_name, ''));
  v_vehicle VARCHAR(120) := NULLIF(btrim(COALESCE(p_vehicle_summary, '')), '');
  v_now TIMESTAMPTZ := NOW();
  v_row public.saferide_profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'SAFERIDE_AUTH_REQUIRED: Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 2 OR char_length(v_name) > 60 THEN
    RAISE EXCEPTION 'SAFERIDE_INVALID_NAME: Display name must be 2–60 characters.'
      USING ERRCODE = '23514';
  END IF;

  IF p_community_opt_in IS TRUE AND (p_eligibility_self_attested IS NOT TRUE OR p_guidelines_accepted IS NOT TRUE) THEN
    RAISE EXCEPTION 'SAFERIDE_ATTESTATION_REQUIRED: Opt-in requires self-attested eligibility and accepting community safety guidelines.'
      USING ERRCODE = '23514';
  END IF;

  PERFORM 1 FROM public.saferide_profiles WHERE user_id = v_uid FOR UPDATE;
  IF p_community_opt_in IS NOT TRUE AND (
    EXISTS (SELECT 1 FROM public.saferide_rides WHERE driver_user_id = v_uid
      AND status = 'available' AND NOT is_demo_data)
    OR EXISTS (SELECT 1 FROM public.saferide_bookings WHERE passenger_user_id = v_uid
      AND status IN ('requested', 'accepted'))
  ) THEN
    RAISE EXCEPTION 'SAFERIDE_ACTIVE_OBLIGATIONS: Cancel or complete your active rides and bookings before leaving.'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.saferide_profiles (
    user_id,
    display_name,
    community_opt_in,
    eligibility_self_attested,
    eligibility_attested_at,
    guidelines_accepted_at,
    vehicle_summary
  )
  VALUES (
    v_uid,
    v_name,
    COALESCE(p_community_opt_in, FALSE),
    COALESCE(p_eligibility_self_attested, FALSE),
    CASE WHEN COALESCE(p_eligibility_self_attested, FALSE) THEN v_now ELSE NULL END,
    CASE WHEN COALESCE(p_guidelines_accepted, FALSE) THEN v_now ELSE NULL END,
    v_vehicle
  )
  ON CONFLICT (user_id) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    community_opt_in = EXCLUDED.community_opt_in,
    eligibility_self_attested = EXCLUDED.eligibility_self_attested,
    eligibility_attested_at = CASE
      WHEN EXCLUDED.eligibility_self_attested THEN COALESCE(public.saferide_profiles.eligibility_attested_at, v_now)
      ELSE NULL
    END,
    guidelines_accepted_at = CASE
      WHEN EXCLUDED.guidelines_accepted_at IS NOT NULL THEN COALESCE(public.saferide_profiles.guidelines_accepted_at, v_now)
      ELSE NULL
    END,
    vehicle_summary = EXCLUDED.vehicle_summary,
    updated_at = v_now
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 6b. Create a ride offer (enforces opt-in, safe non-demo flag, capacity invariants)
CREATE OR REPLACE FUNCTION public.fn_saferide_create_ride(
  p_departure_area VARCHAR,
  p_destination_area VARCHAR,
  p_departure_date DATE,
  p_departure_time TIME,
  p_estimated_departure_at TIMESTAMPTZ,
  p_seats_total SMALLINT,
  p_vehicle_info VARCHAR DEFAULT NULL,
  p_notes VARCHAR DEFAULT NULL
)
RETURNS public.saferide_rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.saferide_profiles;
  v_dep VARCHAR(120) := btrim(COALESCE(p_departure_area, ''));
  v_dest VARCHAR(120) := btrim(COALESCE(p_destination_area, ''));
  v_vehicle VARCHAR(120) := NULLIF(btrim(COALESCE(p_vehicle_info, '')), '');
  v_notes VARCHAR(300) := NULLIF(btrim(COALESCE(p_notes, '')), '');
  v_row public.saferide_rides;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'SAFERIDE_AUTH_REQUIRED: Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile
  FROM public.saferide_profiles
  WHERE user_id = v_uid AND community_opt_in = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAFERIDE_OPT_IN_REQUIRED: Join the SafeRide community with self-attested eligibility first.'
      USING ERRCODE = '42501';
  END IF;

  IF p_estimated_departure_at IS NULL OR p_estimated_departure_at < NOW() THEN
    RAISE EXCEPTION 'SAFERIDE_PAST_DEPARTURE: Departure time must be in the future.'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.saferide_rides (
    driver_user_id,
    driver_display_name,
    departure_area,
    destination_area,
    departure_date,
    departure_time,
    estimated_departure_at,
    seats_total,
    seats_available,
    vehicle_info,
    notes,
    status,
    is_demo_data
  )
  VALUES (
    v_uid,
    v_profile.display_name,
    v_dep,
    v_dest,
    p_departure_date,
    p_departure_time,
    p_estimated_departure_at,
    p_seats_total,
    p_seats_total,
    COALESCE(v_vehicle, v_profile.vehicle_summary),
    v_notes,
    'available',
    FALSE
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 6c. Passenger requests a seat atomically (blocks self-booking, duplicate requests, over-capacity)
CREATE OR REPLACE FUNCTION public.fn_saferide_request_seat(
  p_ride_id UUID,
  p_seats_requested SMALLINT DEFAULT 1,
  p_note VARCHAR DEFAULT NULL
)
RETURNS public.saferide_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.saferide_profiles;
  v_ride public.saferide_rides;
  v_booking public.saferide_bookings;
  v_note VARCHAR(240) := NULLIF(btrim(COALESCE(p_note, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'SAFERIDE_AUTH_REQUIRED: Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile
  FROM public.saferide_profiles
  WHERE user_id = v_uid AND community_opt_in = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAFERIDE_OPT_IN_REQUIRED: Join the SafeRide community with self-attested eligibility first.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock ride row to serialize concurrent seat checks and driver decisions
  SELECT * INTO v_ride
  FROM public.saferide_rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND OR v_ride.is_demo_data = TRUE THEN
    RAISE EXCEPTION 'SAFERIDE_RIDE_NOT_FOUND: Ride offer not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_ride.driver_user_id = v_uid THEN
    RAISE EXCEPTION 'SAFERIDE_SELF_BOOKING_NOT_ALLOWED: Drivers cannot book their own ride.'
      USING ERRCODE = '23514';
  END IF;

  IF v_ride.status <> 'available' OR NOT EXISTS (
    SELECT 1 FROM public.saferide_profiles WHERE user_id = v_ride.driver_user_id AND community_opt_in
  ) THEN
    RAISE EXCEPTION 'SAFERIDE_RIDE_NOT_AVAILABLE: This ride is no longer accepting requests.'
      USING ERRCODE = '23514';
  END IF;

  IF v_ride.estimated_departure_at < NOW() THEN
    RAISE EXCEPTION 'SAFERIDE_RIDE_EXPIRED: This ride departure time has already passed.'
      USING ERRCODE = '23514';
  END IF;

  IF p_seats_requested < 1 OR p_seats_requested > 4 THEN
    RAISE EXCEPTION 'SAFERIDE_INVALID_SEATS: Requested seats must be between 1 and 4.'
      USING ERRCODE = '23514';
  END IF;

  IF p_seats_requested > v_ride.seats_available THEN
    RAISE EXCEPTION 'SAFERIDE_INSUFFICIENT_SEATS: Not enough available seats for this request.'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.saferide_bookings (
    ride_id,
    passenger_user_id,
    passenger_display_name,
    seats_requested,
    status,
    note
  )
  VALUES (
    v_ride.id,
    v_uid,
    v_profile.display_name,
    p_seats_requested,
    'requested',
    v_note
  )
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- 6d. Driver accepts or declines a passenger seat request atomically
CREATE OR REPLACE FUNCTION public.fn_saferide_decide_booking(
  p_booking_id UUID,
  p_decision VARCHAR
)
RETURNS public.saferide_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_booking public.saferide_bookings;
  v_ride public.saferide_rides;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'SAFERIDE_AUTH_REQUIRED: Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'SAFERIDE_INVALID_TRANSITION: Decision must be accepted or declined.'
      USING ERRCODE = '23514';
  END IF;

  -- Discover the parent id without a lock, then acquire locks in the same
  -- order as ride cancellation/completion: ride first, booking second.
  SELECT * INTO v_booking
  FROM public.saferide_bookings
  WHERE id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAFERIDE_BOOKING_NOT_FOUND: Booking request not found.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_ride
  FROM public.saferide_rides
  WHERE id = v_booking.ride_id
  FOR UPDATE;
  IF NOT FOUND OR v_ride.is_demo_data THEN
    RAISE EXCEPTION 'SAFERIDE_RIDE_NOT_FOUND: Ride offer not found.' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO v_booking FROM public.saferide_bookings
    WHERE id = p_booking_id AND ride_id = v_ride.id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAFERIDE_BOOKING_NOT_FOUND: Booking not found.' USING ERRCODE = 'P0002';
  END IF;


  IF v_ride.driver_user_id <> v_uid THEN
    RAISE EXCEPTION 'SAFERIDE_FORBIDDEN: Only the ride driver can review this request.'
      USING ERRCODE = '42501';
  END IF;

  IF v_ride.status <> 'available' THEN
    RAISE EXCEPTION 'SAFERIDE_RIDE_NOT_AVAILABLE: Cannot modify requests on a % ride.', v_ride.status
      USING ERRCODE = '23514';
  END IF;

  IF v_booking.status <> 'requested' THEN
    RAISE EXCEPTION 'SAFERIDE_INVALID_TRANSITION: Only requested bookings can be accepted or declined.'
      USING ERRCODE = '23514';
  END IF;

  IF p_decision = 'accepted' THEN
    IF v_ride.estimated_departure_at < v_now OR NOT EXISTS (
      SELECT 1 FROM public.saferide_profiles WHERE user_id = v_booking.passenger_user_id AND community_opt_in
    ) OR NOT EXISTS (
      SELECT 1 FROM public.saferide_profiles WHERE user_id = v_uid AND community_opt_in
    ) THEN
      RAISE EXCEPTION 'SAFERIDE_RIDE_EXPIRED: This request is no longer eligible for acceptance.'
        USING ERRCODE = '23514';
    END IF;
    IF v_ride.seats_available < v_booking.seats_requested THEN
      RAISE EXCEPTION 'SAFERIDE_INSUFFICIENT_SEATS: Remaining available seats cannot satisfy this request.'
        USING ERRCODE = '23514';
    END IF;

    UPDATE public.saferide_rides
    SET seats_available = seats_available - v_booking.seats_requested,
        updated_at = v_now
    WHERE id = v_ride.id;
  END IF;

  UPDATE public.saferide_bookings
  SET status = p_decision,
      decided_at = v_now,
      updated_at = v_now
  WHERE id = v_booking.id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- 6e. Passenger cancels their own seat request or accepted booking atomically
CREATE OR REPLACE FUNCTION public.fn_saferide_cancel_booking(
  p_booking_id UUID
)
RETURNS public.saferide_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_booking public.saferide_bookings;
  v_ride public.saferide_rides;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'SAFERIDE_AUTH_REQUIRED: Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  -- Discover the parent id without a lock, then acquire locks in the same
  -- order as ride cancellation/completion: ride first, booking second.
  SELECT * INTO v_booking
  FROM public.saferide_bookings
  WHERE id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAFERIDE_BOOKING_NOT_FOUND: Booking not found.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_ride
  FROM public.saferide_rides
  WHERE id = v_booking.ride_id
  FOR UPDATE;
  IF NOT FOUND OR v_ride.is_demo_data THEN
    RAISE EXCEPTION 'SAFERIDE_RIDE_NOT_FOUND: Ride offer not found.' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO v_booking FROM public.saferide_bookings
    WHERE id = p_booking_id AND ride_id = v_ride.id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SAFERIDE_BOOKING_NOT_FOUND: Booking not found.' USING ERRCODE = 'P0002';
  END IF;


  IF v_booking.passenger_user_id <> v_uid THEN
    RAISE EXCEPTION 'SAFERIDE_FORBIDDEN: Only the passenger can cancel this booking.'
      USING ERRCODE = '42501';
  END IF;

  IF v_booking.status NOT IN ('requested', 'accepted') THEN
    RAISE EXCEPTION 'SAFERIDE_INVALID_TRANSITION: Booking cannot be cancelled from status %.', v_booking.status
      USING ERRCODE = '23514';
  END IF;

  IF v_booking.status = 'accepted' AND v_ride.status = 'available' THEN
    UPDATE public.saferide_rides
    SET seats_available = LEAST(seats_total, seats_available + v_booking.seats_requested),
        updated_at = v_now
    WHERE id = v_ride.id;
  END IF;

  UPDATE public.saferide_bookings
  SET status = 'cancelled',
      cancelled_at = v_now,
      updated_at = v_now
  WHERE id = v_booking.id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- 6f. Driver cancels or completes their own ride atomically
CREATE OR REPLACE FUNCTION public.fn_saferide_update_ride_status(
  p_ride_id UUID,
  p_next_status VARCHAR
)
RETURNS public.saferide_rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ride public.saferide_rides;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'SAFERIDE_AUTH_REQUIRED: Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_next_status NOT IN ('cancelled', 'completed') THEN
    RAISE EXCEPTION 'SAFERIDE_INVALID_TRANSITION: Ride status can only transition to cancelled or completed.'
      USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_ride
  FROM public.saferide_rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND OR v_ride.is_demo_data THEN
    RAISE EXCEPTION 'SAFERIDE_RIDE_NOT_FOUND: Ride offer not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_ride.driver_user_id <> v_uid THEN
    RAISE EXCEPTION 'SAFERIDE_FORBIDDEN: Only the ride driver can update this ride.'
      USING ERRCODE = '42501';
  END IF;

  IF v_ride.status <> 'available' THEN
    RAISE EXCEPTION 'SAFERIDE_INVALID_TRANSITION: Ride is already %.', v_ride.status
      USING ERRCODE = '23514';
  END IF;

  IF p_next_status = 'cancelled' THEN
    UPDATE public.saferide_bookings
    SET status = 'cancelled',
        cancelled_at = v_now,
        updated_at = v_now
    WHERE ride_id = v_ride.id
      AND status IN ('requested', 'accepted');

    UPDATE public.saferide_rides
    SET status = 'cancelled',
        cancelled_at = v_now,
        seats_available = seats_total,
        updated_at = v_now
    WHERE id = v_ride.id
    RETURNING * INTO v_ride;
  ELSE
    UPDATE public.saferide_bookings
    SET status = 'completed',
        completed_at = v_now,
        updated_at = v_now
    WHERE ride_id = v_ride.id
      AND status = 'accepted';

    UPDATE public.saferide_bookings
    SET status = 'declined',
        decided_at = v_now,
        updated_at = v_now
    WHERE ride_id = v_ride.id
      AND status = 'requested';

    UPDATE public.saferide_rides
    SET status = 'completed',
        completed_at = v_now,
        updated_at = v_now
    WHERE id = v_ride.id
    RETURNING * INTO v_ride;
  END IF;

  RETURN v_ride;
END;
$$;

-- Restrict RPC execution strictly to authenticated users
REVOKE ALL ON FUNCTION public.fn_saferide_upsert_profile(VARCHAR, BOOLEAN, BOOLEAN, BOOLEAN, VARCHAR) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_saferide_create_ride(VARCHAR, VARCHAR, DATE, TIME, TIMESTAMPTZ, SMALLINT, VARCHAR, VARCHAR) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_saferide_request_seat(UUID, SMALLINT, VARCHAR) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_saferide_decide_booking(UUID, VARCHAR) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_saferide_cancel_booking(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_saferide_update_ride_status(UUID, VARCHAR) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.fn_saferide_upsert_profile(VARCHAR, BOOLEAN, BOOLEAN, BOOLEAN, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_saferide_create_ride(VARCHAR, VARCHAR, DATE, TIME, TIMESTAMPTZ, SMALLINT, VARCHAR, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_saferide_request_seat(UUID, SMALLINT, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_saferide_decide_booking(UUID, VARCHAR) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_saferide_cancel_booking(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_saferide_update_ride_status(UUID, VARCHAR) TO authenticated;

COMMIT;
