-- =============================================================================
-- SafeStride — Prompt 33 Live Location Tracking Database Architecture & Security
-- File: database/migrations/005_live_location_tracking.sql
-- Status: Prepared for Human DBA Review (DO NOT EXECUTE AUTOMATICALLY)
--
-- Scope & Invariants:
--   - Incremental, non-destructive migration built on top of:
--       schema.sql + security_policies.sql + Migrations 001, 003, 004
--   - Preserves all 12 existing relational tables, 148 existing attributes,
--     all existing rows, Demo Mode SOS protections, and Migration 004 RLS/grants.
--   - Introduces 3 new relational tables (32 new attributes -> 15 tables, 180 attrs):
--       13. public.location_tracking_sessions (12 attributes)
--       14. public.location_updates           (9 attributes)
--       15. public.location_sharing_tokens    (11 attributes)
--   - Strict Privacy & Least-Privilege Model:
--       * RLS enabled on all 3 new tables (owner-only SELECT; zero anon access).
--       * Direct client INSERT/UPDATE/DELETE blocked via REVOKE + AS RESTRICTIVE
--         deny gates; owners mutate state strictly via hardened SECURITY DEFINER RPCs.
--       * token_hash is omitted from authenticated column SELECT grants so hashes
--         never leak via ordinary user-facing queries; raw tokens are NEVER stored.
--       * Recipient access requires explicit recipient acceptance (status = 'active'),
--         valid unrevoked token, active consented parent session, active linked SOS
--         event (if linked), and strictly unexpired timestamps (< expires_at).
--       * SECURITY NOTE (Prompt 34 Prerequisite): Recipient-sharing RPCs are NOT
--         exposed publicly (service_role ONLY). Token possession and acceptance
--         alone do NOT independently verify recipient identity; Prompt 34 must
--         implement explicit recipient verification before real location sharing
--         is enabled.
--       * safestride_ai_monitor_writer is explicitly denied ALL privileges on all
--         location tables and functions.
--   - Retention & Future Streaming Readiness:
--       * Max session duration: 2 hours (chk_lts_duration_cap).
--       * Sharing token expiration <= parent session expiration.
--       * Raw location history retention window: 24 hours post-termination
--         (retention_until = ended_at + interval '24 hours'), cleaned manually or
--         via future scheduler invoking fn_cleanup_expired_location_data() (NOT
--         automatically scheduled in Migration 005).
--       * client_event_id, recorded_at, received_at, finite coordinate validation,
--         and descending/composite indexes prepare for future Kafka/PySpark pipelines.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Additive Unique Ownership Keys on public.sos_events & public.emergency_contacts
--    Non-destructive: verifies/adds composite UNIQUE (id, user_id) constraints
--    required by location_tracking_sessions and location_sharing_tokens FKs.
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conname = 'uq_sos_events_id_user'
      AND conrelid = 'public.sos_events'::regclass
  ) THEN
    ALTER TABLE public.sos_events
      ADD CONSTRAINT uq_sos_events_id_user UNIQUE (id, user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    WHERE c.conrelid = 'public.emergency_contacts'::regclass
      AND c.contype IN ('u', 'p')
      AND (
        SELECT pg_catalog.array_agg(a.attname::text ORDER BY u.ord)
        FROM unnest(c.conkey) WITH ORDINALITY AS u(attnum, ord)
        JOIN pg_catalog.pg_attribute a
          ON a.attrelid = c.conrelid
         AND a.attnum = u.attnum
      ) = ARRAY['id', 'user_id']
  ) THEN
    ALTER TABLE public.emergency_contacts
      ADD CONSTRAINT uq_emergency_contacts_id_user UNIQUE (id, user_id);
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 2. TABLE 13: public.location_tracking_sessions (12 attributes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.location_tracking_sessions (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID        NOT NULL,
  sos_event_id      UUID        NULL     DEFAULT NULL,
  consent_granted   BOOLEAN     NOT NULL,
  consent_timestamp TIMESTAMPTZ NOT NULL,
  status            VARCHAR(20) NOT NULL DEFAULT 'active',
  started_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at        TIMESTAMPTZ NOT NULL,
  ended_at          TIMESTAMPTZ NULL     DEFAULT NULL,
  retention_until   TIMESTAMPTZ NULL     DEFAULT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT fk_lts_user
    FOREIGN KEY (user_id)
    REFERENCES public.user_profiles (id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  -- Enforces same-user ownership whenever linked to an SOS event
  CONSTRAINT fk_lts_sos_event_owner
    FOREIGN KEY (sos_event_id, user_id)
    REFERENCES public.sos_events (id, user_id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  -- Composite key referenced by location_updates and location_sharing_tokens
  CONSTRAINT uq_lts_id_user
    UNIQUE (id, user_id),

  -- Explicit affirmative consent is mandatory for every session row
  CONSTRAINT chk_lts_consent_required
    CHECK (consent_granted = true),

  CONSTRAINT chk_lts_consent_timeline
    CHECK (consent_timestamp <= started_at),

  CONSTRAINT chk_lts_status
    CHECK (status IN ('active', 'resolved', 'cancelled', 'expired')),

  -- Maximum tracking session duration: 2 hours
  CONSTRAINT chk_lts_duration_cap
    CHECK (
      expires_at > started_at
      AND expires_at <= started_at + interval '2 hours'
    ),

  -- Lifecycle & 24-hour raw location history retention invariants
  CONSTRAINT chk_lts_lifecycle_timestamps
    CHECK (
      (status = 'active' AND ended_at IS NULL AND retention_until IS NULL)
      OR
      (
        status IN ('resolved', 'cancelled', 'expired')
        AND ended_at IS NOT NULL
        AND ended_at >= started_at
        AND retention_until IS NOT NULL
        AND retention_until = ended_at + interval '24 hours'
      )
    )
);

-- Prevents multiple simultaneous active tracking sessions for the same user
CREATE UNIQUE INDEX IF NOT EXISTS uq_lts_one_active_per_user
  ON public.location_tracking_sessions (user_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_lts_user_started
  ON public.location_tracking_sessions (user_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_lts_sos_event
  ON public.location_tracking_sessions (sos_event_id)
  WHERE sos_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_lts_retention_cleanup
  ON public.location_tracking_sessions (retention_until)
  WHERE status IN ('resolved', 'cancelled', 'expired') AND retention_until IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. TABLE 14: public.location_updates (9 attributes)
--    Controlled denormalization of user_id enforces composite session ownership,
--    fast owner RLS without joins, and efficient streaming/retention queries.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.location_updates (
  id                  UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_session_id UUID             NOT NULL,
  user_id             UUID             NOT NULL,
  client_event_id     VARCHAR(100)     NOT NULL,
  latitude            DOUBLE PRECISION NOT NULL,
  longitude           DOUBLE PRECISION NOT NULL,
  accuracy_meters     DOUBLE PRECISION NOT NULL,
  recorded_at         TIMESTAMPTZ      NOT NULL,
  received_at         TIMESTAMPTZ      NOT NULL DEFAULT now(),

  CONSTRAINT fk_location_updates_session_owner
    FOREIGN KEY (tracking_session_id, user_id)
    REFERENCES public.location_tracking_sessions (id, user_id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  -- Duplicate client event prevention per tracking session
  CONSTRAINT uq_location_updates_session_event
    UNIQUE (tracking_session_id, client_event_id),

  CONSTRAINT chk_lu_client_event_id
    CHECK (pg_catalog.char_length(pg_catalog.btrim(client_event_id)) >= 4),

  -- Explicitly reject NaN, +Infinity, -Infinity, and out-of-range WGS84 bounds
  CONSTRAINT chk_lu_latitude_finite_bounds
    CHECK (
      latitude <> 'NaN'::double precision
      AND latitude <> 'Infinity'::double precision
      AND latitude <> '-Infinity'::double precision
      AND latitude >= -90.0
      AND latitude <= 90.0
    ),

  CONSTRAINT chk_lu_longitude_finite_bounds
    CHECK (
      longitude <> 'NaN'::double precision
      AND longitude <> 'Infinity'::double precision
      AND longitude <> '-Infinity'::double precision
      AND longitude >= -180.0
      AND longitude <= 180.0
    ),

  CONSTRAINT chk_lu_accuracy_finite_bounds
    CHECK (
      accuracy_meters <> 'NaN'::double precision
      AND accuracy_meters <> 'Infinity'::double precision
      AND accuracy_meters <> '-Infinity'::double precision
      AND accuracy_meters >= 0.0
      AND accuracy_meters <= 10000.0
    ),

  -- Prevent absurdly future-skewed device observations relative to server receipt
  CONSTRAINT chk_lu_recorded_not_future
    CHECK (recorded_at <= received_at + interval '1 minute')
);

-- Fast latest-authorized-location lookup per session
CREATE INDEX IF NOT EXISTS idx_lu_session_latest
  ON public.location_updates (tracking_session_id, recorded_at DESC, received_at DESC);

-- Streaming ingestion / retention sweep ordering
CREATE INDEX IF NOT EXISTS idx_lu_received_at
  ON public.location_updates (received_at DESC);

CREATE INDEX IF NOT EXISTS idx_lu_user_received
  ON public.location_updates (user_id, received_at DESC);

-- -----------------------------------------------------------------------------
-- 4. TABLE 15: public.location_sharing_tokens (11 attributes)
--    Stores SHA-256 hex digest (token_hash) ONLY — raw tokens are never stored.
--    Controlled denormalization of user_id guarantees via composite FKs that a
--    token can NEVER cross-link one user's session to another user's contact.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.location_sharing_tokens (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_session_id  UUID        NOT NULL,
  user_id              UUID        NOT NULL,
  emergency_contact_id UUID        NOT NULL,
  token_hash           CHAR(64)    NOT NULL,
  status               VARCHAR(20) NOT NULL DEFAULT 'pending',
  accepted_at          TIMESTAMPTZ NULL     DEFAULT NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at           TIMESTAMPTZ NOT NULL,
  revoked_at           TIMESTAMPTZ NULL     DEFAULT NULL,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT fk_lst_session_owner
    FOREIGN KEY (tracking_session_id, user_id)
    REFERENCES public.location_tracking_sessions (id, user_id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT fk_lst_contact_owner
    FOREIGN KEY (emergency_contact_id, user_id)
    REFERENCES public.emergency_contacts (id, user_id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT uq_lst_token_hash
    UNIQUE (token_hash),

  -- Enforces 64-character lowercase SHA-256 hex digest (blocks plaintext tokens)
  CONSTRAINT chk_lst_token_hash_sha256
    CHECK (token_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT chk_lst_status
    CHECK (status IN ('pending', 'active', 'revoked', 'expired')),

  CONSTRAINT chk_lst_expiration_after_creation
    CHECK (expires_at > created_at),

  -- Recipient acceptance and revocation timestamp consistency
  CONSTRAINT chk_lst_lifecycle_state
    CHECK (
      (status = 'pending' AND accepted_at IS NULL AND revoked_at IS NULL)
      OR (status = 'active' AND accepted_at IS NOT NULL AND accepted_at >= created_at AND revoked_at IS NULL)
      OR (status = 'revoked' AND revoked_at IS NOT NULL AND revoked_at >= created_at)
      OR (status = 'expired' AND revoked_at IS NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_lst_one_open_per_session_contact
  ON public.location_sharing_tokens (tracking_session_id, emergency_contact_id)
  WHERE status IN ('pending', 'active');

CREATE INDEX IF NOT EXISTS idx_lst_session_status
  ON public.location_sharing_tokens (tracking_session_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_lst_contact
  ON public.location_sharing_tokens (emergency_contact_id);

-- -----------------------------------------------------------------------------
-- 5. LIFECYCLE, VALIDATION & IMMUTABILITY TRIGGERS (Hardened search_path)
-- -----------------------------------------------------------------------------

-- 5A. Tracking sessions updated_at trigger
DROP TRIGGER IF EXISTS trg_lts_updated_at ON public.location_tracking_sessions;
CREATE TRIGGER trg_lts_updated_at
  BEFORE UPDATE ON public.location_tracking_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

-- 5B. Tracking sessions lifecycle & immutability guard
CREATE OR REPLACE FUNCTION public.fn_enforce_lts_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_sos_status VARCHAR(20);
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.sos_event_id IS NOT NULL THEN
      SELECT se.status INTO v_sos_status
      FROM public.sos_events se
      WHERE se.id = NEW.sos_event_id
        AND se.user_id = NEW.user_id;

      -- Only validate status here when the owned SOS row exists; missing or
      -- cross-user sos_event_id falls through to fk_lts_sos_event_owner (23503).
      IF FOUND AND NEW.status = 'active' AND v_sos_status IS DISTINCT FROM 'active' THEN
        RAISE EXCEPTION 'Cannot start active tracking session for inactive SOS event (%).', v_sos_status
          USING ERRCODE = '23514';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- Immutable identity & consent attributes
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'location_tracking_sessions.user_id is immutable' USING ERRCODE = '23514';
  END IF;

  IF NEW.sos_event_id IS DISTINCT FROM OLD.sos_event_id THEN
    RAISE EXCEPTION 'location_tracking_sessions.sos_event_id is immutable' USING ERRCODE = '23514';
  END IF;

  IF NEW.consent_granted IS DISTINCT FROM OLD.consent_granted
     OR NEW.consent_timestamp IS DISTINCT FROM OLD.consent_timestamp THEN
    RAISE EXCEPTION 'location_tracking_sessions consent fields are immutable' USING ERRCODE = '23514';
  END IF;

  IF NEW.started_at IS DISTINCT FROM OLD.started_at THEN
    RAISE EXCEPTION 'location_tracking_sessions.started_at is immutable' USING ERRCODE = '23514';
  END IF;

  -- Terminal states cannot reactivate or mutate closure metadata
  IF OLD.status IN ('resolved', 'cancelled', 'expired') THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Invalid tracking session transition from terminal status "%" to "%"', OLD.status, NEW.status
        USING ERRCODE = '23514';
    END IF;

    IF NEW.ended_at IS DISTINCT FROM OLD.ended_at
       OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
       OR NEW.retention_until IS DISTINCT FROM OLD.retention_until THEN
      RAISE EXCEPTION 'Terminated tracking session timestamps cannot be modified'
        USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
  END IF;

  -- Active session transitions
  IF OLD.status = 'active' THEN
    IF NEW.status = 'active' THEN
      IF NEW.ended_at IS NOT NULL OR NEW.retention_until IS NOT NULL THEN
        RAISE EXCEPTION 'Active tracking session must retain ended_at = NULL and retention_until = NULL'
          USING ERRCODE = '23514';
      END IF;
    ELSIF NEW.status IN ('resolved', 'cancelled', 'expired') THEN
      IF NEW.ended_at IS NULL THEN
        IF NEW.status = 'expired' THEN
          NEW.ended_at := OLD.expires_at;
        ELSE
          NEW.ended_at := GREATEST(pg_catalog.now(), OLD.started_at);
        END IF;
      END IF;

      NEW.retention_until := NEW.ended_at + interval '24 hours';
    ELSE
      RAISE EXCEPTION 'Invalid tracking session status "%"', NEW.status USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lts_enforce_lifecycle ON public.location_tracking_sessions;
CREATE TRIGGER trg_lts_enforce_lifecycle
  BEFORE INSERT OR UPDATE ON public.location_tracking_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_enforce_lts_lifecycle();

-- 5C. Immediate sharing token revocation when session ends or expires
CREATE OR REPLACE FUNCTION public.fn_cascade_stop_sharing_on_session_end()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF OLD.status = 'active' AND NEW.status IN ('resolved', 'cancelled', 'expired') THEN
    IF NEW.status = 'expired' THEN
      UPDATE public.location_sharing_tokens AS lst
      SET status = 'expired'
      WHERE lst.tracking_session_id = NEW.id
        AND lst.status IN ('pending', 'active');
    ELSE
      UPDATE public.location_sharing_tokens AS lst
      SET
        status = 'revoked',
        revoked_at = GREATEST(
          COALESCE(lst.revoked_at, NEW.ended_at, pg_catalog.now()),
          lst.created_at
        )
      WHERE lst.tracking_session_id = NEW.id
        AND lst.status IN ('pending', 'active');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lts_cascade_stop_sharing ON public.location_tracking_sessions;
CREATE TRIGGER trg_lts_cascade_stop_sharing
  AFTER UPDATE ON public.location_tracking_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_cascade_stop_sharing_on_session_end();

-- 5C-2. Immediate tracking termination & sharing cascade when linked SOS ends
CREATE OR REPLACE FUNCTION public.fn_cascade_stop_tracking_on_sos_end()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
BEGIN
  IF OLD.status = 'active' AND NEW.status IN ('resolved', 'cancelled') THEN
    UPDATE public.location_tracking_sessions AS lts
    SET
      status = CASE
        WHEN v_now >= lts.expires_at THEN 'expired'
        ELSE NEW.status
      END,
      ended_at = CASE
        WHEN v_now >= lts.expires_at THEN lts.expires_at
        ELSE GREATEST(COALESCE(NEW.resolved_at, v_now), lts.started_at)
      END
    WHERE lts.sos_event_id = NEW.id
      AND lts.user_id = NEW.user_id
      AND lts.status = 'active';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sos_events_cascade_stop_tracking ON public.sos_events;
CREATE TRIGGER trg_sos_events_cascade_stop_tracking
  AFTER UPDATE ON public.sos_events
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_cascade_stop_tracking_on_sos_end();

-- 5D. Location update validation trigger: rejects updates to inactive, expired,
--     or SOS-terminated tracking sessions
CREATE OR REPLACE FUNCTION public.fn_validate_location_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_session    public.location_tracking_sessions%ROWTYPE;
  v_sos_status VARCHAR(20);
  v_now        TIMESTAMPTZ := pg_catalog.now();
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'location_updates records are append-only and immutable'
      USING ERRCODE = '23514';
  END IF;

  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = NEW.tracking_session_id
    AND lts.user_id = NEW.user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'UNAUTHORIZED_TRACKING_SESSION: Tracking session does not exist for this user'
      USING ERRCODE = '23503';
  END IF;

  IF v_session.consent_granted IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'CONSENT_REQUIRED: Location updates require explicit tracking consent'
      USING ERRCODE = '23514';
  END IF;

  IF v_session.status <> 'active' OR v_session.ended_at IS NOT NULL THEN
    RAISE EXCEPTION 'INACTIVE_TRACKING_SESSION: Cannot record location updates for % session', v_session.status
      USING ERRCODE = '23514';
  END IF;

  IF v_now >= v_session.expires_at OR NEW.received_at >= v_session.expires_at THEN
    RAISE EXCEPTION 'TRACKING_SESSION_EXPIRED: Cannot record location updates at or past session expiration (%)' , v_session.expires_at
      USING ERRCODE = '23514';
  END IF;

  IF v_session.sos_event_id IS NOT NULL THEN
    SELECT se.status
    INTO v_sos_status
    FROM public.sos_events se
    WHERE se.id = v_session.sos_event_id
      AND se.user_id = v_session.user_id;

    IF v_sos_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'INACTIVE_SOS_EVENT: Cannot record location updates for % SOS event', COALESCE(v_sos_status, 'missing')
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.recorded_at < (v_session.started_at - interval '1 minute') THEN
    RAISE EXCEPTION 'INVALID_LOCATION_TIMESTAMP: Device recorded_at (%) precedes tracking session start (%)' , NEW.recorded_at, v_session.started_at
      USING ERRCODE = '23514';
  END IF;

  IF NEW.recorded_at >= v_session.expires_at THEN
    RAISE EXCEPTION 'INVALID_LOCATION_TIMESTAMP: Device recorded_at (%) reaches or exceeds tracking session expiration (%)' , NEW.recorded_at, v_session.expires_at
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lu_validate_insert_update ON public.location_updates;
CREATE TRIGGER trg_lu_validate_insert_update
  BEFORE INSERT OR UPDATE ON public.location_updates
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_validate_location_update();

-- 5E. Location sharing tokens updated_at & lifecycle trigger
DROP TRIGGER IF EXISTS trg_lst_updated_at ON public.location_sharing_tokens;
CREATE TRIGGER trg_lst_updated_at
  BEFORE UPDATE ON public.location_sharing_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

CREATE OR REPLACE FUNCTION public.fn_enforce_lst_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_session        public.location_tracking_sessions%ROWTYPE;
  v_contact_active BOOLEAN;
  v_sos_status     VARCHAR(20);
  v_now            TIMESTAMPTZ := pg_catalog.now();
BEGIN
  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = NEW.tracking_session_id
    AND lts.user_id = NEW.user_id;

  IF NOT FOUND THEN
    IF TG_OP = 'INSERT' THEN
      -- Allow fk_lst_session_owner to raise SQLSTATE 23503 with constraint metadata
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Tracking session (%) does not belong to user (%)', NEW.tracking_session_id, NEW.user_id
      USING ERRCODE = '23503';
  END IF;

  -- Enforce sharing expiration <= session expiration at all times
  IF NEW.expires_at > v_session.expires_at THEN
    RAISE EXCEPTION 'Sharing token expiration (%) cannot exceed parent tracking session expiration (%)' , NEW.expires_at, v_session.expires_at
      USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT ec.is_active
    INTO v_contact_active
    FROM public.emergency_contacts ec
    WHERE ec.id = NEW.emergency_contact_id
      AND ec.user_id = NEW.user_id;

    -- Missing or cross-user emergency contact falls through to fk_lst_contact_owner (23503);
    -- inactive owned contact explicitly raises 23514.
    IF FOUND AND v_contact_active IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'Sharing authorization requires an active emergency contact owned by the user'
        USING ERRCODE = '23514';
    END IF;

    IF NEW.status IN ('pending', 'active') THEN
      IF v_session.status <> 'active' OR v_now >= v_session.expires_at OR v_now >= NEW.expires_at THEN
        RAISE EXCEPTION 'Cannot issue open sharing token for inactive or expired tracking session'
          USING ERRCODE = '23514';
      END IF;

      IF v_session.sos_event_id IS NOT NULL THEN
        SELECT se.status
        INTO v_sos_status
        FROM public.sos_events se
        WHERE se.id = v_session.sos_event_id
          AND se.user_id = v_session.user_id;

        IF v_sos_status IS DISTINCT FROM 'active' THEN
          RAISE EXCEPTION 'Cannot issue sharing token for non-active SOS event (%).', COALESCE(v_sos_status, 'missing')
            USING ERRCODE = '23514';
        END IF;
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  -- Immutability guards on UPDATE
  IF NEW.tracking_session_id IS DISTINCT FROM OLD.tracking_session_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.emergency_contact_id IS DISTINCT FROM OLD.emergency_contact_id
     OR NEW.token_hash IS DISTINCT FROM OLD.token_hash
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Immutable location_sharing_tokens identity/hash fields cannot be altered'
      USING ERRCODE = '23514';
  END IF;

  -- Terminal sharing states ('revoked', 'expired') cannot be reopened
  IF OLD.status IN ('revoked', 'expired') THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Terminated sharing token status "%" cannot transition to "%"', OLD.status, NEW.status
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  -- Transition pending -> active requires valid unrevoked non-expired session, SOS & token
  IF OLD.status = 'pending' AND NEW.status = 'active' THEN
    IF v_session.status <> 'active' OR v_now >= v_session.expires_at OR v_now >= NEW.expires_at THEN
      RAISE EXCEPTION 'Cannot accept sharing token after session termination or expiration'
        USING ERRCODE = '23514';
    END IF;

    IF v_session.sos_event_id IS NOT NULL THEN
      SELECT se.status
      INTO v_sos_status
      FROM public.sos_events se
      WHERE se.id = v_session.sos_event_id
        AND se.user_id = v_session.user_id;

      IF v_sos_status IS DISTINCT FROM 'active' THEN
        RAISE EXCEPTION 'Cannot accept sharing token for non-active SOS event (%).', COALESCE(v_sos_status, 'missing')
          USING ERRCODE = '23514';
      END IF;
    END IF;

    NEW.accepted_at := COALESCE(NEW.accepted_at, v_now);
  END IF;

  IF NEW.status = 'revoked' AND NEW.revoked_at IS NULL THEN
    NEW.revoked_at := v_now;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lst_enforce_lifecycle ON public.location_sharing_tokens;
CREATE TRIGGER trg_lst_enforce_lifecycle
  BEFORE INSERT OR UPDATE ON public.location_sharing_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_enforce_lst_lifecycle();

-- -----------------------------------------------------------------------------
-- 6. ROW-LEVEL SECURITY POLICIES (All 3 New Tables)
--    Mirrors Migration 004: owner-only SELECT, zero anon access, and
--    AS RESTRICTIVE write denial so authenticated clients mutate state only
--    through validated SECURITY DEFINER transaction functions.
-- -----------------------------------------------------------------------------
ALTER TABLE public.location_tracking_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_updates           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_sharing_tokens    ENABLE ROW LEVEL SECURITY;

-- location_tracking_sessions policies
DROP POLICY IF EXISTS pol_lts_select_own          ON public.location_tracking_sessions;
DROP POLICY IF EXISTS pol_lts_deny_direct_insert  ON public.location_tracking_sessions;
DROP POLICY IF EXISTS pol_lts_deny_direct_update  ON public.location_tracking_sessions;
DROP POLICY IF EXISTS pol_lts_deny_direct_delete  ON public.location_tracking_sessions;

CREATE POLICY pol_lts_select_own
  ON public.location_tracking_sessions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_lts_deny_direct_insert
  ON public.location_tracking_sessions
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

CREATE POLICY pol_lts_deny_direct_update
  ON public.location_tracking_sessions
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_lts_deny_direct_delete
  ON public.location_tracking_sessions
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

-- location_updates policies
DROP POLICY IF EXISTS pol_lu_select_own           ON public.location_updates;
DROP POLICY IF EXISTS pol_lu_deny_direct_insert   ON public.location_updates;
DROP POLICY IF EXISTS pol_lu_deny_direct_update   ON public.location_updates;
DROP POLICY IF EXISTS pol_lu_deny_direct_delete   ON public.location_updates;

CREATE POLICY pol_lu_select_own
  ON public.location_updates
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_lu_deny_direct_insert
  ON public.location_updates
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

CREATE POLICY pol_lu_deny_direct_update
  ON public.location_updates
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_lu_deny_direct_delete
  ON public.location_updates
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

-- location_sharing_tokens policies
DROP POLICY IF EXISTS pol_lst_select_own          ON public.location_sharing_tokens;
DROP POLICY IF EXISTS pol_lst_deny_direct_insert  ON public.location_sharing_tokens;
DROP POLICY IF EXISTS pol_lst_deny_direct_update  ON public.location_sharing_tokens;
DROP POLICY IF EXISTS pol_lst_deny_direct_delete  ON public.location_sharing_tokens;

CREATE POLICY pol_lst_select_own
  ON public.location_sharing_tokens
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_lst_deny_direct_insert
  ON public.location_sharing_tokens
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

CREATE POLICY pol_lst_deny_direct_update
  ON public.location_sharing_tokens
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_lst_deny_direct_delete
  ON public.location_sharing_tokens
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

-- -----------------------------------------------------------------------------
-- 7. HARDENED TRANSACTION FUNCTIONS (Fixed search_path = pg_catalog, public)
-- -----------------------------------------------------------------------------

-- 7A. Start consented tracking session (authenticated owner)
CREATE OR REPLACE FUNCTION public.fn_start_location_tracking_session(
  p_sos_event_id     UUID DEFAULT NULL,
  p_consent_granted  BOOLEAN DEFAULT false,
  p_duration_minutes INTEGER DEFAULT 120
)
RETURNS TABLE (
  session_id        UUID,
  user_id           UUID,
  sos_event_id      UUID,
  status            VARCHAR(20),
  started_at        TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ,
  consent_timestamp TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id     UUID := auth.uid();
  v_now         TIMESTAMPTZ := pg_catalog.now();
  v_expires_at  TIMESTAMPTZ;
  v_session_id  UUID;
  v_sos_status  VARCHAR(20);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to start live location tracking.'
      USING ERRCODE = '42501';
  END IF;

  IF p_consent_granted IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'CONSENT_REQUIRED: Explicit user consent is mandatory before starting location tracking.'
      USING ERRCODE = '23514';
  END IF;

  IF p_duration_minutes IS NULL OR p_duration_minutes < 1 OR p_duration_minutes > 120 THEN
    RAISE EXCEPTION 'INVALID_DURATION: Tracking session duration must be between 1 and 120 minutes.'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.user_profiles up WHERE up.id = v_user_id) THEN
    RAISE EXCEPTION 'PROFILE_REQUIRED: User profile must exist before starting location tracking.'
      USING ERRCODE = '23503';
  END IF;

  -- Serialize concurrent session creation attempts for the same user
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_lts:' || v_user_id::text)
  );

  -- Lazily close any overdue active session owned by this user
  UPDATE public.location_tracking_sessions AS lts
  SET status = 'expired'
  WHERE lts.user_id = v_user_id
    AND lts.status = 'active'
    AND lts.expires_at <= v_now;

  IF EXISTS (
    SELECT 1
    FROM public.location_tracking_sessions lts
    WHERE lts.user_id = v_user_id
      AND lts.status = 'active'
  ) THEN
    RAISE EXCEPTION 'ACTIVE_TRACKING_SESSION_EXISTS: Resolve or cancel the active tracking session before starting another.'
      USING ERRCODE = '23505';
  END IF;

  IF p_sos_event_id IS NOT NULL THEN
    SELECT se.status
    INTO v_sos_status
    FROM public.sos_events se
    WHERE se.id = p_sos_event_id
      AND se.user_id = v_user_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'SOS_EVENT_ACCESS_DENIED: Associated SOS event not found for authenticated user.'
        USING ERRCODE = '23503';
    END IF;

    IF v_sos_status <> 'active' THEN
      RAISE EXCEPTION 'INACTIVE_SOS_EVENT: Cannot link tracking session to % SOS event.', v_sos_status
        USING ERRCODE = '23514';
    END IF;
  END IF;

  v_expires_at := v_now + pg_catalog.make_interval(mins => p_duration_minutes);

  INSERT INTO public.location_tracking_sessions AS lts (
    user_id,
    sos_event_id,
    consent_granted,
    consent_timestamp,
    status,
    started_at,
    expires_at
  )
  VALUES (
    v_user_id,
    p_sos_event_id,
    true,
    v_now,
    'active',
    v_now,
    v_expires_at
  )
  RETURNING lts.id INTO v_session_id;

  RETURN QUERY
  SELECT
    v_session_id,
    v_user_id,
    p_sos_event_id,
    'active'::VARCHAR(20),
    v_now,
    v_expires_at,
    v_now;
END;
$$;

-- 7B. Record finite validated location update (authenticated owner)
CREATE OR REPLACE FUNCTION public.fn_record_location_update(
  p_tracking_session_id UUID,
  p_client_event_id     VARCHAR(100),
  p_latitude            DOUBLE PRECISION,
  p_longitude           DOUBLE PRECISION,
  p_accuracy_meters     DOUBLE PRECISION,
  p_recorded_at         TIMESTAMPTZ DEFAULT now()
)
RETURNS TABLE (
  location_update_id UUID,
  tracking_session_id UUID,
  received_at         TIMESTAMPTZ,
  duplicate_ignored   BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id     UUID := auth.uid();
  v_now         TIMESTAMPTZ := pg_catalog.now();
  v_recorded_at TIMESTAMPTZ;
  v_session     public.location_tracking_sessions%ROWTYPE;
  v_sos_status  VARCHAR(20);
  v_existing    public.location_updates%ROWTYPE;
  v_update_id   UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to record location update.'
      USING ERRCODE = '42501';
  END IF;

  IF p_tracking_session_id IS NULL THEN
    RAISE EXCEPTION 'Valid tracking_session_id is required.' USING ERRCODE = '23514';
  END IF;

  IF p_client_event_id IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_client_event_id)) < 4 THEN
    RAISE EXCEPTION 'Valid client_event_id is required for duplicate prevention.' USING ERRCODE = '23514';
  END IF;

  IF p_latitude IS NULL
     OR p_latitude = 'NaN'::double precision
     OR p_latitude < -90.0
     OR p_latitude > 90.0 THEN
    RAISE EXCEPTION 'INVALID_LATITUDE: Latitude must be finite and within [-90, 90].' USING ERRCODE = '23514';
  END IF;

  IF p_longitude IS NULL
     OR p_longitude = 'NaN'::double precision
     OR p_longitude < -180.0
     OR p_longitude > 180.0 THEN
    RAISE EXCEPTION 'INVALID_LONGITUDE: Longitude must be finite and within [-180, 180].' USING ERRCODE = '23514';
  END IF;

  IF p_accuracy_meters IS NULL
     OR p_accuracy_meters = 'NaN'::double precision
     OR p_accuracy_meters < 0.0
     OR p_accuracy_meters > 10000.0 THEN
    RAISE EXCEPTION 'INVALID_ACCURACY: accuracy_meters must be finite and within [0, 10000].' USING ERRCODE = '23514';
  END IF;

  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = p_tracking_session_id
    AND lts.user_id = v_user_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TRACKING_SESSION_NOT_FOUND: Session does not exist for authenticated user.'
      USING ERRCODE = '23503';
  END IF;

  IF v_session.status <> 'active' OR v_session.ended_at IS NOT NULL THEN
    RAISE EXCEPTION 'INACTIVE_TRACKING_SESSION: Session status is %.', v_session.status
      USING ERRCODE = '23514';
  END IF;

  IF v_now >= v_session.expires_at THEN
    RAISE EXCEPTION 'TRACKING_SESSION_EXPIRED: Tracking session expired at %.', v_session.expires_at
      USING ERRCODE = '23514';
  END IF;

  IF v_session.sos_event_id IS NOT NULL THEN
    SELECT se.status
    INTO v_sos_status
    FROM public.sos_events se
    WHERE se.id = v_session.sos_event_id
      AND se.user_id = v_user_id;

    IF v_sos_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'INACTIVE_SOS_EVENT: Associated SOS event is %.', COALESCE(v_sos_status, 'missing')
        USING ERRCODE = '23514';
    END IF;
  END IF;

  v_recorded_at := COALESCE(p_recorded_at, v_now);

  -- Concurrent-safe idempotent insert on (tracking_session_id, client_event_id)
  INSERT INTO public.location_updates AS lu (
    tracking_session_id,
    user_id,
    client_event_id,
    latitude,
    longitude,
    accuracy_meters,
    recorded_at,
    received_at
  )
  VALUES (
    p_tracking_session_id,
    v_user_id,
    p_client_event_id,
    p_latitude,
    p_longitude,
    p_accuracy_meters,
    v_recorded_at,
    v_now
  )
  ON CONFLICT ON CONSTRAINT uq_location_updates_session_event DO NOTHING
  RETURNING lu.id INTO v_update_id;

  IF v_update_id IS NOT NULL THEN
    RETURN QUERY SELECT v_update_id, p_tracking_session_id, v_now, false;
    RETURN;
  END IF;

  SELECT lu.*
  INTO v_existing
  FROM public.location_updates lu
  WHERE lu.tracking_session_id = p_tracking_session_id
    AND lu.client_event_id = p_client_event_id;

  RETURN QUERY SELECT v_existing.id, v_existing.tracking_session_id, v_existing.received_at, true;
END;
$$;

-- 7C. Terminate active tracking session & immediately stop sharing (authenticated owner)
CREATE OR REPLACE FUNCTION public.fn_stop_location_tracking_session(
  p_tracking_session_id UUID,
  p_next_status         VARCHAR(20) DEFAULT 'resolved'
)
RETURNS TABLE (
  id              UUID,
  status          VARCHAR(20),
  ended_at        TIMESTAMPTZ,
  retention_until TIMESTAMPTZ,
  tokens_stopped  INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id         UUID := auth.uid();
  v_now             TIMESTAMPTZ := pg_catalog.now();
  v_session         public.location_tracking_sessions%ROWTYPE;
  v_effective_next  VARCHAR(20);
  v_ended_at        TIMESTAMPTZ;
  v_retention_until TIMESTAMPTZ;
  v_tokens_stopped  INTEGER := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to stop location tracking.'
      USING ERRCODE = '42501';
  END IF;

  IF p_next_status IS NULL OR p_next_status NOT IN ('resolved', 'cancelled') THEN
    RAISE EXCEPTION 'Tracking session can only be stopped with resolved or cancelled status.'
      USING ERRCODE = '23514';
  END IF;

  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = p_tracking_session_id
    AND lts.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_session.status <> 'active' THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Tracking session is already %.', v_session.status
      USING ERRCODE = '23514';
  END IF;

  IF v_now >= v_session.expires_at THEN
    v_effective_next := 'expired';
    v_ended_at := v_session.expires_at;
  ELSE
    v_effective_next := p_next_status;
    v_ended_at := GREATEST(v_now, v_session.started_at);
  END IF;

  SELECT COUNT(*)
  INTO v_tokens_stopped
  FROM public.location_sharing_tokens lst
  WHERE lst.tracking_session_id = v_session.id
    AND lst.status IN ('pending', 'active');

  UPDATE public.location_tracking_sessions AS lts
  SET
    status = v_effective_next,
    ended_at = v_ended_at
  WHERE lts.id = v_session.id
    AND lts.user_id = v_user_id
    AND lts.status = 'active'
  RETURNING lts.retention_until INTO v_retention_until;

  RETURN QUERY SELECT v_session.id, v_effective_next, v_ended_at, v_retention_until, v_tokens_stopped;
END;
$$;

-- 7D. Revoke an individual sharing token immediately (authenticated owner)
CREATE OR REPLACE FUNCTION public.fn_revoke_location_sharing_token(
  p_token_id UUID
)
RETURNS TABLE (
  token_id   UUID,
  status     VARCHAR(20),
  revoked_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id    UUID := auth.uid();
  v_now        TIMESTAMPTZ := pg_catalog.now();
  v_token      public.location_sharing_tokens%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to revoke location sharing token.'
      USING ERRCODE = '42501';
  END IF;

  SELECT lst.*
  INTO v_token
  FROM public.location_sharing_tokens lst
  WHERE lst.id = p_token_id
    AND lst.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_token.status IN ('revoked', 'expired') THEN
    RETURN QUERY SELECT v_token.id, v_token.status, v_token.revoked_at;
    RETURN;
  END IF;

  UPDATE public.location_sharing_tokens AS lst
  SET
    status = 'revoked',
    revoked_at = v_now
  WHERE lst.id = v_token.id
    AND lst.user_id = v_user_id;

  RETURN QUERY SELECT v_token.id, 'revoked'::VARCHAR(20), v_now;
END;
$$;

-- 7E. Issue hashed sharing token (service_role ONLY — raw token stays outside DB)
CREATE OR REPLACE FUNCTION public.fn_issue_location_sharing_token(
  p_owner_user_id        UUID,
  p_tracking_session_id  UUID,
  p_emergency_contact_id UUID,
  p_token_hash           CHAR(64),
  p_expires_at           TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  token_id            UUID,
  tracking_session_id UUID,
  emergency_contact_id UUID,
  status              VARCHAR(20),
  expires_at          TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now            TIMESTAMPTZ := pg_catalog.now();
  v_session        public.location_tracking_sessions%ROWTYPE;
  v_contact_active BOOLEAN;
  v_sos_status     VARCHAR(20);
  v_eff_expires    TIMESTAMPTZ;
  v_token_id       UUID;
BEGIN
  IF p_owner_user_id IS NULL OR p_tracking_session_id IS NULL OR p_emergency_contact_id IS NULL THEN
    RAISE EXCEPTION 'Owner user, session, and emergency contact IDs are required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_TOKEN_HASH: Token hash must be a 64-character lowercase SHA-256 hex digest.'
      USING ERRCODE = '23514';
  END IF;

  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = p_tracking_session_id
    AND lts.user_id = p_owner_user_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tracking session not found for specified owner.' USING ERRCODE = '23503';
  END IF;

  SELECT ec.is_active
  INTO v_contact_active
  FROM public.emergency_contacts ec
  WHERE ec.id = p_emergency_contact_id
    AND ec.user_id = p_owner_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EMERGENCY_CONTACT_NOT_FOUND: Emergency contact not found for specified owner.'
      USING ERRCODE = '23503';
  END IF;

  IF v_contact_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'INACTIVE_EMERGENCY_CONTACT: Sharing authorization requires an active emergency contact.'
      USING ERRCODE = '23514';
  END IF;

  IF v_session.status <> 'active' OR v_now >= v_session.expires_at THEN
    RAISE EXCEPTION 'Cannot share location for inactive or expired tracking session.'
      USING ERRCODE = '23514';
  END IF;

  IF v_session.sos_event_id IS NOT NULL THEN
    SELECT se.status
    INTO v_sos_status
    FROM public.sos_events se
    WHERE se.id = v_session.sos_event_id
      AND se.user_id = p_owner_user_id;

    IF v_sos_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'Cannot share location when linked SOS event is %.', COALESCE(v_sos_status, 'missing')
        USING ERRCODE = '23514';
    END IF;
  END IF;

  v_eff_expires := LEAST(COALESCE(p_expires_at, v_session.expires_at), v_session.expires_at);

  IF v_eff_expires <= v_now THEN
    RAISE EXCEPTION 'Sharing token expiration must be in the future.' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.location_sharing_tokens AS lst (
    tracking_session_id,
    user_id,
    emergency_contact_id,
    token_hash,
    status,
    created_at,
    expires_at
  )
  VALUES (
    p_tracking_session_id,
    p_owner_user_id,
    p_emergency_contact_id,
    p_token_hash,
    'pending',
    v_now,
    v_eff_expires
  )
  RETURNING lst.id INTO v_token_id;

  RETURN QUERY SELECT v_token_id, p_tracking_session_id, p_emergency_contact_id, 'pending'::VARCHAR(20), v_eff_expires;
END;
$$;

-- 7F. Recipient acceptance of sharing authorization (service_role ONLY)
--     Note: Acceptance validates token/session/SOS/contact state only; actual
--     recipient identity verification must be implemented in Prompt 34.
CREATE OR REPLACE FUNCTION public.fn_accept_location_sharing_token(
  p_token_hash CHAR(64)
)
RETURNS TABLE (
  token_id            UUID,
  tracking_session_id UUID,
  status              VARCHAR(20),
  accepted_at         TIMESTAMPTZ,
  expires_at          TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now            TIMESTAMPTZ := pg_catalog.now();
  v_token          public.location_sharing_tokens%ROWTYPE;
  v_session        public.location_tracking_sessions%ROWTYPE;
  v_contact_active BOOLEAN;
  v_sos_status     VARCHAR(20);
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN;
  END IF;

  SELECT lst.*
  INTO v_token
  FROM public.location_sharing_tokens lst
  WHERE lst.token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = v_token.tracking_session_id
    AND lts.user_id = v_token.user_id;

  SELECT ec.is_active
  INTO v_contact_active
  FROM public.emergency_contacts ec
  WHERE ec.id = v_token.emergency_contact_id
    AND ec.user_id = v_token.user_id;

  IF v_session.sos_event_id IS NOT NULL THEN
    SELECT se.status
    INTO v_sos_status
    FROM public.sos_events se
    WHERE se.id = v_session.sos_event_id
      AND se.user_id = v_session.user_id;
  ELSE
    v_sos_status := 'active';
  END IF;

  IF v_token.revoked_at IS NOT NULL
     OR v_token.status IN ('revoked', 'expired')
     OR v_now >= v_token.expires_at
     OR v_session.status <> 'active'
     OR v_session.consent_granted IS DISTINCT FROM true
     OR v_session.ended_at IS NOT NULL
     OR v_now >= v_session.expires_at
     OR v_sos_status IS DISTINCT FROM 'active'
     OR v_contact_active IS DISTINCT FROM true THEN
    RETURN;
  END IF;

  IF v_token.status = 'active' AND v_token.accepted_at IS NOT NULL THEN
    RETURN QUERY SELECT v_token.id, v_token.tracking_session_id, v_token.status, v_token.accepted_at, v_token.expires_at;
    RETURN;
  END IF;

  UPDATE public.location_sharing_tokens AS lst
  SET
    status = 'active',
    accepted_at = v_now
  WHERE lst.id = v_token.id
    AND lst.status = 'pending';

  RETURN QUERY SELECT v_token.id, v_token.tracking_session_id, 'active'::VARCHAR(20), v_now, v_token.expires_at;
END;
$$;

-- 7G. Narrowly scoped authorized recipient location read (service_role ONLY)
--     Enforces at runtime: valid SHA-256 hash, recipient acceptance (status='active'
--     & accepted_at NOT NULL), unrevoked token, active consented session, active
--     linked SOS event (if any), active owner-matched emergency contact, and
--     strict exclusive expiration checks (v_now < expires_at on token & session).
CREATE OR REPLACE FUNCTION public.fn_get_authorized_shared_location(
  p_token_hash CHAR(64)
)
RETURNS TABLE (
  tracking_session_id UUID,
  latitude            DOUBLE PRECISION,
  longitude           DOUBLE PRECISION,
  accuracy_meters     DOUBLE PRECISION,
  recorded_at         TIMESTAMPTZ,
  received_at         TIMESTAMPTZ,
  session_expires_at  TIMESTAMPTZ,
  token_expires_at    TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    lts.id,
    lu.latitude,
    lu.longitude,
    lu.accuracy_meters,
    lu.recorded_at,
    lu.received_at,
    lts.expires_at,
    lst.expires_at
  FROM public.location_sharing_tokens lst
  INNER JOIN public.location_tracking_sessions lts
    ON lts.id = lst.tracking_session_id
   AND lts.user_id = lst.user_id
  INNER JOIN public.emergency_contacts ec
    ON ec.id = lst.emergency_contact_id
   AND ec.user_id = lst.user_id
  LEFT JOIN public.sos_events se
    ON se.id = lts.sos_event_id
   AND se.user_id = lts.user_id
  INNER JOIN LATERAL (
    SELECT
      u.latitude,
      u.longitude,
      u.accuracy_meters,
      u.recorded_at,
      u.received_at
    FROM public.location_updates u
    WHERE u.tracking_session_id = lts.id
      AND u.user_id = lts.user_id
    ORDER BY u.recorded_at DESC, u.received_at DESC
    LIMIT 1
  ) lu ON true
  WHERE lst.token_hash = p_token_hash
    AND lst.status = 'active'
    AND lst.accepted_at IS NOT NULL
    AND lst.revoked_at IS NULL
    AND v_now < lst.expires_at
    AND lts.status = 'active'
    AND lts.consent_granted = true
    AND lts.ended_at IS NULL
    AND v_now < lts.expires_at
    AND (lts.sos_event_id IS NULL OR se.status = 'active')
    AND ec.is_active = true;
END;
$$;

-- 7H. Retention & expiry cleanup function (service_role ONLY — not auto-scheduled)
--     Uses FOR UPDATE SKIP LOCKED and defensive status guards so concurrent
--     owner terminations/revocations cannot be overwritten or cause aborts.
CREATE OR REPLACE FUNCTION public.fn_cleanup_expired_location_data(
  p_batch_limit    INTEGER DEFAULT 500,
  p_reference_time TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  sessions_expired        INTEGER,
  tokens_expired          INTEGER,
  location_updates_purged INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now              TIMESTAMPTZ := COALESCE(p_reference_time, pg_catalog.now());
  v_limit            INTEGER := GREATEST(1, LEAST(COALESCE(p_batch_limit, 500), 5000));
  v_sessions_expired INTEGER := 0;
  v_tokens_expired   INTEGER := 0;
  v_updates_purged   INTEGER := 0;
BEGIN
  -- 1. Close overdue active sessions safely under concurrency
  WITH overdue_sessions AS (
    SELECT lts.id
    FROM public.location_tracking_sessions lts
    WHERE lts.status = 'active'
      AND lts.expires_at <= v_now
    ORDER BY lts.expires_at ASC
    LIMIT v_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.location_tracking_sessions AS lts
  SET status = 'expired'
  FROM overdue_sessions os
  WHERE lts.id = os.id
    AND lts.status = 'active'
    AND lts.expires_at <= v_now;
  GET DIAGNOSTICS v_sessions_expired = ROW_COUNT;

  -- 2. Mark any overdue pending/active sharing tokens as expired safely
  WITH overdue_tokens AS (
    SELECT lst.id
    FROM public.location_sharing_tokens lst
    WHERE lst.status IN ('pending', 'active')
      AND lst.expires_at <= v_now
    ORDER BY lst.expires_at ASC
    LIMIT v_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.location_sharing_tokens AS lst
  SET status = 'expired'
  FROM overdue_tokens ot
  WHERE lst.id = ot.id
    AND lst.status IN ('pending', 'active')
    AND lst.expires_at <= v_now;
  GET DIAGNOSTICS v_tokens_expired = ROW_COUNT;

  -- 3. Purge raw location updates past 24-hour post-termination retention window
  WITH expired_updates AS (
    SELECT lu.id
    FROM public.location_updates lu
    INNER JOIN public.location_tracking_sessions lts
      ON lts.id = lu.tracking_session_id
     AND lts.user_id = lu.user_id
    WHERE lts.status IN ('resolved', 'cancelled', 'expired')
      AND lts.retention_until IS NOT NULL
      AND lts.retention_until <= v_now
    ORDER BY lts.retention_until ASC
    LIMIT v_limit
    FOR UPDATE OF lu SKIP LOCKED
  )
  DELETE FROM public.location_updates AS lu
  USING expired_updates eu
  WHERE lu.id = eu.id;
  GET DIAGNOSTICS v_updates_purged = ROW_COUNT;

  RETURN QUERY SELECT v_sessions_expired, v_tokens_expired, v_updates_purged;
END;
$$;

-- -----------------------------------------------------------------------------
-- 8. LEAST-PRIVILEGE GRANTS & REVOCATIONS
-- -----------------------------------------------------------------------------

-- Revoke broad defaults on all 3 new tables
REVOKE ALL ON TABLE public.location_tracking_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.location_updates           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.location_sharing_tokens    FROM PUBLIC, anon, authenticated;

-- Backend service_role gets full control over the 3 new tables
GRANT ALL ON TABLE public.location_tracking_sessions TO service_role;
GRANT ALL ON TABLE public.location_updates           TO service_role;
GRANT ALL ON TABLE public.location_sharing_tokens    TO service_role;

-- Authenticated owners get SELECT-only on their own tracking rows,
-- EXCLUDING token_hash on location_sharing_tokens.
GRANT SELECT ON TABLE public.location_tracking_sessions TO authenticated;
GRANT SELECT ON TABLE public.location_updates           TO authenticated;
GRANT SELECT (
  id,
  tracking_session_id,
  user_id,
  emergency_contact_id,
  status,
  accepted_at,
  created_at,
  expires_at,
  revoked_at,
  updated_at
) ON public.location_sharing_tokens TO authenticated;

-- Revoke ALL EXECUTE on every new trigger & RPC function from PUBLIC, anon, authenticated, service_role first
REVOKE ALL ON FUNCTION public.fn_enforce_lts_lifecycle()                         FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_cascade_stop_sharing_on_session_end()           FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_cascade_stop_tracking_on_sos_end()              FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_validate_location_update()                      FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_enforce_lst_lifecycle()                         FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_start_location_tracking_session(UUID, BOOLEAN, INTEGER) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_record_location_update(UUID, VARCHAR, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_stop_location_tracking_session(UUID, VARCHAR)   FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_revoke_location_sharing_token(UUID)             FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_issue_location_sharing_token(UUID, UUID, UUID, CHAR, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_accept_location_sharing_token(CHAR)             FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_get_authorized_shared_location(CHAR)            FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_cleanup_expired_location_data(INTEGER, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated, service_role;

-- Grant owner-scoped RPCs ONLY to authenticated
GRANT EXECUTE ON FUNCTION public.fn_start_location_tracking_session(UUID, BOOLEAN, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_record_location_update(UUID, VARCHAR, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_stop_location_tracking_session(UUID, VARCHAR)   TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_revoke_location_sharing_token(UUID)             TO authenticated;

-- Grant recipient-token lifecycle, recipient read, and retention cleanup ONLY to service_role
GRANT EXECUTE ON FUNCTION public.fn_issue_location_sharing_token(UUID, UUID, UUID, CHAR, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_accept_location_sharing_token(CHAR)             TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_get_authorized_shared_location(CHAR)            TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_cleanup_expired_location_data(INTEGER, TIMESTAMPTZ) TO service_role;

-- Explicitly isolate safestride_ai_monitor_writer from all location objects
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'safestride_ai_monitor_writer'
  ) THEN
    REVOKE ALL ON TABLE public.location_tracking_sessions FROM safestride_ai_monitor_writer;
    REVOKE ALL ON TABLE public.location_updates           FROM safestride_ai_monitor_writer;
    REVOKE ALL ON TABLE public.location_sharing_tokens    FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_enforce_lts_lifecycle()                         FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_cascade_stop_sharing_on_session_end()           FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_cascade_stop_tracking_on_sos_end()              FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_validate_location_update()                      FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_enforce_lst_lifecycle()                         FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_start_location_tracking_session(UUID, BOOLEAN, INTEGER) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_record_location_update(UUID, VARCHAR, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, TIMESTAMPTZ) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_stop_location_tracking_session(UUID, VARCHAR)   FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_revoke_location_sharing_token(UUID)             FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_issue_location_sharing_token(UUID, UUID, UUID, CHAR, TIMESTAMPTZ) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_accept_location_sharing_token(CHAR)             FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_get_authorized_shared_location(CHAR)            FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_cleanup_expired_location_data(INTEGER, TIMESTAMPTZ) FROM safestride_ai_monitor_writer;
  END IF;
END
$$;

COMMIT;
