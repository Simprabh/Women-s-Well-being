-- =============================================================================
-- SafeStride — Prompt 34, 34A & 34B Functional Safety System, Contact Onboarding,
--              Consent & Recipient Identity Verification Migration
-- File: database/migrations/006_functional_safety_system.sql
-- Status: Prepared for Human DBA Review (DO NOT EXECUTE AUTOMATICALLY)
--
-- Scope & Invariants:
--   - Incremental, non-destructive migration built on top of:
--       schema.sql + security_policies.sql + Migrations 001, 003, 004, 005
--   - Preserves all 15 existing relational tables, all 180 existing attributes,
--     all historical Demo Mode SOS rows (is_demo_mode = true), and Migration 004/005
--     direct-write restrictions.
--   - Extends schema carefully:
--       * public.sos_events: +2 attributes (safety_mode, consent_granted)
--         allowing dual-mode operation ('demo' vs 'personal_safety') while
--         keeping Demo Mode invariants strictly enforced for is_demo_mode = true.
--       * public.sos_notifications: +5 attributes (provider_name,
--         provider_message_id, attempt_count, error_code, confirmed_at)
--         aligning statuses strictly to:
--         ('simulated', 'pending', 'provider_accepted', 'delivered', 'failed', 'skipped').
--       * public.emergency_contacts: +3 attributes (recipient_consent_granted,
--         recipient_verified_at, verified_channel) so only consenting, channel-
--         verified emergency contacts receive real external notifications or
--         live location shares (email verification never authorizes SMS).
--       * Table 16: public.location_share_verifications (13 attributes)
--         enforcing single-use keyed HMAC OTP verification bound to the share
--         token & contact channel hash, rate-limited attempts (max 5), short TTL,
--         server-bound recipient_session_hash, and constraint-safe revocation that
--         always clears verified_at & recipient_session_hash when non-verified.
--       * Table 17: public.emergency_contact_invitations (15 attributes)
--         managing explicit, hashed, single-use recipient onboarding invitations
--         (accept with OTP + consent, decline, expire, supersede, cancel) and
--         recipient-controlled consent withdrawal tokens.
--   - Post-migration totals: 17 relational tables, 218 attributes.
--   - Closes Migration 005 OTP/demo bypasses and preserves P0001 SQLSTATE in
--     fn_prevent_immutable_fields() for Day 7 integrity test compatibility.
--   - Zero automatic deletion scheduling (retention cleanup remains manual/RPC).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Extend public.sos_events for Dual-Mode Safety (Demo + Personal Safety)
--    Existing Demo Mode rows default cleanly to safety_mode='demo', consent_granted=false.
-- -----------------------------------------------------------------------------
ALTER TABLE public.sos_events
  ADD COLUMN IF NOT EXISTS safety_mode VARCHAR(30) NOT NULL DEFAULT 'demo',
  ADD COLUMN IF NOT EXISTS consent_granted BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.sos_events
  DROP CONSTRAINT IF EXISTS chk_sos_events_demo_lock,
  DROP CONSTRAINT IF EXISTS chk_sos_events_mode_integrity,
  DROP CONSTRAINT IF EXISTS chk_sos_events_coarse_area,
  DROP CONSTRAINT IF EXISTS chk_sos_events_safety_mode;

ALTER TABLE public.sos_events
  ADD CONSTRAINT chk_sos_events_safety_mode
    CHECK (safety_mode IN ('demo', 'personal_safety')),
  ADD CONSTRAINT chk_sos_events_mode_integrity
    CHECK (
      (is_demo_mode = true AND safety_mode = 'demo')
      OR
      (is_demo_mode = false AND safety_mode = 'personal_safety' AND consent_granted = true)
    ),
  ADD CONSTRAINT chk_sos_events_coarse_area
    CHECK (
      (
        is_demo_mode = true
        AND coarse_area_label IN (
          'Demo Mode - Omitted',
          'Demo Mode - Campus Sample Zone',
          'Demo Mode - Residential Sample Zone',
          'Demo Mode - Transit Sample Zone'
        )
      )
      OR
      (
        is_demo_mode = false
        AND coarse_area_label IN (
          'Personal Safety - Live Tracking Authorized',
          'Personal Safety - Location Unavailable'
        )
      )
    );

-- Protect immutable identity, mode, and consent fields while preserving
-- SQLSTATE 'P0001' expected by Day 7 integrity tests (DB-T06-02).
CREATE OR REPLACE FUNCTION public.fn_prevent_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_TABLE_NAME IN ('emergency_contacts', 'sos_events', 'sos_notifications', 'pcos_logs') THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Ownership attribute user_id is immutable on table %', TG_TABLE_NAME;
    END IF;
  END IF;

  IF TG_TABLE_NAME IN ('sos_events', 'sos_notifications') THEN
    IF NEW.is_demo_mode IS DISTINCT FROM OLD.is_demo_mode THEN
      RAISE EXCEPTION 'Demonstration flag is_demo_mode is immutable on table %', TG_TABLE_NAME;
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'sos_events' THEN
    IF NEW.safety_mode IS DISTINCT FROM OLD.safety_mode THEN
      RAISE EXCEPTION 'safety_mode is immutable on table sos_events';
    END IF;
    IF NEW.consent_granted IS DISTINCT FROM OLD.consent_granted THEN
      RAISE EXCEPTION 'consent_granted is immutable on table sos_events';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Extend public.sos_notifications for Auditable Transactional Delivery
--    Alphabetical constraint ordering keeps chk_sos_notifications_demo_enforcement
--    evaluated prior to chk_sos_notifications_status for Day 7 compatibility.
-- -----------------------------------------------------------------------------
ALTER TABLE public.sos_notifications
  ADD COLUMN IF NOT EXISTS provider_name       VARCHAR(40)  NULL     DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS provider_message_id VARCHAR(120) NULL     DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS attempt_count       INTEGER      NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS error_code          VARCHAR(80)  NULL     DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS confirmed_at        TIMESTAMPTZ  NULL     DEFAULT NULL;

ALTER TABLE public.sos_notifications
  DROP CONSTRAINT IF EXISTS chk_sos_notifications_status,
  DROP CONSTRAINT IF EXISTS chk_sos_notifications_demo_enforcement,
  DROP CONSTRAINT IF EXISTS chk_sos_notifications_attempt_count;

