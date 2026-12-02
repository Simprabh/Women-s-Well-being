-- =============================================================================
-- SafeStride — Day 4 Atomic SOS & Lifecycle Integrity SQL Migration
-- Status: Reviewed, Approved, and Executed in Supabase on December 2, 2026
--
-- Installed Database Components:
--   - fn_trigger_demo_sos
--   - fn_enforce_sos_status_transition
--   - uq_sos_events_one_active_per_user
--   - trg_sos_events_status_transition
--
-- Purpose:
--   1. Verify no user currently has multiple active SOS events before creating
--      the unique partial index (aborts cleanly if duplicates exist).
--   2. Guarantee single-transaction atomicity when creating a Demonstration Mode
--      SOS event (public.sos_events) together with its simulated notifications
--      (public.sos_notifications) for all active contacts.
--   3. Enforce at most one active SOS event per user at the PostgreSQL level,
--      preventing race-condition duplicates across concurrent requests.
--   4. Enforce SOS lifecycle integrity at the PostgreSQL trigger level:
--        - Active events can transition only to 'resolved' or 'cancelled'
--        - Resolved/cancelled events cannot be reactivated or switched
--        - triggered_at is immutable
--        - resolved_at cannot be modified after event completion
--
-- Security Model:
--   - Preserves SECURITY INVOKER on fn_trigger_demo_sos so caller auth.uid(),
--     RLS policies, composite FKs, and table/column grants remain enforced.
--   - Does not silently revoke grants, alter RLS policies, or modify
--     existing schema.sql / seed_data.sql definitions.
-- =============================================================================

BEGIN;

-- 1. Pre-migration duplicate check: abort without altering any records if
--    any user currently owns more than one active SOS event.
DO $$
DECLARE
  v_duplicate_users INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_duplicate_users
  FROM (
    SELECT se.user_id
    FROM public.sos_events se
    WHERE se.status = 'active'
    GROUP BY se.user_id
    HAVING COUNT(*) > 1
  ) dup;

  IF v_duplicate_users > 0 THEN
    RAISE EXCEPTION
      'Migration aborted: % user(s) currently have multiple active SOS events in public.sos_events. Resolve or cancel duplicate active events manually before applying uq_sos_events_one_active_per_user.',
      v_duplicate_users
      USING ERRCODE = '23505';
  END IF;
END $$;

-- 2. Enforce at most one active SOS event per user at the database level
--    (Replaces non-unique partial index idx_sos_events_active_user)
DROP INDEX IF EXISTS public.idx_sos_events_active_user;

CREATE UNIQUE INDEX uq_sos_events_one_active_per_user
  ON public.sos_events (user_id)
  WHERE status = 'active';

-- 3. Strengthen SOS lifecycle & timestamp immutability trigger
--    Compatible with existing constraints and seeded fictional records
--    (idempotent ON CONFLICT DO UPDATE with identical column values passes).
CREATE OR REPLACE FUNCTION public.fn_enforce_sos_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  -- Original trigger timestamp cannot be modified
  IF NEW.triggered_at IS DISTINCT FROM OLD.triggered_at THEN
    RAISE EXCEPTION 'SOS triggered_at timestamp is immutable and cannot be modified'
      USING ERRCODE = '23514';
  END IF;

  -- Completed events ('resolved' or 'cancelled') are terminal
  IF OLD.status IN ('resolved', 'cancelled') THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Invalid SOS status transition from "%" to "%": completed events cannot be reactivated or changed',
        OLD.status, NEW.status
        USING ERRCODE = '23514';
    END IF;

    IF NEW.resolved_at IS DISTINCT FROM OLD.resolved_at THEN
      RAISE EXCEPTION 'SOS resolved_at timestamp cannot be modified after event completion'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  -- Active events may remain 'active' (with resolved_at NULL) or transition to 'resolved'/'cancelled'
  IF OLD.status = 'active' THEN
    IF NEW.status NOT IN ('active', 'resolved', 'cancelled') THEN
      RAISE EXCEPTION 'Invalid SOS status "%"', NEW.status
        USING ERRCODE = '23514';
    END IF;

    IF NEW.status = 'active' AND NEW.resolved_at IS DISTINCT FROM OLD.resolved_at THEN
      RAISE EXCEPTION 'Active SOS events must retain resolved_at = NULL'
        USING ERRCODE = '23514';
    END IF;

    IF NEW.status IN ('resolved', 'cancelled') AND NEW.resolved_at IS NULL THEN
      NEW.resolved_at := GREATEST(now(), OLD.triggered_at);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sos_events_status_transition ON public.sos_events;

CREATE TRIGGER trg_sos_events_status_transition
  BEFORE UPDATE ON public.sos_events
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_enforce_sos_status_transition();

REVOKE ALL ON FUNCTION public.fn_enforce_sos_status_transition() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_enforce_sos_status_transition() TO service_role;

-- 4. Atomic Demonstration Mode SOS trigger (single transaction via SECURITY INVOKER RPC)
CREATE OR REPLACE FUNCTION public.fn_trigger_demo_sos(
  p_coarse_area_label VARCHAR DEFAULT 'Demo Mode - Omitted'
)
RETURNS TABLE (
  sos_event_id UUID,
  triggered_at TIMESTAMPTZ,
  notifications_created INTEGER
)
LANGUAGE plpgsql
SECURITY INVOKER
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

  -- Explicitly reject NULL as well as unapproved area labels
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

  -- Serialize concurrent trigger attempts for the same authenticated user
  PERFORM pg_advisory_xact_lock(hashtext('safestride_sos:' || v_user_id::text));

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

REVOKE ALL ON FUNCTION public.fn_trigger_demo_sos(VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_trigger_demo_sos(VARCHAR) TO authenticated;

COMMIT;
