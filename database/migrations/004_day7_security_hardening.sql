-- =============================================================================
-- SafeStride — Day 7 PostgreSQL Security Hardening Migration
-- File: database/migrations/004_day7_security_hardening.sql
-- Status: Prepared for Review (DO NOT EXECUTE WITHOUT APPROVAL)
--
-- Scope & Invariants:
--   - Preserves all 12 relational tables and 148 attributes unchanged.
--   - Preserves Day 3/4/6 deployed migrations without modifying historical files.
--   - Eliminates direct PostgREST INSERT / UPDATE / DELETE bypasses on
--     public.sos_events and public.sos_notifications while retaining owner-only
--     SELECT history retrieval and legitimate account-deletion cascades.
--   - Upgrades fn_trigger_demo_sos to hardened SECURITY DEFINER and introduces
--     fn_transition_demo_sos_status for atomic, owner-scoped state transitions.
--   - Tightens emergency_contacts INSERT/UPDATE column grants so system-managed
--     columns (id, user_id, created_at, updated_at) cannot be supplied/mutated.
--   - Fixes search_path on schema trigger functions to pg_catalog, public.
--   - Keeps all SOS functionality strictly in Demonstration Mode.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Lock search_path on existing trigger functions (defense against hijacking)
-- -----------------------------------------------------------------------------
ALTER FUNCTION public.fn_set_updated_at()               SET search_path = pg_catalog, public;
ALTER FUNCTION public.fn_prevent_immutable_fields()     SET search_path = pg_catalog, public;
ALTER FUNCTION public.fn_validate_gbv_statistics()      SET search_path = pg_catalog, public;
ALTER FUNCTION public.fn_protect_indicator_unit_change() SET search_path = pg_catalog, public;
ALTER FUNCTION public.fn_sync_ai_usage_integrity()      SET search_path = pg_catalog, public;
ALTER FUNCTION public.fn_protect_referenced_pricing()   SET search_path = pg_catalog, public;

-- -----------------------------------------------------------------------------
-- 2. Revoke direct client write privileges on SOS tables (SELECT-only kept)
--    Prevents authenticated JWT holders from bypassing atomic SOS RPCs via
--    direct PostgREST INSERT, UPDATE, or DELETE calls.
--    Note: FK ON DELETE CASCADE from auth.users -> user_profiles -> sos_events
--    -> sos_notifications executes with table-owner privileges and remains intact.
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.sos_events        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.sos_notifications FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.sos_events        TO authenticated;
GRANT SELECT ON TABLE public.sos_notifications TO authenticated;

GRANT ALL ON TABLE public.sos_events        TO service_role;
GRANT ALL ON TABLE public.sos_notifications TO service_role;

-- Replace permissive client write policies with explicit RESTRICTIVE deny gates
DROP POLICY IF EXISTS pol_sos_events_insert_own        ON public.sos_events;
DROP POLICY IF EXISTS pol_sos_events_update_own        ON public.sos_events;
DROP POLICY IF EXISTS pol_sos_events_delete_own        ON public.sos_events;
DROP POLICY IF EXISTS pol_sos_notifications_insert_own ON public.sos_notifications;
DROP POLICY IF EXISTS pol_sos_notifications_delete_own ON public.sos_notifications;

DROP POLICY IF EXISTS pol_sos_events_deny_direct_insert        ON public.sos_events;
DROP POLICY IF EXISTS pol_sos_events_deny_direct_update        ON public.sos_events;
DROP POLICY IF EXISTS pol_sos_events_deny_direct_delete        ON public.sos_events;
DROP POLICY IF EXISTS pol_sos_notifications_deny_direct_insert ON public.sos_notifications;
DROP POLICY IF EXISTS pol_sos_notifications_deny_direct_update ON public.sos_notifications;
DROP POLICY IF EXISTS pol_sos_notifications_deny_direct_delete ON public.sos_notifications;

CREATE POLICY pol_sos_events_deny_direct_insert
  ON public.sos_events
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

CREATE POLICY pol_sos_events_deny_direct_update
  ON public.sos_events
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_sos_events_deny_direct_delete
  ON public.sos_events
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

CREATE POLICY pol_sos_notifications_deny_direct_insert
  ON public.sos_notifications
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

CREATE POLICY pol_sos_notifications_deny_direct_update
  ON public.sos_notifications
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_sos_notifications_deny_direct_delete
  ON public.sos_notifications
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

-- -----------------------------------------------------------------------------
-- 3. Column-scope emergency_contacts INSERT/UPDATE grants for authenticated
--    Preserves full owner contact CRUD while protecting id, user_id, timestamps.
-- -----------------------------------------------------------------------------
REVOKE INSERT, UPDATE ON TABLE public.emergency_contacts FROM authenticated;

GRANT INSERT (
  user_id,
  contact_name,
  relationship,
  phone_number,
  email,
  priority_order,
  is_active
) ON TABLE public.emergency_contacts TO authenticated;