ALTER TABLE public.sos_notifications
  ADD CONSTRAINT chk_sos_notifications_attempt_count
    CHECK (attempt_count >= 0 AND attempt_count <= 5),
  ADD CONSTRAINT chk_sos_notifications_demo_enforcement
    CHECK (
      (
        is_demo_mode = true
        AND channel = 'demo_preview'
        AND delivery_status = 'simulated'
        AND provider_name IS NULL
        AND provider_message_id IS NULL
        AND confirmed_at IS NULL
      )
      OR
      (
        is_demo_mode = false
        AND channel IN ('sms', 'email')
        AND (delivery_status <> 'delivered' OR confirmed_at IS NOT NULL)
        AND (delivery_status = 'delivered' OR confirmed_at IS NULL)
      )
    ),
  ADD CONSTRAINT chk_sos_notifications_status
    CHECK (delivery_status IN ('simulated', 'pending', 'provider_accepted', 'delivered', 'failed', 'skipped'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_sos_notifications_provider_msg
  ON public.sos_notifications (provider_name, provider_message_id)
  WHERE provider_name IS NOT NULL AND provider_message_id IS NOT NULL;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.sos_events FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.sos_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.sos_events TO authenticated;
GRANT SELECT ON TABLE public.sos_notifications TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Extend public.emergency_contacts (+3 attributes) for Contact Consent & Verification
--    Real external notifications and live sharing require BOTH is_active = true
--    AND recipient_consent_granted = true AND recipient_verified_at IS NOT NULL
--    AND verified_channel matching the notification/sharing channel.
-- -----------------------------------------------------------------------------
ALTER TABLE public.emergency_contacts
  ADD COLUMN IF NOT EXISTS recipient_consent_granted BOOLEAN     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS recipient_verified_at     TIMESTAMPTZ NULL     DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS verified_channel          VARCHAR(20) NULL     DEFAULT NULL;

ALTER TABLE public.emergency_contacts
  DROP CONSTRAINT IF EXISTS chk_emergency_contacts_verified_consent,
  DROP CONSTRAINT IF EXISTS chk_emergency_contacts_verified_channel;

ALTER TABLE public.emergency_contacts
  ADD CONSTRAINT chk_emergency_contacts_verified_channel
    CHECK (verified_channel IS NULL OR verified_channel IN ('email', 'sms')),
  ADD CONSTRAINT chk_emergency_contacts_verified_consent
    CHECK (
      (
        recipient_consent_granted = true
        AND recipient_verified_at IS NOT NULL
        AND verified_channel IS NOT NULL
        AND (
          verified_channel <> 'email'
          OR (email IS NOT NULL AND pg_catalog.btrim(email) <> '')
        )
      )
      OR
      (
        recipient_consent_granted = false
        AND recipient_verified_at IS NULL
        AND verified_channel IS NULL
      )
    );

-- Protect recipient_consent_granted, recipient_verified_at, and verified_channel
-- from direct authenticated client writes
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

CREATE OR REPLACE FUNCTION public.fn_reset_contact_consent_on_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF (OLD.email IS DISTINCT FROM NEW.email)
     OR (OLD.phone_number IS DISTINCT FROM NEW.phone_number)
     OR (OLD.is_active = true AND NEW.is_active = false)
  THEN
    NEW.recipient_consent_granted := false;
    NEW.recipient_verified_at := NULL;
    NEW.verified_channel := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_emergency_contacts_reset_consent ON public.emergency_contacts;
CREATE TRIGGER trg_emergency_contacts_reset_consent
  BEFORE UPDATE ON public.emergency_contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_reset_contact_consent_on_change();

-- -----------------------------------------------------------------------------
-- 4. Composite key on location_sharing_tokens for verified recipient binding
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conname = 'uq_lst_id_user'
      AND conrelid = 'public.location_sharing_tokens'::regclass
  ) THEN
    ALTER TABLE public.location_sharing_tokens
      ADD CONSTRAINT uq_lst_id_user UNIQUE (id, user_id);
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 5. TABLE 16: public.location_share_verifications (13 attributes)
--    Single-use keyed HMAC-SHA256 OTP verification bound to share token & contact
--    channel hash, with server-bound recipient_session_hash cookie digest.
--    Plaintext OTP codes, session secrets, and channel values are NEVER stored.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.location_share_verifications (
  id                     UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sharing_token_id       UUID        NOT NULL,
  user_id                UUID        NOT NULL,
  emergency_contact_id   UUID        NOT NULL,
  verification_channel   VARCHAR(20) NOT NULL DEFAULT 'email',
  contact_channel_hash   CHAR(64)    NOT NULL,
  otp_hash               CHAR(64)    NOT NULL,
  attempt_count          SMALLINT    NOT NULL DEFAULT 0,
  status                 VARCHAR(20) NOT NULL DEFAULT 'pending',
  verified_at            TIMESTAMPTZ NULL     DEFAULT NULL,
  recipient_session_hash CHAR(64)    NULL     DEFAULT NULL,
  expires_at             TIMESTAMPTZ NOT NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT fk_lsv_sharing_token_owner
    FOREIGN KEY (sharing_token_id, user_id)
    REFERENCES public.location_sharing_tokens (id, user_id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT fk_lsv_contact_owner
    FOREIGN KEY (emergency_contact_id, user_id)
    REFERENCES public.emergency_contacts (id, user_id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT chk_lsv_channel
    CHECK (verification_channel IN ('email', 'sms')),

  CONSTRAINT chk_lsv_channel_hash_sha256
    CHECK (contact_channel_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT chk_lsv_otp_hash_sha256
    CHECK (otp_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT chk_lsv_recipient_session_sha256
    CHECK (recipient_session_hash IS NULL OR recipient_session_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT chk_lsv_attempts
    CHECK (attempt_count >= 0 AND attempt_count <= 5),

  CONSTRAINT chk_lsv_status
    CHECK (status IN ('pending', 'verified', 'locked', 'revoked', 'expired')),

  CONSTRAINT chk_lsv_expiration
    CHECK (
      expires_at > created_at
      AND expires_at <= created_at + interval '2 hours'
    ),

  CONSTRAINT chk_lsv_verified_state
    CHECK (
      (
        status = 'verified'
        AND verified_at IS NOT NULL
        AND verified_at >= created_at
        AND recipient_session_hash IS NOT NULL
      )
      OR
      (
        status <> 'verified'
        AND verified_at IS NULL
        AND recipient_session_hash IS NULL
      )
    )
);

-- Ensure pre-existing pre-34A dev definitions receive recipient_session_hash & updated checks
ALTER TABLE public.location_share_verifications
  ADD COLUMN IF NOT EXISTS recipient_session_hash CHAR(64) NULL DEFAULT NULL;

ALTER TABLE public.location_share_verifications
  DROP CONSTRAINT IF EXISTS chk_lsv_recipient_session_sha256,
  DROP CONSTRAINT IF EXISTS chk_lsv_verified_state;

ALTER TABLE public.location_share_verifications
  ADD CONSTRAINT chk_lsv_recipient_session_sha256
    CHECK (recipient_session_hash IS NULL OR recipient_session_hash ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT chk_lsv_verified_state
    CHECK (
      (
        status = 'verified'
        AND verified_at IS NOT NULL
        AND verified_at >= created_at
        AND recipient_session_hash IS NOT NULL
      )
      OR
      (
        status <> 'verified'
        AND verified_at IS NULL
        AND recipient_session_hash IS NULL
      )
    );

CREATE UNIQUE INDEX IF NOT EXISTS uq_lsv_one_open_per_token
  ON public.location_share_verifications (sharing_token_id)
  WHERE status IN ('pending', 'verified');

CREATE INDEX IF NOT EXISTS idx_lsv_user_token
  ON public.location_share_verifications (user_id, sharing_token_id, status);

CREATE INDEX IF NOT EXISTS idx_lsv_contact_status
  ON public.location_share_verifications (emergency_contact_id, status);

-- RLS on location_share_verifications (owner SELECT excluding hashes; zero direct writes)
ALTER TABLE public.location_share_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pol_lsv_select_own         ON public.location_share_verifications;
DROP POLICY IF EXISTS pol_lsv_deny_direct_insert ON public.location_share_verifications;
DROP POLICY IF EXISTS pol_lsv_deny_direct_update ON public.location_share_verifications;
DROP POLICY IF EXISTS pol_lsv_deny_direct_delete ON public.location_share_verifications;

CREATE POLICY pol_lsv_select_own
  ON public.location_share_verifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_lsv_deny_direct_insert
  ON public.location_share_verifications
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

CREATE POLICY pol_lsv_deny_direct_update
  ON public.location_share_verifications
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_lsv_deny_direct_delete
  ON public.location_share_verifications
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

-- -----------------------------------------------------------------------------
-- 6. Automatic Invalidation Triggers (Constraint-Safe Transitions)
--    6A. Revoke tokens & verifications (clearing verified_at & session hash) when
--        contact email/phone changes, contact deactivates, or consent is revoked.
--    6B. Revoke/expire verifications (clearing verified_at & session hash) when
--        parent sharing token terminates.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_invalidate_shares_on_contact_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
BEGIN
  IF (OLD.email IS DISTINCT FROM NEW.email)
     OR (OLD.phone_number IS DISTINCT FROM NEW.phone_number)
     OR (OLD.is_active = true AND NEW.is_active = false)
     OR (OLD.recipient_consent_granted = true AND NEW.recipient_consent_granted = false)
     OR (OLD.recipient_verified_at IS NOT NULL AND NEW.recipient_verified_at IS NULL)
     OR (OLD.verified_channel IS NOT NULL AND NEW.verified_channel IS NULL)
  THEN
    UPDATE public.location_sharing_tokens AS lst
    SET
      status = 'revoked',
      revoked_at = GREATEST(COALESCE(lst.revoked_at, v_now), lst.created_at)
    WHERE lst.emergency_contact_id = NEW.id
      AND lst.user_id = NEW.user_id
      AND lst.status IN ('pending', 'active');

    UPDATE public.location_share_verifications AS lsv
    SET
      status = 'revoked',
      verified_at = NULL,
      recipient_session_hash = NULL
    WHERE lsv.emergency_contact_id = NEW.id
      AND lsv.user_id = NEW.user_id
      AND lsv.status IN ('pending', 'verified');
  END IF;

  IF (OLD.email IS DISTINCT FROM NEW.email)
     OR (OLD.phone_number IS DISTINCT FROM NEW.phone_number)
     OR (OLD.is_active = true AND NEW.is_active = false)
  THEN
    UPDATE public.emergency_contact_invitations AS eci
    SET status = CASE WHEN NEW.is_active = false THEN 'cancelled' ELSE 'superseded' END
    WHERE eci.emergency_contact_id = NEW.id
      AND eci.user_id = NEW.user_id
      AND eci.status = 'pending';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_emergency_contacts_invalidate_shares ON public.emergency_contacts;
CREATE TRIGGER trg_emergency_contacts_invalidate_shares
  AFTER UPDATE ON public.emergency_contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_invalidate_shares_on_contact_change();

CREATE OR REPLACE FUNCTION public.fn_cascade_verifications_on_token_end()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF OLD.status IN ('pending', 'active') AND NEW.status IN ('revoked', 'expired') THEN
    UPDATE public.location_share_verifications AS lsv
    SET
      status = NEW.status,
      verified_at = NULL,
      recipient_session_hash = NULL
    WHERE lsv.sharing_token_id = NEW.id
      AND lsv.user_id = NEW.user_id
      AND lsv.status IN ('pending', 'verified');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lst_cascade_verifications ON public.location_sharing_tokens;
CREATE TRIGGER trg_lst_cascade_verifications
  AFTER UPDATE ON public.location_sharing_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_cascade_verifications_on_token_end();

-- -----------------------------------------------------------------------------
-- 7. Close Migration 005 Bypasses & Enforce Demo Mode Isolation on Tracking/Sharing
-- -----------------------------------------------------------------------------

-- 7A. Prevent Demonstration Mode SOS events from initiating live tracking sessions
CREATE OR REPLACE FUNCTION public.fn_enforce_lts_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_sos_status      VARCHAR(20);
  v_sos_demo        BOOLEAN;
  v_sos_safety_mode VARCHAR(30);
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.sos_event_id IS NOT NULL THEN
      SELECT se.status, se.is_demo_mode, se.safety_mode
      INTO v_sos_status, v_sos_demo, v_sos_safety_mode
      FROM public.sos_events se
      WHERE se.id = NEW.sos_event_id
        AND se.user_id = NEW.user_id;

      IF FOUND THEN
        IF v_sos_demo = true OR v_sos_safety_mode <> 'personal_safety' THEN
          RAISE EXCEPTION 'DEMO_SOS_ISOLATION: Live location tracking cannot be linked to Demonstration Mode SOS events.'
            USING ERRCODE = '23514';
        END IF;

        IF NEW.status = 'active' AND v_sos_status IS DISTINCT FROM 'active' THEN
          RAISE EXCEPTION 'Cannot start active tracking session for inactive SOS event (%).', v_sos_status
            USING ERRCODE = '23514';
        END IF;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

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
  v_user_id         UUID := auth.uid();
  v_now             TIMESTAMPTZ := pg_catalog.now();
  v_expires_at      TIMESTAMPTZ;
  v_session_id      UUID;
  v_sos_status      VARCHAR(20);
  v_sos_demo        BOOLEAN;
  v_sos_safety_mode VARCHAR(30);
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

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_lts:' || v_user_id::text)
  );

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
    SELECT se.status, se.is_demo_mode, se.safety_mode
    INTO v_sos_status, v_sos_demo, v_sos_safety_mode
    FROM public.sos_events se
    WHERE se.id = p_sos_event_id
      AND se.user_id = v_user_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'SOS_EVENT_ACCESS_DENIED: Associated SOS event not found for authenticated user.'
        USING ERRCODE = '23503';
    END IF;

    IF v_sos_demo = true OR v_sos_safety_mode <> 'personal_safety' THEN
      RAISE EXCEPTION 'DEMO_SOS_ISOLATION: Live location tracking cannot be activated from a Demonstration Mode SOS event.'
        USING ERRCODE = '23514';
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

-- 7B. Upgrade location_sharing_tokens trigger to enforce OTP verification,
--     contact consent/verification, and Demo SOS isolation at the table level.
CREATE OR REPLACE FUNCTION public.fn_enforce_lst_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_session         public.location_tracking_sessions%ROWTYPE;
  v_contact         public.emergency_contacts%ROWTYPE;
  v_sos_status      VARCHAR(20);
  v_sos_demo        BOOLEAN;
  v_sos_safety_mode VARCHAR(30);
  v_now             TIMESTAMPTZ := pg_catalog.now();
BEGIN
  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = NEW.tracking_session_id
    AND lts.user_id = NEW.user_id;

  IF NOT FOUND THEN
    IF TG_OP = 'INSERT' THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Tracking session (%) does not belong to user (%)', NEW.tracking_session_id, NEW.user_id
      USING ERRCODE = '23503';
  END IF;

  IF NEW.expires_at > v_session.expires_at THEN
    RAISE EXCEPTION 'Sharing token expiration (%) cannot exceed parent tracking session expiration (%)', NEW.expires_at, v_session.expires_at
      USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'active' THEN
      RAISE EXCEPTION 'OTP_VERIFICATION_REQUIRED: Location sharing tokens must start pending until OTP verification completes.'
        USING ERRCODE = '23514';
    END IF;

    SELECT ec.*
    INTO v_contact
    FROM public.emergency_contacts ec
    WHERE ec.id = NEW.emergency_contact_id
      AND ec.user_id = NEW.user_id;

    IF FOUND THEN
      IF v_contact.is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'INACTIVE_EMERGENCY_CONTACT: Sharing authorization requires an active emergency contact.'
          USING ERRCODE = '23514';
      END IF;
      IF v_contact.recipient_consent_granted IS DISTINCT FROM true
         OR v_contact.recipient_verified_at IS NULL
         OR v_contact.verified_channel IS NULL THEN
        RAISE EXCEPTION 'CONTACT_CONSENT_VERIFICATION_REQUIRED: Emergency contact must grant consent and complete channel verification before sharing.'
          USING ERRCODE = '23514';
      END IF;
    END IF;

    IF NEW.status = 'pending' THEN
      IF v_session.status <> 'active' OR v_now >= v_session.expires_at OR v_now >= NEW.expires_at THEN
        RAISE EXCEPTION 'Cannot issue open sharing token for inactive or expired tracking session'
          USING ERRCODE = '23514';
      END IF;

      IF v_session.sos_event_id IS NOT NULL THEN
        SELECT se.status, se.is_demo_mode, se.safety_mode
        INTO v_sos_status, v_sos_demo, v_sos_safety_mode
        FROM public.sos_events se
        WHERE se.id = v_session.sos_event_id
          AND se.user_id = v_session.user_id;

        IF v_sos_demo = true OR v_sos_safety_mode <> 'personal_safety' THEN
          RAISE EXCEPTION 'DEMO_SOS_ISOLATION: Location sharing cannot be issued for Demonstration Mode SOS events.'
            USING ERRCODE = '23514';
        END IF;

        IF v_sos_status IS DISTINCT FROM 'active' THEN
          RAISE EXCEPTION 'Cannot issue sharing token for non-active SOS event (%).', COALESCE(v_sos_status, 'missing')
            USING ERRCODE = '23514';
        END IF;
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  IF NEW.tracking_session_id IS DISTINCT FROM OLD.tracking_session_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.emergency_contact_id IS DISTINCT FROM OLD.emergency_contact_id
     OR NEW.token_hash IS DISTINCT FROM OLD.token_hash
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Immutable location_sharing_tokens identity/hash fields cannot be altered'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.status IN ('revoked', 'expired') THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Terminated sharing token status "%" cannot transition to "%"', OLD.status, NEW.status
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  -- Activating a pending share token requires a matching verified OTP verification row,
  -- active consented/verified contact, active tracking session, and active non-demo SOS.
  IF OLD.status = 'pending' AND NEW.status = 'active' THEN
    IF v_session.status <> 'active' OR v_now >= v_session.expires_at OR v_now >= NEW.expires_at THEN
      RAISE EXCEPTION 'Cannot accept sharing token after session termination or expiration'
        USING ERRCODE = '23514';
    END IF;

    IF v_session.sos_event_id IS NOT NULL THEN
      SELECT se.status, se.is_demo_mode, se.safety_mode
      INTO v_sos_status, v_sos_demo, v_sos_safety_mode
      FROM public.sos_events se
      WHERE se.id = v_session.sos_event_id
        AND se.user_id = v_session.user_id;

      IF v_sos_demo = true OR v_sos_safety_mode <> 'personal_safety' THEN
        RAISE EXCEPTION 'DEMO_SOS_ISOLATION: Demonstration Mode SOS events cannot activate sharing.'
          USING ERRCODE = '23514';
      END IF;

      IF v_sos_status IS DISTINCT FROM 'active' THEN
        RAISE EXCEPTION 'Cannot accept sharing token for non-active SOS event (%).', COALESCE(v_sos_status, 'missing')
          USING ERRCODE = '23514';
      END IF;
    END IF;

    SELECT ec.*
    INTO v_contact
    FROM public.emergency_contacts ec
    WHERE ec.id = NEW.emergency_contact_id
      AND ec.user_id = NEW.user_id;

    IF NOT FOUND OR v_contact.is_active IS DISTINCT FROM true
       OR v_contact.recipient_consent_granted IS DISTINCT FROM true
       OR v_contact.recipient_verified_at IS NULL
       OR v_contact.verified_channel IS NULL THEN
      RAISE EXCEPTION 'CONTACT_CONSENT_VERIFICATION_REQUIRED: Contact must be active, consented, and verified.'
        USING ERRCODE = '23514';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.location_share_verifications lsv
      WHERE lsv.sharing_token_id = NEW.id
        AND lsv.user_id = NEW.user_id
        AND lsv.status = 'verified'
        AND lsv.verified_at IS NOT NULL
        AND lsv.recipient_session_hash IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'OTP_VERIFICATION_REQUIRED: Sharing token cannot become active without verified OTP and recipient session binding.'
        USING ERRCODE = '23514';
    END IF;

    NEW.accepted_at := GREATEST(COALESCE(NEW.accepted_at, v_now), NEW.created_at);
  END IF;

  IF NEW.status = 'revoked' AND NEW.revoked_at IS NULL THEN
    NEW.revoked_at := GREATEST(v_now, NEW.created_at);
  END IF;

  RETURN NEW;
END;
$$;

-- 7C. Decommission Migration 005 unverified token issuance/acceptance RPCs
CREATE OR REPLACE FUNCTION public.fn_issue_location_sharing_token(
  p_owner_user_id        UUID,
  p_tracking_session_id  UUID,
  p_emergency_contact_id UUID,
  p_token_hash           CHAR(64),
  p_expires_at           TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  token_id             UUID,
  tracking_session_id  UUID,
  emergency_contact_id UUID,
  status               VARCHAR(20),
  expires_at           TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'OTP_VERIFICATION_REQUIRED: fn_issue_location_sharing_token is disabled; use fn_issue_verified_location_share.'
    USING ERRCODE = '23514';
END;
$$;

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
BEGIN
  RAISE EXCEPTION 'OTP_VERIFICATION_REQUIRED: fn_accept_location_sharing_token is disabled; use fn_verify_location_share_otp.'
    USING ERRCODE = '23514';
END;
$$;

REVOKE ALL ON FUNCTION public.fn_issue_location_sharing_token(UUID, UUID, UUID, CHAR, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_accept_location_sharing_token(CHAR) FROM PUBLIC, anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 8. Hardened Transaction Functions (Prompt 34 & 34A)
-- -----------------------------------------------------------------------------

-- 8A. Trigger consent-driven Personal Safety SOS event (authenticated owner)
CREATE OR REPLACE FUNCTION public.fn_trigger_personal_safety_sos(
  p_consent_granted     BOOLEAN DEFAULT false,
  p_location_authorized BOOLEAN DEFAULT false
)
RETURNS TABLE (
  sos_event_id      UUID,
  triggered_at      TIMESTAMPTZ,
  safety_mode       VARCHAR(30),
  coarse_area_label VARCHAR(100)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id      UUID := auth.uid();
  v_event_id     UUID;
  v_triggered_at TIMESTAMPTZ;
  v_area_label   VARCHAR(100);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to trigger Personal Safety SOS.'
      USING ERRCODE = '42501';
  END IF;

  IF p_consent_granted IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'CONSENT_REQUIRED: Explicit personal safety consent is required before activating SOS.'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.user_profiles up WHERE up.id = v_user_id) THEN
    RAISE EXCEPTION 'PROFILE_REQUIRED: User profile is not initialized.'
      USING ERRCODE = '23503';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_sos:' || v_user_id::text)
  );

  IF EXISTS (
    SELECT 1
    FROM public.sos_events se
    WHERE se.user_id = v_user_id
      AND se.status = 'active'
  ) THEN
    RAISE EXCEPTION 'ACTIVE_SOS_EXISTS: Resolve or cancel your active SOS event before triggering another.'
      USING ERRCODE = '23505';
  END IF;

  v_area_label := CASE
    WHEN p_location_authorized THEN 'Personal Safety - Live Tracking Authorized'
    ELSE 'Personal Safety - Location Unavailable'
  END;

  INSERT INTO public.sos_events AS se (
    user_id,
    is_demo_mode,
    safety_mode,
    consent_granted,
    coarse_area_label,
    status
  )
  VALUES (
    v_user_id,
    false,
    'personal_safety',
    true,
    v_area_label,
    'active'
  )
  RETURNING se.id, se.triggered_at
  INTO v_event_id, v_triggered_at;

  RETURN QUERY SELECT v_event_id, v_triggered_at, 'personal_safety'::VARCHAR(30), v_area_label;
END;
$$;

-- 8A-2. Transition any active SOS event owned by auth.uid() to resolved/cancelled
--       (cascades to active tracking sessions, sharing tokens, and verifications)
CREATE OR REPLACE FUNCTION public.fn_transition_sos_status(
  p_sos_event_id UUID,
  p_next_status  VARCHAR
)
RETURNS TABLE (
  id                UUID,
  user_id           UUID,
  is_demo_mode      BOOLEAN,
  safety_mode       VARCHAR(30),
  consent_granted   BOOLEAN,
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
    RAISE EXCEPTION 'Authentication required to update SOS status.'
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
    se.safety_mode,
    se.consent_granted,
    se.coarse_area_label,
    se.status,
    se.triggered_at,
    se.resolved_at,
    se.updated_at;
END;
$$;

-- 8B. Atomic DB attempt reservation BEFORE calling external notification provider (service_role ONLY)
CREATE OR REPLACE FUNCTION public.fn_reserve_personal_safety_notification_attempt(
  p_owner_user_id UUID,
  p_sos_event_id  UUID,
  p_contact_id    UUID,
  p_channel       VARCHAR(20),
  p_provider_name VARCHAR(40)
)
RETURNS TABLE (
  notification_id     UUID,
  delivery_status     VARCHAR(20),
  attempt_count       INTEGER,
  reserved            BOOLEAN,
  duplicate_prevented BOOLEAN,
  idempotency_key     TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now          TIMESTAMPTZ := pg_catalog.now();
  v_event        public.sos_events%ROWTYPE;
  v_contact      public.emergency_contacts%ROWTYPE;
  v_existing     public.sos_notifications%ROWTYPE;
  v_notif_id     UUID;
  v_new_attempts INTEGER;
BEGIN
  IF p_owner_user_id IS NULL OR p_sos_event_id IS NULL OR p_contact_id IS NULL THEN
    RAISE EXCEPTION 'Owner, SOS event, and emergency contact IDs are required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_channel IS NULL OR p_channel NOT IN ('email', 'sms') THEN
    RAISE EXCEPTION 'Personal safety notifications require channel email or sms.'
      USING ERRCODE = '23514';
  END IF;

  SELECT se.*
  INTO v_event
  FROM public.sos_events se
  WHERE se.id = p_sos_event_id
    AND se.user_id = p_owner_user_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SOS_EVENT_NOT_FOUND: SOS event does not exist for owner.'
      USING ERRCODE = '23503';
  END IF;

  IF v_event.is_demo_mode = true OR v_event.safety_mode <> 'personal_safety' THEN
    RAISE EXCEPTION 'DEMO_SOS_ISOLATION: Real notifications cannot be reserved for Demonstration Mode SOS events.'
      USING ERRCODE = '23514';
  END IF;

  IF v_event.status <> 'active' THEN
    RAISE EXCEPTION 'INACTIVE_SOS_EVENT: Cannot dispatch or retry notification after SOS event is %.', v_event.status
      USING ERRCODE = '23514';
  END IF;

  SELECT ec.*
  INTO v_contact
  FROM public.emergency_contacts ec
  WHERE ec.id = p_contact_id
    AND ec.user_id = p_owner_user_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EMERGENCY_CONTACT_NOT_FOUND: Contact does not exist for owner.'
      USING ERRCODE = '23503';
  END IF;

  IF v_contact.is_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'INACTIVE_EMERGENCY_CONTACT: Notification target emergency contact is inactive.'
      USING ERRCODE = '23514';
  END IF;

  IF v_contact.recipient_consent_granted IS DISTINCT FROM true
     OR v_contact.recipient_verified_at IS NULL
     OR v_contact.verified_channel IS DISTINCT FROM p_channel THEN
    RAISE EXCEPTION 'CONTACT_CONSENT_VERIFICATION_REQUIRED: Emergency contact must grant consent and verify the % channel before real notifications are sent.', p_channel
      USING ERRCODE = '23514';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_notif:' || p_sos_event_id::text || ':' || p_contact_id::text)
  );

  SELECT sn.*
  INTO v_existing
  FROM public.sos_notifications sn
  WHERE sn.sos_event_id = p_sos_event_id
    AND sn.contact_id = p_contact_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.delivery_status IN ('pending', 'provider_accepted', 'delivered', 'skipped') THEN
      RETURN QUERY SELECT
        v_existing.id,
        v_existing.delivery_status,
        v_existing.attempt_count,
        false,
        true,
        NULL::TEXT;
      RETURN;
    END IF;

    IF v_existing.attempt_count >= 5 THEN
      RAISE EXCEPTION 'MAX_NOTIFICATION_RETRIES: Maximum retry attempts reached for this SOS contact.'
        USING ERRCODE = '23514';
    END IF;

    v_new_attempts := v_existing.attempt_count + 1;

    UPDATE public.sos_notifications AS sn
    SET
      delivery_status = 'pending',
      provider_name = COALESCE(p_provider_name, sn.provider_name),
      error_code = NULL,
      attempt_count = v_new_attempts,
      sent_at = v_now
    WHERE sn.id = v_existing.id;

    RETURN QUERY SELECT
      v_existing.id,
      'pending'::VARCHAR(20),
      v_new_attempts,
      true,
      false,
      ('sos_' || p_sos_event_id::text || '_' || p_contact_id::text || '_attempt_' || v_new_attempts::text);
    RETURN;
  END IF;

  v_new_attempts := 1;

  INSERT INTO public.sos_notifications AS sn (
    user_id,
    sos_event_id,
    contact_id,
    is_demo_mode,
    channel,
    delivery_status,
    provider_name,
    provider_message_id,
    attempt_count,
    error_code,
    sent_at,
    confirmed_at
  )
  VALUES (
    p_owner_user_id,
    p_sos_event_id,
    p_contact_id,
    false,
    p_channel,
    'pending',
    p_provider_name,
    NULL,
    v_new_attempts,
    NULL,
    v_now,
    NULL
  )
  RETURNING sn.id INTO v_notif_id;

  RETURN QUERY SELECT
    v_notif_id,
    'pending'::VARCHAR(20),
    v_new_attempts,
    true,
    false,
    ('sos_' || p_sos_event_id::text || '_' || p_contact_id::text || '_attempt_' || v_new_attempts::text);
END;
$$;

-- 8B-2. Finalize or record non-delivery outcomes for Personal Safety notifications (service_role ONLY)
--       Rejects any new dispatch or retry after SOS termination and NEVER accepts 'delivered' or 'sent'.
CREATE OR REPLACE FUNCTION public.fn_record_personal_safety_notification(
  p_owner_user_id       UUID,
  p_sos_event_id        UUID,
  p_contact_id          UUID,
  p_channel             VARCHAR(20),
  p_delivery_status     VARCHAR(20),
  p_provider_name       VARCHAR(40)  DEFAULT NULL,
  p_provider_message_id VARCHAR(120) DEFAULT NULL,
  p_error_code          VARCHAR(80)  DEFAULT NULL
)
RETURNS TABLE (
  notification_id     UUID,
  delivery_status     VARCHAR(20),
  attempt_count       INTEGER,
  duplicate_prevented BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now          TIMESTAMPTZ := pg_catalog.now();
  v_event        public.sos_events%ROWTYPE;
  v_contact      public.emergency_contacts%ROWTYPE;
  v_existing     public.sos_notifications%ROWTYPE;
  v_notif_id     UUID;
  v_new_attempts INTEGER;
BEGIN
  IF p_owner_user_id IS NULL OR p_sos_event_id IS NULL OR p_contact_id IS NULL THEN
    RAISE EXCEPTION 'Owner, SOS event, and emergency contact IDs are required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_channel IS NULL OR p_channel NOT IN ('email', 'sms') THEN
    RAISE EXCEPTION 'Personal safety notifications require channel email or sms.'
      USING ERRCODE = '23514';
  END IF;

  IF p_delivery_status IS NULL OR p_delivery_status NOT IN ('pending', 'provider_accepted', 'failed', 'skipped') THEN
    RAISE EXCEPTION 'Invalid personal safety notification dispatch status "%". Use fn_confirm_personal_safety_notification_delivery for delivered state.', COALESCE(p_delivery_status, '<NULL>')
      USING ERRCODE = '23514';
  END IF;

  SELECT se.*
  INTO v_event
  FROM public.sos_events se
  WHERE se.id = p_sos_event_id
    AND se.user_id = p_owner_user_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SOS_EVENT_NOT_FOUND: SOS event does not exist for owner.'
      USING ERRCODE = '23503';
  END IF;

  IF v_event.is_demo_mode = true OR v_event.safety_mode <> 'personal_safety' THEN
    RAISE EXCEPTION 'DEMO_SOS_ISOLATION: Real notifications cannot be recorded for Demonstration Mode SOS events.'
      USING ERRCODE = '23514';
  END IF;

  -- Strictly disallow dispatching or retrying notifications after SOS termination
  IF v_event.status <> 'active' THEN
    RAISE EXCEPTION 'INACTIVE_SOS_EVENT: Cannot dispatch or retry notification for % SOS event.', v_event.status
      USING ERRCODE = '23514';
  END IF;

  SELECT ec.*
  INTO v_contact
  FROM public.emergency_contacts ec
  WHERE ec.id = p_contact_id
    AND ec.user_id = p_owner_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EMERGENCY_CONTACT_NOT_FOUND: Contact does not exist for owner.'
      USING ERRCODE = '23503';
  END IF;

  IF v_contact.is_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'INACTIVE_EMERGENCY_CONTACT: Notification target emergency contact is inactive.'
      USING ERRCODE = '23514';
  END IF;

  IF p_delivery_status IN ('pending', 'provider_accepted')
     AND (
       v_contact.recipient_consent_granted IS DISTINCT FROM true
       OR v_contact.recipient_verified_at IS NULL
       OR v_contact.verified_channel IS DISTINCT FROM p_channel
     )
  THEN
    RAISE EXCEPTION 'CONTACT_CONSENT_VERIFICATION_REQUIRED: Contact must grant consent and verify the % channel before real notifications can be accepted.', p_channel
      USING ERRCODE = '23514';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_notif:' || p_sos_event_id::text || ':' || p_contact_id::text)
  );

  SELECT sn.*
  INTO v_existing
  FROM public.sos_notifications sn
  WHERE sn.sos_event_id = p_sos_event_id
    AND sn.contact_id = p_contact_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.delivery_status IN ('provider_accepted', 'delivered', 'skipped') THEN
      RETURN QUERY SELECT v_existing.id, v_existing.delivery_status, v_existing.attempt_count, true;
      RETURN;
    END IF;

    -- Finalize an already-reserved pending attempt without double-incrementing attempt_count
    IF v_existing.delivery_status = 'pending' THEN
      IF p_delivery_status = 'pending' THEN
        RETURN QUERY SELECT v_existing.id, v_existing.delivery_status, v_existing.attempt_count, true;
        RETURN;
      END IF;

      v_new_attempts := GREATEST(v_existing.attempt_count, 1);

      UPDATE public.sos_notifications AS sn
      SET
        delivery_status = p_delivery_status,
        provider_name = COALESCE(p_provider_name, sn.provider_name),
        provider_message_id = COALESCE(p_provider_message_id, sn.provider_message_id),
        error_code = p_error_code,
        attempt_count = v_new_attempts,
        sent_at = v_now,
        confirmed_at = NULL
      WHERE sn.id = v_existing.id;

      RETURN QUERY SELECT v_existing.id, p_delivery_status, v_new_attempts, false;
      RETURN;
    END IF;

    -- Retrying a previously failed notification while SOS remains active
    IF v_existing.attempt_count >= 5 THEN
      RAISE EXCEPTION 'MAX_NOTIFICATION_RETRIES: Maximum retry attempts reached for this SOS contact.'
        USING ERRCODE = '23514';
    END IF;

    v_new_attempts := v_existing.attempt_count + 1;

    UPDATE public.sos_notifications AS sn
    SET
      delivery_status = p_delivery_status,
      provider_name = COALESCE(p_provider_name, sn.provider_name),
      provider_message_id = COALESCE(p_provider_message_id, sn.provider_message_id),
      error_code = p_error_code,
      attempt_count = v_new_attempts,
      sent_at = v_now,
      confirmed_at = NULL
    WHERE sn.id = v_existing.id;

    RETURN QUERY SELECT v_existing.id, p_delivery_status, v_new_attempts, false;
    RETURN;
  END IF;

  v_new_attempts := CASE
    WHEN p_delivery_status = 'skipped' THEN 0
    ELSE 1
  END;

  INSERT INTO public.sos_notifications AS sn (
    user_id,
    sos_event_id,
    contact_id,
    is_demo_mode,
    channel,
    delivery_status,
    provider_name,
    provider_message_id,
    attempt_count,
    error_code,
    sent_at,
    confirmed_at
  )
  VALUES (
    p_owner_user_id,
    p_sos_event_id,
    p_contact_id,
    false,
    p_channel,
    p_delivery_status,
    p_provider_name,
    p_provider_message_id,
    v_new_attempts,
    p_error_code,
    v_now,
    NULL
  )
  RETURNING sn.id INTO v_notif_id;

  RETURN QUERY SELECT v_notif_id, p_delivery_status, v_new_attempts, false;
END;
$$;

-- 8B-3. Independent verified delivery confirmation (service_role ONLY)
--       Allows an already 'provider_accepted' message to become 'delivered'
--       even after the associated SOS event has resolved or cancelled.
CREATE OR REPLACE FUNCTION public.fn_confirm_personal_safety_notification_delivery(
  p_provider_name       VARCHAR(40),
  p_provider_message_id VARCHAR(120),
  p_confirmed_at        TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  notification_id UUID,
  delivery_status VARCHAR(20),
  confirmed_at    TIMESTAMPTZ,
  updated         BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now      TIMESTAMPTZ := pg_catalog.now();
  v_existing public.sos_notifications%ROWTYPE;
  v_conf_at  TIMESTAMPTZ;
BEGIN
  IF p_provider_name IS NULL OR pg_catalog.btrim(p_provider_name) = ''
     OR p_provider_message_id IS NULL OR pg_catalog.btrim(p_provider_message_id) = ''
  THEN
    RAISE EXCEPTION 'Provider name and provider message ID are required for delivery confirmation.'
      USING ERRCODE = '23514';
  END IF;

  SELECT sn.*
  INTO v_existing
  FROM public.sos_notifications sn
  WHERE sn.is_demo_mode = false
    AND sn.provider_name = p_provider_name
    AND sn.provider_message_id = p_provider_message_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::UUID, NULL::VARCHAR(20), NULL::TIMESTAMPTZ, false;
    RETURN;
  END IF;

  IF v_existing.delivery_status = 'delivered' THEN
    RETURN QUERY SELECT v_existing.id, v_existing.delivery_status, v_existing.confirmed_at, false;
    RETURN;
  END IF;

  IF v_existing.delivery_status <> 'provider_accepted' THEN
    RAISE EXCEPTION 'INVALID_DELIVERY_CONFIRMATION: Cannot confirm delivery from status "%".', v_existing.delivery_status
      USING ERRCODE = '23514';
  END IF;

  v_conf_at := GREATEST(COALESCE(p_confirmed_at, v_now), v_existing.sent_at);

  UPDATE public.sos_notifications AS sn
  SET
    delivery_status = 'delivered',
    confirmed_at = v_conf_at,
    error_code = NULL
  WHERE sn.id = v_existing.id;

  RETURN QUERY SELECT v_existing.id, 'delivered'::VARCHAR(20), v_conf_at, true;
END;
$$;

-- 8C. Atomically issue hashed sharing token + single-use keyed HMAC OTP verification challenge
--     (service_role ONLY — plaintext token and plaintext OTP never stored in DB)
CREATE OR REPLACE FUNCTION public.fn_issue_verified_location_share(
  p_owner_user_id        UUID,
  p_tracking_session_id  UUID,
  p_emergency_contact_id UUID,
  p_token_hash           CHAR(64),
  p_verification_channel VARCHAR(20),
  p_contact_channel_hash CHAR(64),
  p_otp_hash             CHAR(64),
  p_share_expires_at     TIMESTAMPTZ DEFAULT NULL,
  p_otp_ttl_minutes      INTEGER     DEFAULT 15
)
RETURNS TABLE (
  token_id             UUID,
  verification_id      UUID,
  tracking_session_id  UUID,
  emergency_contact_id UUID,
  token_expires_at     TIMESTAMPTZ,
  otp_expires_at       TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now             TIMESTAMPTZ := pg_catalog.now();
  v_session         public.location_tracking_sessions%ROWTYPE;
  v_contact         public.emergency_contacts%ROWTYPE;
  v_sos_status      VARCHAR(20);
  v_sos_demo        BOOLEAN;
  v_sos_safety_mode VARCHAR(30);
  v_eff_share_exp   TIMESTAMPTZ;
  v_eff_otp_exp     TIMESTAMPTZ;
  v_token_id        UUID;
  v_verification_id UUID;
  v_existing_tok    UUID;
BEGIN
  IF p_owner_user_id IS NULL OR p_tracking_session_id IS NULL OR p_emergency_contact_id IS NULL THEN
    RAISE EXCEPTION 'Owner user, session, and emergency contact IDs are required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_TOKEN_HASH: Token hash must be 64-char hex.' USING ERRCODE = '23514';
  END IF;

  IF p_contact_channel_hash IS NULL OR p_contact_channel_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_CHANNEL_HASH: Contact channel hash must be 64-char hex.' USING ERRCODE = '23514';
  END IF;

  IF p_otp_hash IS NULL OR p_otp_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_OTP_HASH: OTP HMAC hash must be 64-char hex.' USING ERRCODE = '23514';
  END IF;

  IF p_verification_channel IS NULL OR p_verification_channel NOT IN ('email', 'sms') THEN
    RAISE EXCEPTION 'Verification channel must be email or sms.' USING ERRCODE = '23514';
  END IF;

  IF p_otp_ttl_minutes IS NULL OR p_otp_ttl_minutes < 1 OR p_otp_ttl_minutes > 30 THEN
    RAISE EXCEPTION 'OTP TTL must be between 1 and 30 minutes.' USING ERRCODE = '23514';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_share:' || p_tracking_session_id::text || ':' || p_emergency_contact_id::text)
  );

  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = p_tracking_session_id
    AND lts.user_id = p_owner_user_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TRACKING_SESSION_NOT_FOUND: Session does not exist for owner.' USING ERRCODE = '23503';
  END IF;

  IF v_session.status <> 'active' OR v_now >= v_session.expires_at THEN
    RAISE EXCEPTION 'INACTIVE_TRACKING_SESSION: Cannot share an inactive or expired tracking session.'
      USING ERRCODE = '23514';
  END IF;

  IF v_session.sos_event_id IS NOT NULL THEN
    SELECT se.status, se.is_demo_mode, se.safety_mode
    INTO v_sos_status, v_sos_demo, v_sos_safety_mode
    FROM public.sos_events se
    WHERE se.id = v_session.sos_event_id
      AND se.user_id = p_owner_user_id;

    IF v_sos_demo = true OR v_sos_safety_mode <> 'personal_safety' THEN
      RAISE EXCEPTION 'DEMO_SOS_ISOLATION: Real location sharing cannot be issued for Demonstration Mode SOS events.'
        USING ERRCODE = '23514';
    END IF;

    IF v_sos_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'INACTIVE_SOS_EVENT: Cannot share location for non-active SOS event.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  SELECT ec.*
  INTO v_contact
  FROM public.emergency_contacts ec
  WHERE ec.id = p_emergency_contact_id
    AND ec.user_id = p_owner_user_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EMERGENCY_CONTACT_NOT_FOUND: Contact does not exist for owner.' USING ERRCODE = '23503';
  END IF;

  IF v_contact.is_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'INACTIVE_EMERGENCY_CONTACT: Contact must be active.' USING ERRCODE = '23514';
  END IF;

  IF v_contact.recipient_consent_granted IS DISTINCT FROM true
     OR v_contact.recipient_verified_at IS NULL
     OR v_contact.verified_channel IS DISTINCT FROM p_verification_channel THEN
    RAISE EXCEPTION 'CONTACT_CONSENT_VERIFICATION_REQUIRED: Contact must grant consent and verify the % channel before sharing.', p_verification_channel
      USING ERRCODE = '23514';
  END IF;

  FOR v_existing_tok IN
    SELECT lst.id
    FROM public.location_sharing_tokens lst
    WHERE lst.tracking_session_id = p_tracking_session_id
      AND lst.emergency_contact_id = p_emergency_contact_id
      AND lst.status IN ('pending', 'active')
  LOOP
    UPDATE public.location_sharing_tokens
    SET status = 'revoked', revoked_at = v_now
    WHERE id = v_existing_tok;
  END LOOP;

  v_eff_share_exp := LEAST(COALESCE(p_share_expires_at, v_session.expires_at), v_session.expires_at);
  IF v_eff_share_exp <= v_now THEN
    RAISE EXCEPTION 'Sharing expiration must be in the future.' USING ERRCODE = '23514';
  END IF;

  v_eff_otp_exp := LEAST(v_now + pg_catalog.make_interval(mins => p_otp_ttl_minutes), v_eff_share_exp);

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
    v_eff_share_exp
  )
  RETURNING lst.id INTO v_token_id;

  INSERT INTO public.location_share_verifications AS lsv (
    sharing_token_id,
    user_id,
    emergency_contact_id,
    verification_channel,
    contact_channel_hash,
    otp_hash,
    attempt_count,
    status,
    verified_at,
    recipient_session_hash,
    expires_at,
    created_at
  )
  VALUES (
    v_token_id,
    p_owner_user_id,
    p_emergency_contact_id,
    p_verification_channel,
    p_contact_channel_hash,
    p_otp_hash,
    0,
    'pending',
    NULL,
    NULL,
    v_eff_otp_exp,
    v_now
  )
  RETURNING lsv.id INTO v_verification_id;

  RETURN QUERY
  SELECT
    v_token_id,
    v_verification_id,
    p_tracking_session_id,
    p_emergency_contact_id,
    v_eff_share_exp,
    v_eff_otp_exp;
END;
$$;

-- 8D. Verify single-use keyed HMAC OTP & bind separate recipient session hash (service_role ONLY)
DROP FUNCTION IF EXISTS public.fn_verify_location_share_otp(CHAR, CHAR, CHAR);
DROP FUNCTION IF EXISTS public.fn_verify_location_share_otp(CHAR, CHAR, CHAR, CHAR);

CREATE OR REPLACE FUNCTION public.fn_verify_location_share_otp(
  p_token_hash             CHAR(64),
  p_otp_hash               CHAR(64),
  p_current_channel_hash   CHAR(64),
  p_recipient_session_hash CHAR(64)
)
RETURNS TABLE (
  verified            BOOLEAN,
  reason_code         VARCHAR(40),
  tracking_session_id UUID,
  token_expires_at    TIMESTAMPTZ,
  attempts_remaining  INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now             TIMESTAMPTZ := pg_catalog.now();
  v_token           public.location_sharing_tokens%ROWTYPE;
  v_session         public.location_tracking_sessions%ROWTYPE;
  v_contact         public.emergency_contacts%ROWTYPE;
  v_verif           public.location_share_verifications%ROWTYPE;
  v_sos_status      VARCHAR(20);
  v_sos_demo        BOOLEAN := false;
  v_sos_safety_mode VARCHAR(30) := 'personal_safety';
  v_next_attempt    SMALLINT;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$'
     OR p_otp_hash IS NULL OR p_otp_hash !~ '^[0-9a-f]{64}$'
     OR p_current_channel_hash IS NULL OR p_current_channel_hash !~ '^[0-9a-f]{64}$'
     OR p_recipient_session_hash IS NULL OR p_recipient_session_hash !~ '^[0-9a-f]{64}$'
  THEN
    RETURN QUERY SELECT false, 'INVALID_FORMAT'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  SELECT lst.*
  INTO v_token
  FROM public.location_sharing_tokens lst
  WHERE lst.token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'TOKEN_NOT_FOUND'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  SELECT lts.*
  INTO v_session
  FROM public.location_tracking_sessions lts
  WHERE lts.id = v_token.tracking_session_id
    AND lts.user_id = v_token.user_id;

  SELECT ec.*
  INTO v_contact
  FROM public.emergency_contacts ec
  WHERE ec.id = v_token.emergency_contact_id
    AND ec.user_id = v_token.user_id;

  IF v_session.sos_event_id IS NOT NULL THEN
    SELECT se.status, se.is_demo_mode, se.safety_mode
    INTO v_sos_status, v_sos_demo, v_sos_safety_mode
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
     OR v_sos_demo = true
     OR v_sos_safety_mode <> 'personal_safety'
     OR v_sos_status IS DISTINCT FROM 'active'
     OR v_contact.is_active IS DISTINCT FROM true
     OR v_contact.recipient_consent_granted IS DISTINCT FROM true
     OR v_contact.recipient_verified_at IS NULL
     OR v_contact.verified_channel IS NULL
  THEN
    RETURN QUERY SELECT false, 'SHARE_INACTIVE_OR_EXPIRED'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  SELECT lsv.*
  INTO v_verif
  FROM public.location_share_verifications lsv
  WHERE lsv.sharing_token_id = v_token.id
    AND lsv.user_id = v_token.user_id
  ORDER BY lsv.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'VERIFICATION_NOT_FOUND'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  IF v_contact.verified_channel IS DISTINCT FROM v_verif.verification_channel THEN
    RETURN QUERY SELECT false, 'CONTACT_CONSENT_VERIFICATION_REQUIRED'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  IF v_verif.status = 'verified' THEN
    RETURN QUERY SELECT false, 'OTP_ALREADY_CONSUMED'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  IF v_verif.status = 'locked' OR v_verif.attempt_count >= 5 THEN
    RETURN QUERY SELECT false, 'VERIFICATION_LOCKED'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  IF v_verif.status <> 'pending' OR v_now >= v_verif.expires_at THEN
    IF v_verif.status = 'pending' AND v_now >= v_verif.expires_at THEN
      UPDATE public.location_share_verifications
      SET status = 'expired', verified_at = NULL, recipient_session_hash = NULL
      WHERE id = v_verif.id;
    END IF;
    RETURN QUERY SELECT false, 'OTP_EXPIRED'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  IF v_verif.contact_channel_hash <> p_current_channel_hash THEN
    UPDATE public.location_share_verifications
    SET status = 'revoked', verified_at = NULL, recipient_session_hash = NULL
    WHERE id = v_verif.id;
    UPDATE public.location_sharing_tokens
    SET status = 'revoked', revoked_at = v_now
    WHERE id = v_token.id AND status IN ('pending', 'active');
    RETURN QUERY SELECT false, 'CONTACT_CHANNEL_CHANGED'::VARCHAR(40), NULL::UUID, NULL::TIMESTAMPTZ, 0;
    RETURN;
  END IF;

  IF v_verif.otp_hash <> p_otp_hash THEN
    v_next_attempt := v_verif.attempt_count + 1;
    UPDATE public.location_share_verifications
    SET
      attempt_count = v_next_attempt,
      status = CASE WHEN v_next_attempt >= 5 THEN 'locked' ELSE 'pending' END,
      verified_at = NULL,
      recipient_session_hash = NULL
    WHERE id = v_verif.id;

    RETURN QUERY SELECT
      false,
      CASE WHEN v_next_attempt >= 5 THEN 'VERIFICATION_LOCKED'::VARCHAR(40) ELSE 'OTP_MISMATCH'::VARCHAR(40) END,
      NULL::UUID,
      NULL::TIMESTAMPTZ,
      GREATEST(0, 5 - v_next_attempt::INTEGER);
    RETURN;
  END IF;

  -- Valid single-use OTP: mark verified, bind recipient_session_hash, and activate sharing token atomically
  UPDATE public.location_share_verifications
  SET
    status = 'verified',
    verified_at = GREATEST(v_now, v_verif.created_at),
    recipient_session_hash = p_recipient_session_hash
  WHERE id = v_verif.id;

  IF v_token.status = 'pending' THEN
    UPDATE public.location_sharing_tokens
    SET
      status = 'active',
      accepted_at = GREATEST(v_now, v_token.created_at)
    WHERE id = v_token.id
      AND status = 'pending';
  END IF;

  RETURN QUERY SELECT true, 'VERIFIED'::VARCHAR(40), v_token.tracking_session_id, v_token.expires_at, 5;
END;
$$;

-- 8E. Upgrade fn_get_authorized_shared_location to require BOTH token_hash AND
--     recipient_session_hash bound to the HttpOnly cookie + verified consented contact
--     (service_role ONLY).
DROP FUNCTION IF EXISTS public.fn_get_authorized_shared_location(CHAR);
DROP FUNCTION IF EXISTS public.fn_get_authorized_shared_location(CHAR, CHAR);

CREATE OR REPLACE FUNCTION public.fn_get_authorized_shared_location(
  p_token_hash             CHAR(64),
  p_recipient_session_hash CHAR(64)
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
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$'
     OR p_recipient_session_hash IS NULL OR p_recipient_session_hash !~ '^[0-9a-f]{64}$'
  THEN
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
  INNER JOIN public.location_share_verifications lsv
    ON lsv.sharing_token_id = lst.id
   AND lsv.user_id = lst.user_id
   AND lsv.emergency_contact_id = lst.emergency_contact_id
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
    AND lsv.status = 'verified'
    AND lsv.verified_at IS NOT NULL
    AND lsv.recipient_session_hash = p_recipient_session_hash
    AND (
      (lsv.verification_channel = 'email' AND ec.email IS NOT NULL AND lsv.contact_channel_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.lower(pg_catalog.btrim(ec.email)), 'UTF8')), 'hex'))
      OR
      (lsv.verification_channel = 'sms' AND lsv.contact_channel_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.btrim(ec.phone_number), 'UTF8')), 'hex'))
    )
    AND lts.status = 'active'
    AND lts.consent_granted = true
    AND lts.ended_at IS NULL
    AND v_now < lts.expires_at
    AND (
      lts.sos_event_id IS NULL
      OR (se.status = 'active' AND se.is_demo_mode = false AND se.safety_mode = 'personal_safety')
    )
    AND ec.is_active = true
    AND ec.recipient_consent_granted = true
    AND ec.recipient_verified_at IS NOT NULL
    AND ec.verified_channel = lsv.verification_channel;
END;
$$;

-- -----------------------------------------------------------------------------
-- 8F. TABLE 17: public.emergency_contact_invitations (15 attributes)
--     Explicit, hashed, single-use recipient onboarding invitations and
--     recipient-controlled consent withdrawal tokens.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.emergency_contact_invitations (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID        NOT NULL,
  emergency_contact_id  UUID        NOT NULL,
  channel               VARCHAR(20) NOT NULL DEFAULT 'email',
  contact_channel_hash  CHAR(64)    NOT NULL,
  token_hash            CHAR(64)    NOT NULL,
  otp_hash              CHAR(64)    NOT NULL,
  withdrawal_token_hash CHAR(64)    NULL     DEFAULT NULL,
  attempt_count         SMALLINT    NOT NULL DEFAULT 0,
  status                VARCHAR(20) NOT NULL DEFAULT 'pending',
  accepted_at           TIMESTAMPTZ NULL     DEFAULT NULL,
  declined_at           TIMESTAMPTZ NULL     DEFAULT NULL,
  withdrawn_at          TIMESTAMPTZ NULL     DEFAULT NULL,
  expires_at            TIMESTAMPTZ NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT fk_eci_contact_owner
    FOREIGN KEY (emergency_contact_id, user_id)
    REFERENCES public.emergency_contacts (id, user_id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT uq_eci_token_hash
    UNIQUE (token_hash),

  CONSTRAINT chk_eci_channel
    CHECK (channel IN ('email', 'sms')),

  CONSTRAINT chk_eci_channel_hash_sha256
    CHECK (contact_channel_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT chk_eci_token_hash_sha256
    CHECK (token_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT chk_eci_otp_hash_sha256
    CHECK (otp_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT chk_eci_withdrawal_hash_sha256
    CHECK (withdrawal_token_hash IS NULL OR withdrawal_token_hash ~ '^[0-9a-f]{64}$'),

  CONSTRAINT chk_eci_attempts
    CHECK (attempt_count >= 0 AND attempt_count <= 5),

  CONSTRAINT chk_eci_status
    CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled', 'expired', 'superseded', 'withdrawn', 'locked')),

  CONSTRAINT chk_eci_expiration
    CHECK (
      expires_at > created_at
      AND expires_at <= created_at + interval '72 hours'
    ),

  CONSTRAINT chk_eci_state_consistency
    CHECK (
      (
        status = 'accepted'
        AND accepted_at IS NOT NULL
        AND accepted_at >= created_at
        AND declined_at IS NULL
        AND withdrawn_at IS NULL
        AND withdrawal_token_hash IS NOT NULL
      )
      OR
      (
        status = 'withdrawn'
        AND accepted_at IS NOT NULL
        AND withdrawn_at IS NOT NULL
        AND withdrawn_at >= accepted_at
        AND declined_at IS NULL
      )
      OR
      (
        status = 'declined'
        AND declined_at IS NOT NULL
        AND declined_at >= created_at
        AND accepted_at IS NULL
        AND withdrawn_at IS NULL
        AND withdrawal_token_hash IS NULL
      )
      OR
      (
        status IN ('pending', 'cancelled', 'expired', 'superseded', 'locked')
        AND accepted_at IS NULL
        AND declined_at IS NULL
        AND withdrawn_at IS NULL
        AND withdrawal_token_hash IS NULL
      )
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_eci_one_pending_per_contact
  ON public.emergency_contact_invitations (emergency_contact_id)
  WHERE status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS uq_eci_withdrawal_token_hash
  ON public.emergency_contact_invitations (withdrawal_token_hash)
  WHERE withdrawal_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_eci_user_contact_created
  ON public.emergency_contact_invitations (user_id, emergency_contact_id, created_at DESC);

ALTER TABLE public.emergency_contact_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pol_eci_select_own         ON public.emergency_contact_invitations;
DROP POLICY IF EXISTS pol_eci_deny_direct_insert ON public.emergency_contact_invitations;
DROP POLICY IF EXISTS pol_eci_deny_direct_update ON public.emergency_contact_invitations;
DROP POLICY IF EXISTS pol_eci_deny_direct_delete ON public.emergency_contact_invitations;

CREATE POLICY pol_eci_select_own
  ON public.emergency_contact_invitations
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_eci_deny_direct_insert
  ON public.emergency_contact_invitations
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

CREATE POLICY pol_eci_deny_direct_update
  ON public.emergency_contact_invitations
  AS RESTRICTIVE
  FOR UPDATE
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_eci_deny_direct_delete
  ON public.emergency_contact_invitations
  AS RESTRICTIVE
  FOR DELETE
  TO anon, authenticated
  USING (false);

-- 8F-1. Issue hashed single-use emergency contact verification invitation (service_role ONLY)
CREATE OR REPLACE FUNCTION public.fn_issue_emergency_contact_invitation(
  p_owner_user_id        UUID,
  p_emergency_contact_id UUID,
  p_channel              VARCHAR(20),
  p_contact_channel_hash CHAR(64),
  p_token_hash           CHAR(64),
  p_otp_hash             CHAR(64),
  p_ttl_hours            INTEGER DEFAULT 24
)
RETURNS TABLE (
  invitation_id        UUID,
  emergency_contact_id UUID,
  channel              VARCHAR(20),
  status               VARCHAR(20),
  expires_at           TIMESTAMPTZ,
  created_at           TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now           TIMESTAMPTZ := pg_catalog.now();
  v_contact       public.emergency_contacts%ROWTYPE;
  v_live_hash     CHAR(64);
  v_expires_at    TIMESTAMPTZ;
  v_invitation_id UUID;
BEGIN
  IF p_owner_user_id IS NULL OR p_emergency_contact_id IS NULL THEN
    RAISE EXCEPTION 'Owner user ID and emergency contact ID are required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_channel IS NULL OR p_channel NOT IN ('email', 'sms') THEN
    RAISE EXCEPTION 'Invitation channel must be email or sms.'
      USING ERRCODE = '23514';
  END IF;

  IF p_contact_channel_hash IS NULL OR p_contact_channel_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_CHANNEL_HASH: Contact channel hash must be 64-char hex.'
      USING ERRCODE = '23514';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_TOKEN_HASH: Invitation token hash must be 64-char hex.'
      USING ERRCODE = '23514';
  END IF;

  IF p_otp_hash IS NULL OR p_otp_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'INVALID_OTP_HASH: Invitation OTP HMAC hash must be 64-char hex.'
      USING ERRCODE = '23514';
  END IF;

  IF p_ttl_hours IS NULL OR p_ttl_hours < 1 OR p_ttl_hours > 72 THEN
    RAISE EXCEPTION 'Invitation expiration TTL must be between 1 and 72 hours.'
      USING ERRCODE = '23514';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_eci:' || p_emergency_contact_id::text)
  );

  SELECT ec.*
  INTO v_contact
  FROM public.emergency_contacts ec
  WHERE ec.id = p_emergency_contact_id
    AND ec.user_id = p_owner_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'EMERGENCY_CONTACT_NOT_FOUND: Emergency contact does not exist for owner.'
      USING ERRCODE = '23503';
  END IF;

  IF v_contact.is_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'INACTIVE_EMERGENCY_CONTACT: Activate the emergency contact before sending an invitation.'
      USING ERRCODE = '23514';
  END IF;

  IF p_channel = 'email' THEN
    IF v_contact.email IS NULL OR pg_catalog.btrim(v_contact.email) = '' THEN
      RAISE EXCEPTION 'CONTACT_EMAIL_REQUIRED: Contact must have an email address for email invitation.'
        USING ERRCODE = '23514';
    END IF;
    v_live_hash := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.lower(pg_catalog.btrim(v_contact.email)), 'UTF8')),
      'hex'
    )::CHAR(64);
  ELSE
    v_live_hash := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.btrim(v_contact.phone_number), 'UTF8')),
      'hex'
    )::CHAR(64);
  END IF;

  IF v_live_hash <> p_contact_channel_hash THEN
    RAISE EXCEPTION 'CONTACT_CHANNEL_MISMATCH: Contact channel hash does not match current contact record.'
      USING ERRCODE = '23514';
  END IF;

  IF v_contact.recipient_consent_granted = true AND v_contact.verified_channel = p_channel THEN
    RAISE EXCEPTION 'CONTACT_ALREADY_VERIFIED: Contact has already granted consent and verified this channel.'
      USING ERRCODE = '23514';
  END IF;

  -- Supersede any open pending invitation for this contact before creating a new one
  UPDATE public.emergency_contact_invitations AS eci
  SET status = 'superseded'
  WHERE eci.emergency_contact_id = p_emergency_contact_id
    AND eci.user_id = p_owner_user_id
    AND eci.status = 'pending';

  v_expires_at := v_now + pg_catalog.make_interval(hours => p_ttl_hours);

  INSERT INTO public.emergency_contact_invitations AS eci (
    user_id,
    emergency_contact_id,
    channel,
    contact_channel_hash,
    token_hash,
    otp_hash,
    withdrawal_token_hash,
    attempt_count,
    status,
    accepted_at,
    declined_at,
    withdrawn_at,
    expires_at,
    created_at
  )
  VALUES (
    p_owner_user_id,
    p_emergency_contact_id,
    p_channel,
    p_contact_channel_hash,
    p_token_hash,
    p_otp_hash,
    NULL,
    0,
    'pending',
    NULL,
    NULL,
    NULL,
    v_expires_at,
    v_now
  )
  RETURNING eci.id INTO v_invitation_id;

  RETURN QUERY
  SELECT
    v_invitation_id,
    p_emergency_contact_id,
    p_channel,
    'pending'::VARCHAR(20),
    v_expires_at,
    v_now;
END;
$$;

-- 8F-2. Cancel an open pending invitation (authenticated owner ONLY)
CREATE OR REPLACE FUNCTION public.fn_cancel_emergency_contact_invitation(
  p_invitation_id UUID
)
RETURNS TABLE (
  invitation_id        UUID,
  emergency_contact_id UUID,
  status               VARCHAR(20)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_invite  public.emergency_contact_invitations%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to cancel contact invitation.'
      USING ERRCODE = '42501';
  END IF;

  IF p_invitation_id IS NULL THEN
    RETURN;
  END IF;

  SELECT eci.*
  INTO v_invite
  FROM public.emergency_contact_invitations eci
  WHERE eci.id = p_invitation_id
    AND eci.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_invite.status = 'pending' THEN
    UPDATE public.emergency_contact_invitations AS eci
    SET status = 'cancelled'
    WHERE eci.id = v_invite.id
      AND eci.user_id = v_user_id;

    RETURN QUERY SELECT v_invite.id, v_invite.emergency_contact_id, 'cancelled'::VARCHAR(20);
    RETURN;
  END IF;

  RETURN QUERY SELECT v_invite.id, v_invite.emergency_contact_id, v_invite.status;
END;
$$;

-- 8F-3. Recipient explicit response: Accept (with email OTP & consent) or Decline (service_role ONLY)
CREATE OR REPLACE FUNCTION public.fn_respond_emergency_contact_invitation(
  p_token_hash            CHAR(64),
  p_decision              VARCHAR(20),
  p_otp_hash              CHAR(64),
  p_current_channel_hash  CHAR(64),
  p_withdrawal_token_hash CHAR(64)
)
RETURNS TABLE (
  succeeded            BOOLEAN,
  reason_code          VARCHAR(40),
  invitation_id        UUID,
  emergency_contact_id UUID,
  attempts_remaining   INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now          TIMESTAMPTZ := pg_catalog.now();
  v_invite       public.emergency_contact_invitations%ROWTYPE;
  v_contact      public.emergency_contacts%ROWTYPE;
  v_live_hash    CHAR(64);
  v_next_attempt SMALLINT;
  v_acc_at       TIMESTAMPTZ;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN QUERY SELECT false, 'INVALID_FORMAT'::VARCHAR(40), NULL::UUID, NULL::UUID, 0;
    RETURN;
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('accept', 'decline') THEN
    RETURN QUERY SELECT false, 'INVALID_DECISION'::VARCHAR(40), NULL::UUID, NULL::UUID, 0;
    RETURN;
  END IF;

  SELECT eci.*
  INTO v_invite
  FROM public.emergency_contact_invitations eci
  WHERE eci.token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'INVITATION_NOT_FOUND'::VARCHAR(40), NULL::UUID, NULL::UUID, 0;
    RETURN;
  END IF;

  SELECT ec.*
  INTO v_contact
  FROM public.emergency_contacts ec
  WHERE ec.id = v_invite.emergency_contact_id
    AND ec.user_id = v_invite.user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'INVITATION_NOT_FOUND'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_invite.status = 'accepted' THEN
    RETURN QUERY SELECT false, 'INVITATION_ALREADY_USED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_invite.status = 'declined' THEN
    RETURN QUERY SELECT false, 'INVITATION_ALREADY_DECLINED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_invite.status = 'withdrawn' THEN
    RETURN QUERY SELECT false, 'CONSENT_WITHDRAWN'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_invite.status = 'superseded' THEN
    RETURN QUERY SELECT false, 'INVITATION_SUPERSEDED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_invite.status = 'cancelled' THEN
    RETURN QUERY SELECT false, 'INVITATION_CANCELLED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_invite.status = 'locked' OR v_invite.attempt_count >= 5 THEN
    RETURN QUERY SELECT false, 'VERIFICATION_LOCKED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_invite.status = 'expired' OR v_now >= v_invite.expires_at THEN
    IF v_invite.status = 'pending' THEN
      UPDATE public.emergency_contact_invitations
      SET status = 'expired'
      WHERE id = v_invite.id;
    END IF;
    RETURN QUERY SELECT false, 'INVITATION_EXPIRED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_contact.is_active IS DISTINCT FROM true THEN
    UPDATE public.emergency_contact_invitations
    SET status = 'cancelled'
    WHERE id = v_invite.id;
    RETURN QUERY SELECT false, 'CONTACT_INACTIVE'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF v_invite.channel = 'email' THEN
    IF v_contact.email IS NULL OR pg_catalog.btrim(v_contact.email) = '' THEN
      UPDATE public.emergency_contact_invitations SET status = 'superseded' WHERE id = v_invite.id;
      RETURN QUERY SELECT false, 'CONTACT_CHANNEL_CHANGED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
      RETURN;
    END IF;
    v_live_hash := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.lower(pg_catalog.btrim(v_contact.email)), 'UTF8')),
      'hex'
    )::CHAR(64);
  ELSE
    v_live_hash := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.btrim(v_contact.phone_number), 'UTF8')),
      'hex'
    )::CHAR(64);
  END IF;

  IF v_invite.contact_channel_hash <> v_live_hash
     OR (p_current_channel_hash IS NOT NULL AND p_current_channel_hash <> v_live_hash)
  THEN
    UPDATE public.emergency_contact_invitations
    SET status = 'superseded'
    WHERE id = v_invite.id;
    RETURN QUERY SELECT false, 'CONTACT_CHANNEL_CHANGED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 0;
    RETURN;
  END IF;

  IF p_decision = 'decline' THEN
    UPDATE public.emergency_contact_invitations
    SET
      status = 'declined',
      declined_at = GREATEST(v_now, v_invite.created_at)
    WHERE id = v_invite.id;

    UPDATE public.emergency_contacts
    SET
      recipient_consent_granted = false,
      recipient_verified_at = NULL,
      verified_channel = NULL
    WHERE id = v_contact.id
      AND user_id = v_contact.user_id;

    RETURN QUERY SELECT true, 'DECLINED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, GREATEST(0, 5 - v_invite.attempt_count::INTEGER);
    RETURN;
  END IF;

  -- Explicit acceptance requires valid single-use OTP HMAC & withdrawal token hash
  IF p_otp_hash IS NULL OR p_otp_hash !~ '^[0-9a-f]{64}$'
     OR p_withdrawal_token_hash IS NULL OR p_withdrawal_token_hash !~ '^[0-9a-f]{64}$'
  THEN
    RETURN QUERY SELECT false, 'INVALID_FORMAT'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, GREATEST(0, 5 - v_invite.attempt_count::INTEGER);
    RETURN;
  END IF;

  IF v_invite.otp_hash <> p_otp_hash THEN
    v_next_attempt := v_invite.attempt_count + 1;
    UPDATE public.emergency_contact_invitations
    SET
      attempt_count = v_next_attempt,
      status = CASE WHEN v_next_attempt >= 5 THEN 'locked' ELSE 'pending' END
    WHERE id = v_invite.id;

    RETURN QUERY SELECT
      false,
      CASE WHEN v_next_attempt >= 5 THEN 'VERIFICATION_LOCKED'::VARCHAR(40) ELSE 'OTP_MISMATCH'::VARCHAR(40) END,
      v_invite.id,
      v_invite.emergency_contact_id,
      GREATEST(0, 5 - v_next_attempt::INTEGER);
    RETURN;
  END IF;

  v_acc_at := GREATEST(v_now, v_invite.created_at);

  UPDATE public.emergency_contact_invitations
  SET
    status = 'accepted',
    accepted_at = v_acc_at,
    withdrawal_token_hash = p_withdrawal_token_hash
  WHERE id = v_invite.id;

  UPDATE public.emergency_contacts
  SET
    recipient_consent_granted = true,
    recipient_verified_at = v_acc_at,
    verified_channel = v_invite.channel
  WHERE id = v_contact.id
    AND user_id = v_contact.user_id;

  RETURN QUERY SELECT true, 'ACCEPTED'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id, 5;
