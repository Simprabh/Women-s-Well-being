-- =============================================================================
-- SafeStride — Row-Level Security (RLS) & Least-Privilege Grants
-- Day 2: Security Policies Script (Not Executed Yet)
--
-- ARCHITECTURAL NOTES:
-- 1. Database Permissions (GRANT / REVOKE): Control WHICH roles (anon,
--    authenticated, service_role) can access a table or specific columns at all.
-- 2. Row-Level Security (RLS): Controls WHICH rows inside a permitted table
--    a role can SELECT, INSERT, UPDATE, or DELETE (using auth.uid()).
-- 3. service_role Access & Backend Responsibility: Supabase's service_role
--    bypasses RLS completely. NEVER expose SUPABASE_SERVICE_ROLE_KEY in
--    frontend React/Vite bundles, and ensure every Node.js/Express backend
--    route using service_role independently validates the caller's Supabase
--    JWT and enforces explicit user_id ownership filters in application queries.
-- 4. Account Deletion Boundary: Deleting public.user_profiles does NOT delete
--    the parent auth.users record or revoke active Supabase sessions. Full
--    account deletion must execute via Supabase Auth Admin API
--    (auth.admin.deleteUser()) on the backend, which cascades downward into
--    public.user_profiles and dependent user tables.
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. ENABLE ROW-LEVEL SECURITY ON ALL 12 APPLICATION TABLES
-- =============================================================================
ALTER TABLE public.user_profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_events          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_notifications   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pcos_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_sources    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gbv_indicators      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.etl_logs            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gbv_statistics      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_model_pricing    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_evaluations      ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 2. SECURITY DEFINER RLS HELPER FUNCTIONS (Fixed search_path)
-- Allows public RLS policies on gbv_indicators and gbv_statistics to verify
-- underlying synthetic flags and source verification status without granting
-- anon/authenticated SELECT privileges on internal metadata columns.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.fn_is_verified_public_source(p_source_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.verified_sources vs
    WHERE vs.id = p_source_id
      AND vs.is_synthetic_placeholder = false
      AND vs.verification_status = 'verified'
  );
$$;

CREATE OR REPLACE FUNCTION public.fn_is_public_gbv_indicator(p_indicator_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.gbv_statistics gs
    INNER JOIN public.verified_sources vs
      ON vs.id = gs.source_id
    WHERE gs.indicator_id = p_indicator_id
      AND gs.is_synthetic_data = false
      AND vs.is_synthetic_placeholder = false
      AND vs.verification_status = 'verified'
  );
$$;

-- =============================================================================
-- 3. SCOPED LEAST-PRIVILEGE GRANTS & REVOCATIONS (SafeStride Objects Only)
-- Scoped explicitly to the 12 SafeStride tables and SafeStride functions so
-- unrelated objects or extensions in schema public are not altered.
-- Note: All 12 tables use UUID primary keys (gen_random_uuid()), so no schema
-- sequences are created or require sequence grants.
-- =============================================================================

-- Revoke broad defaults on all 12 SafeStride tables
REVOKE ALL ON TABLE public.user_profiles      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.emergency_contacts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.sos_events         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.sos_notifications  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.pcos_logs          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.verified_sources   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.gbv_indicators     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.etl_logs           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.gbv_statistics     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ai_model_pricing   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ai_usage           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ai_evaluations     FROM PUBLIC, anon, authenticated;