GRANT UPDATE (
  contact_name,
  relationship,
  phone_number,
  email,
  priority_order,
  is_active
) ON TABLE public.emergency_contacts TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Hardened SECURITY DEFINER RPC: fn_trigger_demo_sos
--    Atomically creates one active Demonstration Mode SOS event and simulated
--    notifications for active contacts owned by auth.uid().
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_trigger_demo_sos(
  p_coarse_area_label VARCHAR DEFAULT 'Demo Mode - Omitted'
)
RETURNS TABLE (
  sos_event_id UUID,
  triggered_at TIMESTAMPTZ,
  notifications_created INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_event_id UUID;
  v_triggered_at TIMESTAMPTZ;
  v_count INTEGER := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to trigger Demonstration SOS.'
      USING ERRCODE = '42501';
  END IF;

  IF p_coarse_area_label IS NULL OR p_coarse_area_label NOT IN (
    'Demo Mode - Omitted',
    'Demo Mode - Campus Sample Zone',
    'Demo Mode - Residential Sample Zone',
    'Demo Mode - Transit Sample Zone'
  ) THEN
    RAISE EXCEPTION 'Invalid or NULL demonstration coarse area label: %',
      COALESCE(p_coarse_area_label, '<NULL>')
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_profiles up
    WHERE up.id = v_user_id
  ) THEN
    RAISE EXCEPTION 'PROFILE_REQUIRED: User profile is not initialized.'
      USING ERRCODE = '23503';
  END IF;

  -- Serialize concurrent trigger attempts for the same authenticated user
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_sos:' || v_user_id::text)
  );

  IF EXISTS (
    SELECT 1
    FROM public.sos_events se
    WHERE se.user_id = v_user_id
      AND se.status = 'active'
  ) THEN
    RAISE EXCEPTION 'ACTIVE_SOS_EXISTS: Resolve or cancel the active SOS event before triggering another.'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.sos_events AS se (
    user_id,
    is_demo_mode,
    coarse_area_label,
    status
  )
  VALUES (
    v_user_id,
    true,
    p_coarse_area_label,
    'active'
  )
  RETURNING se.id, se.triggered_at
  INTO v_event_id, v_triggered_at;

  INSERT INTO public.sos_notifications (
    user_id,
    sos_event_id,
    contact_id,
    is_demo_mode,
    channel,
    delivery_status
  )
  SELECT
    v_user_id,
    v_event_id,
    ec.id,
    true,
    'demo_preview',
    'simulated'
  FROM public.emergency_contacts ec
  WHERE ec.user_id = v_user_id
    AND ec.is_active = true
  ORDER BY ec.priority_order ASC;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  RETURN QUERY SELECT v_event_id, v_triggered_at, v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_trigger_demo_sos(VARCHAR)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.fn_trigger_demo_sos(VARCHAR)
  TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. Hardened SECURITY DEFINER RPC: fn_transition_demo_sos_status
--    Atomically transitions an active SOS event owned by auth.uid() to
--    'resolved' or 'cancelled'. Returns empty set if not found / not owned.
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.fn_transition_demo_sos_status(UUID, VARCHAR);

CREATE FUNCTION public.fn_transition_demo_sos_status(
  p_sos_event_id UUID,
  p_next_status  VARCHAR
)
RETURNS TABLE (
  id                UUID,
  user_id           UUID,
  is_demo_mode      BOOLEAN,
  coarse_area_label VARCHAR(100),
  status            VARCHAR(20),
  triggered_at      TIMESTAMPTZ,
  resolved_at       TIMESTAMPTZ,
  updated_at        TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id     UUID := auth.uid();
  v_existing    public.sos_events%ROWTYPE;
  v_resolved_at TIMESTAMPTZ;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to update Demonstration SOS status.'
      USING ERRCODE = '42501';
  END IF;

  IF p_sos_event_id IS NULL THEN
    RAISE EXCEPTION 'Valid SOS event identifier is required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_next_status IS NULL OR p_next_status NOT IN ('resolved', 'cancelled') THEN
    RAISE EXCEPTION 'SOS status can only be updated to resolved or cancelled.'
      USING ERRCODE = '23514';
  END IF;

  SELECT se.*
  INTO v_existing
  FROM public.sos_events se
  WHERE se.id = p_sos_event_id
    AND se.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_existing.status <> 'active' THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: SOS event is already %.', v_existing.status
      USING ERRCODE = '23514';
  END IF;

  v_resolved_at := GREATEST(pg_catalog.now(), v_existing.triggered_at);

  RETURN QUERY
  UPDATE public.sos_events AS se
  SET
    status = p_next_status,
    resolved_at = v_resolved_at
  WHERE se.id = p_sos_event_id
    AND se.user_id = v_user_id
    AND se.status = 'active'
  RETURNING
    se.id,
    se.user_id,
    se.is_demo_mode,
    se.coarse_area_label,
    se.status,
    se.triggered_at,
    se.resolved_at,
    se.updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_transition_demo_sos_status(UUID, VARCHAR)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.fn_transition_demo_sos_status(UUID, VARCHAR)
  TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. Re-assert zero privileges for restricted monitoring writer role
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'safestride_ai_monitor_writer'
  ) THEN
    REVOKE ALL ON TABLE public.sos_events        FROM safestride_ai_monitor_writer;
    REVOKE ALL ON TABLE public.sos_notifications FROM safestride_ai_monitor_writer;
    REVOKE ALL ON TABLE public.emergency_contacts FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_trigger_demo_sos(VARCHAR) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_transition_demo_sos_status(UUID, VARCHAR) FROM safestride_ai_monitor_writer;
  END IF;
END
$$;

COMMIT;