END;
$$;

-- 8F-4. Recipient-controlled consent withdrawal (service_role ONLY)
--       Immediately revokes contact consent, channel verification, and active shares.
CREATE OR REPLACE FUNCTION public.fn_withdraw_emergency_contact_consent(
  p_withdrawal_token_hash CHAR(64)
)
RETURNS TABLE (
  withdrawn            BOOLEAN,
  reason_code          VARCHAR(40),
  invitation_id        UUID,
  emergency_contact_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now    TIMESTAMPTZ := pg_catalog.now();
  v_invite public.emergency_contact_invitations%ROWTYPE;
BEGIN
  IF p_withdrawal_token_hash IS NULL OR p_withdrawal_token_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN QUERY SELECT false, 'INVALID_FORMAT'::VARCHAR(40), NULL::UUID, NULL::UUID;
    RETURN;
  END IF;

  SELECT eci.*
  INTO v_invite
  FROM public.emergency_contact_invitations eci
  WHERE eci.withdrawal_token_hash = p_withdrawal_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'WITHDRAWAL_TOKEN_NOT_FOUND'::VARCHAR(40), NULL::UUID, NULL::UUID;
    RETURN;
  END IF;

  IF v_invite.status = 'withdrawn' THEN
    RETURN QUERY SELECT false, 'CONSENT_ALREADY_WITHDRAWN'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id;
    RETURN;
  END IF;

  IF v_invite.status <> 'accepted' THEN
    RETURN QUERY SELECT false, 'WITHDRAWAL_UNAVAILABLE'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id;
    RETURN;
  END IF;

  UPDATE public.emergency_contact_invitations
  SET
    status = 'withdrawn',
    withdrawn_at = GREATEST(v_now, v_invite.accepted_at)
  WHERE id = v_invite.id;

  -- Clears verification state & triggers trg_emergency_contacts_invalidate_shares
  -- to immediately revoke any open location sharing tokens and verifications.
  UPDATE public.emergency_contacts
  SET
    recipient_consent_granted = false,
    recipient_verified_at = NULL,
    verified_channel = NULL
  WHERE id = v_invite.emergency_contact_id
    AND user_id = v_invite.user_id;

  RETURN QUERY SELECT true, 'CONSENT_WITHDRAWN'::VARCHAR(40), v_invite.id, v_invite.emergency_contact_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- 9. LEAST-PRIVILEGE GRANTS & REVOCATIONS
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.location_share_verifications   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.emergency_contact_invitations  FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.location_share_verifications    TO service_role;
GRANT ALL ON TABLE public.emergency_contact_invitations   TO service_role;

-- Authenticated owners may inspect non-secret verification status metadata only
-- (otp_hash, contact_channel_hash, and recipient_session_hash strictly excluded)
GRANT SELECT (
  id,
  sharing_token_id,
  user_id,
  emergency_contact_id,
  verification_channel,
  attempt_count,
  status,
  verified_at,
  expires_at,
  created_at
) ON public.location_share_verifications TO authenticated;

-- Authenticated owners may inspect non-secret invitation status metadata only
-- (token_hash, otp_hash, contact_channel_hash, withdrawal_token_hash excluded)
GRANT SELECT (
  id,
  user_id,
  emergency_contact_id,
  channel,
  attempt_count,
  status,
  accepted_at,
  declined_at,
  withdrawn_at,
  expires_at,
  created_at
) ON public.emergency_contact_invitations TO authenticated;

REVOKE ALL ON FUNCTION public.fn_reset_contact_consent_on_change()             FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_invalidate_shares_on_contact_change()         FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_cascade_verifications_on_token_end()          FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_trigger_personal_safety_sos(BOOLEAN, BOOLEAN) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_transition_sos_status(UUID, VARCHAR)          FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_reserve_personal_safety_notification_attempt(UUID, UUID, UUID, VARCHAR, VARCHAR) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_record_personal_safety_notification(UUID, UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_confirm_personal_safety_notification_delivery(VARCHAR, VARCHAR, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_issue_verified_location_share(UUID, UUID, UUID, CHAR, VARCHAR, CHAR, CHAR, TIMESTAMPTZ, INTEGER) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_verify_location_share_otp(CHAR, CHAR, CHAR, CHAR) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_get_authorized_shared_location(CHAR, CHAR)    FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_issue_emergency_contact_invitation(UUID, UUID, VARCHAR, CHAR, CHAR, CHAR, INTEGER) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_cancel_emergency_contact_invitation(UUID)     FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_respond_emergency_contact_invitation(CHAR, VARCHAR, CHAR, CHAR, CHAR) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_withdraw_emergency_contact_consent(CHAR)      FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.fn_trigger_personal_safety_sos(BOOLEAN, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_transition_sos_status(UUID, VARCHAR)          TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_cancel_emergency_contact_invitation(UUID)     TO authenticated;

GRANT EXECUTE ON FUNCTION public.fn_reserve_personal_safety_notification_attempt(UUID, UUID, UUID, VARCHAR, VARCHAR) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_record_personal_safety_notification(UUID, UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_confirm_personal_safety_notification_delivery(VARCHAR, VARCHAR, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_issue_verified_location_share(UUID, UUID, UUID, CHAR, VARCHAR, CHAR, CHAR, TIMESTAMPTZ, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_verify_location_share_otp(CHAR, CHAR, CHAR, CHAR) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_get_authorized_shared_location(CHAR, CHAR)    TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_issue_emergency_contact_invitation(UUID, UUID, VARCHAR, CHAR, CHAR, CHAR, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_respond_emergency_contact_invitation(CHAR, VARCHAR, CHAR, CHAR, CHAR) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_withdraw_emergency_contact_consent(CHAR)      TO service_role;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'safestride_ai_monitor_writer'
  ) THEN
    REVOKE ALL ON TABLE public.location_share_verifications   FROM safestride_ai_monitor_writer;
    REVOKE ALL ON TABLE public.emergency_contact_invitations  FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_reset_contact_consent_on_change()             FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_invalidate_shares_on_contact_change()         FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_cascade_verifications_on_token_end()          FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_trigger_personal_safety_sos(BOOLEAN, BOOLEAN) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_transition_sos_status(UUID, VARCHAR)          FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_reserve_personal_safety_notification_attempt(UUID, UUID, UUID, VARCHAR, VARCHAR) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_record_personal_safety_notification(UUID, UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_confirm_personal_safety_notification_delivery(VARCHAR, VARCHAR, TIMESTAMPTZ) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_issue_verified_location_share(UUID, UUID, UUID, CHAR, VARCHAR, CHAR, CHAR, TIMESTAMPTZ, INTEGER) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_verify_location_share_otp(CHAR, CHAR, CHAR, CHAR) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_get_authorized_shared_location(CHAR, CHAR)    FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_issue_emergency_contact_invitation(UUID, UUID, VARCHAR, CHAR, CHAR, CHAR, INTEGER) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_cancel_emergency_contact_invitation(UUID)     FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_respond_emergency_contact_invitation(CHAR, VARCHAR, CHAR, CHAR, CHAR) FROM safestride_ai_monitor_writer;
    REVOKE ALL ON FUNCTION public.fn_withdraw_emergency_contact_consent(CHAR)      FROM safestride_ai_monitor_writer;
  END IF;
END
$$;

COMMIT;