-- Revoke broad EXECUTE on SafeStride trigger and helper functions
REVOKE ALL ON FUNCTION public.fn_set_updated_at()               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_prevent_immutable_fields()     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_validate_gbv_statistics()      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_protect_indicator_unit_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_sync_ai_usage_integrity()      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_protect_referenced_pricing()   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_is_verified_public_source(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_is_public_gbv_indicator(UUID)  FROM PUBLIC, anon, authenticated;

-- Grant backend service_role access only to the 12 SafeStride tables & functions
GRANT ALL ON TABLE public.user_profiles      TO service_role;
GRANT ALL ON TABLE public.emergency_contacts TO service_role;
GRANT ALL ON TABLE public.sos_events         TO service_role;
GRANT ALL ON TABLE public.sos_notifications  TO service_role;
GRANT ALL ON TABLE public.pcos_logs          TO service_role;
GRANT ALL ON TABLE public.verified_sources   TO service_role;
GRANT ALL ON TABLE public.gbv_indicators     TO service_role;
GRANT ALL ON TABLE public.etl_logs           TO service_role;
GRANT ALL ON TABLE public.gbv_statistics     TO service_role;
GRANT ALL ON TABLE public.ai_model_pricing   TO service_role;
GRANT ALL ON TABLE public.ai_usage           TO service_role;
GRANT ALL ON TABLE public.ai_evaluations     TO service_role;

GRANT EXECUTE ON FUNCTION public.fn_set_updated_at()                TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_prevent_immutable_fields()      TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_validate_gbv_statistics()       TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_protect_indicator_unit_change() TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_sync_ai_usage_integrity()       TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_protect_referenced_pricing()    TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_is_verified_public_source(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fn_is_public_gbv_indicator(UUID)  TO anon, authenticated, service_role;

-- Private user-owned tables: authenticated users only (guarded by owner RLS).
-- Column-scoped INSERT/UPDATE grants on user_profiles and pcos_logs prevent
-- authenticated clients from setting or mutating system-managed classification
-- columns (is_synthetic_test_user, is_synthetic_data).
GRANT SELECT, DELETE ON public.user_profiles TO authenticated;
GRANT INSERT (id, full_name, preferred_language, discreet_mode_enabled)
  ON public.user_profiles TO authenticated;
GRANT UPDATE (full_name, preferred_language, discreet_mode_enabled)
  ON public.user_profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.emergency_contacts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sos_events         TO authenticated;
GRANT SELECT, INSERT, DELETE         ON public.sos_notifications  TO authenticated;

GRANT SELECT, DELETE ON public.pcos_logs TO authenticated;
GRANT INSERT (user_id, log_date, cycle_day, pain_level, fatigue_level, acne_severity, sleep_hours, mood_category)
  ON public.pcos_logs TO authenticated;
GRANT UPDATE (log_date, cycle_day, pain_level, fatigue_level, acne_severity, sleep_hours, mood_category)
  ON public.pcos_logs TO authenticated;

-- Approved public reference tables: column-scoped SELECT ONLY.
-- Internal metadata (etl_log_id, created_at, updated_at, is_synthetic_placeholder,
-- is_synthetic_data) is intentionally NOT granted to anon or authenticated.
GRANT SELECT (
  id,
  organization_name,
  publication_title,
  source_url,
  domain,
  verification_status,
  last_verified_at
) ON public.verified_sources TO anon, authenticated;

GRANT SELECT (
  id,
  indicator_code,
  indicator_name,
  indicator_definition,
  measurement_unit
) ON public.gbv_indicators TO anon, authenticated;

GRANT SELECT (
  id,
  indicator_id,
  source_id,
  region_or_country,
  reporting_year,
  age_group,
  sex_scope,
  metric_value
) ON public.gbv_statistics TO anon, authenticated;

-- Operational / AI telemetry tables (etl_logs, ai_model_pricing, ai_usage, ai_evaluations)
-- remain completely revoked from anon and authenticated (backend service_role only).

-- =============================================================================
-- 4. RLS POLICIES — PRIVATE USER TABLES (Authenticated Owner Isolation)
-- =============================================================================

-- --- user_profiles ---
CREATE POLICY pol_user_profiles_select_own
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY pol_user_profiles_insert_own
  ON public.user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND is_synthetic_test_user = false
  );

CREATE POLICY pol_user_profiles_update_own
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Note: Deleting user_profiles removes application profile data only; full
-- account deletion & session revocation requires backend auth.admin.deleteUser().
CREATE POLICY pol_user_profiles_delete_own
  ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING (auth.uid() = id);

-- --- emergency_contacts ---
CREATE POLICY pol_emergency_contacts_select_own
  ON public.emergency_contacts
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_emergency_contacts_insert_own
  ON public.emergency_contacts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY pol_emergency_contacts_update_own
  ON public.emergency_contacts
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY pol_emergency_contacts_delete_own
  ON public.emergency_contacts
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- --- sos_events ---
CREATE POLICY pol_sos_events_select_own
  ON public.sos_events
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_sos_events_insert_own
  ON public.sos_events
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND is_demo_mode = true);

CREATE POLICY pol_sos_events_update_own
  ON public.sos_events
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND is_demo_mode = true);

CREATE POLICY pol_sos_events_delete_own
  ON public.sos_events
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- --- sos_notifications ---
CREATE POLICY pol_sos_notifications_select_own
  ON public.sos_notifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_sos_notifications_insert_own
  ON public.sos_notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND is_demo_mode = true
    AND channel = 'demo_preview'
    AND delivery_status = 'simulated'
  );

CREATE POLICY pol_sos_notifications_delete_own
  ON public.sos_notifications
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- --- pcos_logs ---
CREATE POLICY pol_pcos_logs_select_own
  ON public.pcos_logs
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY pol_pcos_logs_insert_own
  ON public.pcos_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND is_synthetic_data = true
  );

CREATE POLICY pol_pcos_logs_update_own
  ON public.pcos_logs
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND is_synthetic_data = true
  );

CREATE POLICY pol_pcos_logs_delete_own
  ON public.pcos_logs
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- =============================================================================
-- 5. RLS POLICIES — APPROVED PUBLIC REFERENCE TABLES
-- Strictly excludes fictional placeholder sources, unverified/revoked sources,
-- and synthetic statistics. Helper SECURITY DEFINER functions avoid exposing
-- restricted metadata columns to anon/authenticated during policy checks.
-- =============================================================================

CREATE POLICY pol_verified_sources_public_select
  ON public.verified_sources
  FOR SELECT
  TO anon, authenticated
  USING (
    is_synthetic_placeholder = false
    AND verification_status = 'verified'
  );

CREATE POLICY pol_gbv_indicators_public_select
  ON public.gbv_indicators
  FOR SELECT
  TO anon, authenticated
  USING (public.fn_is_public_gbv_indicator(id));

CREATE POLICY pol_gbv_statistics_public_select
  ON public.gbv_statistics
  FOR SELECT
  TO anon, authenticated
  USING (
    is_synthetic_data = false
    AND public.fn_is_verified_public_source(source_id)
  );

-- =============================================================================
-- 6. RLS POLICIES — BACKEND-ONLY OPERATIONAL TABLES
-- PostgreSQL RLS evaluation note:
--   - Multiple AS PERMISSIVE policies combine with logical OR (any passing
--     permissive policy grants access). A permissive USING (false) policy does
--     NOT override another permissive policy.
--   - AS RESTRICTIVE policies combine with logical AND across every applicable
--     policy and additionally require at least one passing permissive policy.
-- These backend tables have ALL client privileges revoked, ZERO permissive
-- policies for anon/authenticated (default deny), and explicit AS RESTRICTIVE
-- deny gates so no future permissive policy can accidentally expose rows.
-- Only Supabase service_role (which bypasses RLS) can read/write these tables.
-- =============================================================================

CREATE POLICY pol_etl_logs_no_client_access
  ON public.etl_logs
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_ai_model_pricing_no_client_access
  ON public.ai_model_pricing
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_ai_usage_no_client_access
  ON public.ai_usage
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY pol_ai_evaluations_no_client_access
  ON public.ai_evaluations
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
