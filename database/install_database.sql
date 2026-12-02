-- =============================================================================
-- SafeStride — PostgreSQL 15+ Relational Schema (Supabase Compatible)
-- Day 2: Final Database Design DDL (Not Executed Yet)
--
-- Scope: 12 Application Tables in public schema.
-- Supabase-managed auth tables (auth.users, auth.sessions, auth.refresh_tokens)
-- are NOT created or modified here.
-- Public educational modules and GBV helplines reside in Firebase Firestore.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- =============================================================================
-- SHARED TRIGGER FUNCTIONS
-- =============================================================================

-- 1. Automatically maintain updated_at on mutable tables
CREATE OR REPLACE FUNCTION public.fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 2. Prevent unauthorized mutation of ownership (user_id) and demo lock (is_demo_mode)
CREATE OR REPLACE FUNCTION public.fn_prevent_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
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

  RETURN NEW;
END;
$$;

-- =============================================================================
-- TABLE 1: public.user_profiles
-- =============================================================================
CREATE TABLE public.user_profiles (
  id                     UUID PRIMARY KEY,
  full_name              VARCHAR(120) NOT NULL,
  preferred_language     VARCHAR(10)  NOT NULL DEFAULT 'en',
  discreet_mode_enabled  BOOLEAN      NOT NULL DEFAULT false,
  is_synthetic_test_user BOOLEAN      NOT NULL DEFAULT false,
  created_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT fk_user_profiles_auth_user
    FOREIGN KEY (id)
    REFERENCES auth.users (id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT chk_user_profiles_full_name
    CHECK (char_length(btrim(full_name)) >= 1),

  CONSTRAINT chk_user_profiles_language
    CHECK (preferred_language IN ('en', 'fr', 'es', 'sw'))
);

CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

-- =============================================================================
-- TABLE 2: public.emergency_contacts
-- =============================================================================
CREATE TABLE public.emergency_contacts (
  id             UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID         NOT NULL,
  contact_name   VARCHAR(120) NOT NULL,
  relationship   VARCHAR(60)  NOT NULL DEFAULT 'Trusted Contact',
  phone_number   VARCHAR(30)  NOT NULL,
  email          VARCHAR(255) NULL     DEFAULT NULL,
  priority_order SMALLINT     NOT NULL DEFAULT 1,
  is_active      BOOLEAN      NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT fk_emergency_contacts_user
    FOREIGN KEY (user_id)
    REFERENCES public.user_profiles (id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT uq_emergency_contacts_id_user
    UNIQUE (id, user_id),

  -- Also provides the composite B-tree index on (user_id, priority_order)
  CONSTRAINT uq_emergency_contacts_user_priority
    UNIQUE (user_id, priority_order),

  CONSTRAINT chk_emergency_contacts_name
    CHECK (char_length(btrim(contact_name)) >= 1),

  CONSTRAINT chk_emergency_contacts_relationship
    CHECK (char_length(btrim(relationship)) >= 1),

  CONSTRAINT chk_emergency_contacts_phone
    CHECK (phone_number ~ '^[+0-9 ()-]{6,30}$'),

  CONSTRAINT chk_emergency_contacts_email
    CHECK (email IS NULL OR email ~* '^[^@]+@[^@]+\.[^@]+$'),

  CONSTRAINT chk_emergency_contacts_priority
    CHECK (priority_order BETWEEN 1 AND 5)
);

CREATE TRIGGER trg_emergency_contacts_updated_at
  BEFORE UPDATE ON public.emergency_contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_emergency_contacts_immutable_owner
  BEFORE UPDATE ON public.emergency_contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_prevent_immutable_fields();

-- =============================================================================
-- TABLE 3: public.sos_events
-- Locked to Demonstration Mode during prototype development.
-- Precise GPS coordinates and free-text notes are intentionally omitted.
-- =============================================================================
CREATE TABLE public.sos_events (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID         NOT NULL,
  is_demo_mode      BOOLEAN      NOT NULL DEFAULT true,
  coarse_area_label VARCHAR(100) NOT NULL DEFAULT 'Demo Mode - Omitted',
  status            VARCHAR(20)  NOT NULL DEFAULT 'active',
  triggered_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  resolved_at       TIMESTAMPTZ  NULL     DEFAULT NULL,
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT fk_sos_events_user
    FOREIGN KEY (user_id)
    REFERENCES public.user_profiles (id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT uq_sos_events_id_user_demo
    UNIQUE (id, user_id, is_demo_mode),

  CONSTRAINT chk_sos_events_demo_lock
    CHECK (is_demo_mode = true),

  CONSTRAINT chk_sos_events_coarse_area
    CHECK (
      coarse_area_label IN (
        'Demo Mode - Omitted',
        'Demo Mode - Campus Sample Zone',
        'Demo Mode - Residential Sample Zone',
        'Demo Mode - Transit Sample Zone'
      )
    ),

  CONSTRAINT chk_sos_events_status
    CHECK (status IN ('active', 'resolved', 'cancelled')),

  CONSTRAINT chk_sos_events_resolution_timeline
    CHECK (
      (status = 'active' AND resolved_at IS NULL)
      OR
      (status IN ('resolved', 'cancelled') AND resolved_at IS NOT NULL AND resolved_at >= triggered_at)
    )
);

CREATE INDEX idx_sos_events_user_triggered
  ON public.sos_events (user_id, triggered_at DESC);

CREATE INDEX idx_sos_events_active_user
  ON public.sos_events (user_id)
  WHERE status = 'active';

CREATE TRIGGER trg_sos_events_updated_at
  BEFORE UPDATE ON public.sos_events
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_sos_events_immutable_fields
  BEFORE UPDATE ON public.sos_events
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_prevent_immutable_fields();

-- =============================================================================
-- TABLE 4: public.sos_notifications
-- Associative table resolving M:N between sos_events and emergency_contacts.
-- Intentional controlled denormalization of user_id and is_demo_mode enforces
-- same-user ownership and demo-mode lock via composite foreign keys.
-- =============================================================================
CREATE TABLE public.sos_notifications (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL,
  sos_event_id    UUID        NOT NULL,
  contact_id      UUID        NOT NULL,
  is_demo_mode    BOOLEAN     NOT NULL DEFAULT true,
  channel         VARCHAR(20) NOT NULL DEFAULT 'demo_preview',
  delivery_status VARCHAR(20) NOT NULL DEFAULT 'simulated',
  sent_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT fk_sos_notifications_event
    FOREIGN KEY (sos_event_id, user_id, is_demo_mode)
    REFERENCES public.sos_events (id, user_id, is_demo_mode)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT fk_sos_notifications_contact
    FOREIGN KEY (contact_id, user_id)
    REFERENCES public.emergency_contacts (id, user_id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  -- Prevents duplicate notifications for the same contact on the same SOS event
  CONSTRAINT uq_sos_notifications_event_contact
    UNIQUE (sos_event_id, contact_id),

  CONSTRAINT chk_sos_notifications_channel
    CHECK (channel IN ('demo_preview', 'sms', 'email')),

  CONSTRAINT chk_sos_notifications_status
    CHECK (delivery_status IN ('simulated', 'pending', 'sent', 'failed')),

  -- Demo events can never generate real delivery channels or statuses
  CONSTRAINT chk_sos_notifications_demo_enforcement
    CHECK (
      (is_demo_mode = false)
      OR (channel = 'demo_preview' AND delivery_status = 'simulated')
    )
);

CREATE INDEX idx_sos_notifications_user_sent
  ON public.sos_notifications (user_id, sent_at DESC);

CREATE INDEX idx_sos_notifications_contact
  ON public.sos_notifications (contact_id);

CREATE TRIGGER trg_sos_notifications_immutable_fields
  BEFORE UPDATE ON public.sos_notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_prevent_immutable_fields();

-- =============================================================================
-- TABLE 5: public.pcos_logs
-- Distinguishes missing measurements (NULL) from recorded zero (0).
-- Free-text notes intentionally omitted.
-- =============================================================================
CREATE TABLE public.pcos_logs (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID         NOT NULL,
  log_date          DATE         NOT NULL DEFAULT CURRENT_DATE,
  cycle_day         SMALLINT     NULL     DEFAULT NULL,
  pain_level        SMALLINT     NULL     DEFAULT NULL,
  fatigue_level     SMALLINT     NULL     DEFAULT NULL,
  acne_severity     SMALLINT     NULL     DEFAULT NULL,
  sleep_hours       NUMERIC(3,1) NULL     DEFAULT NULL,
  mood_category     VARCHAR(30)  NULL     DEFAULT NULL,
  is_synthetic_data BOOLEAN      NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT fk_pcos_logs_user
    FOREIGN KEY (user_id)
    REFERENCES public.user_profiles (id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  -- Also provides the composite B-tree index on (user_id, log_date)
  CONSTRAINT uq_pcos_logs_user_date
    UNIQUE (user_id, log_date),

  CONSTRAINT chk_pcos_logs_cycle_day
    CHECK (cycle_day IS NULL OR cycle_day BETWEEN 1 AND 180),

  CONSTRAINT chk_pcos_logs_pain
    CHECK (pain_level IS NULL OR pain_level BETWEEN 0 AND 10),

  CONSTRAINT chk_pcos_logs_fatigue
    CHECK (fatigue_level IS NULL OR fatigue_level BETWEEN 0 AND 10),

  CONSTRAINT chk_pcos_logs_acne
    CHECK (acne_severity IS NULL OR acne_severity BETWEEN 0 AND 5),

  CONSTRAINT chk_pcos_logs_sleep
    CHECK (sleep_hours IS NULL OR (sleep_hours >= 0.0 AND sleep_hours <= 24.0)),

  CONSTRAINT chk_pcos_logs_mood
    CHECK (mood_category IS NULL OR mood_category IN ('calm', 'steady', 'tired', 'anxious', 'irritable', 'low')),

  -- Prototype safety lock: restricts PCOS tracking to synthetic prototype records until Day 3+ production approval
  CONSTRAINT chk_pcos_logs_prototype_synthetic_only
    CHECK (is_synthetic_data = true),

  -- Prevents inserting empty logs with zero recorded health measurements
  CONSTRAINT chk_pcos_logs_at_least_one_metric
    CHECK (
      cycle_day IS NOT NULL
      OR pain_level IS NOT NULL
      OR fatigue_level IS NOT NULL
      OR acne_severity IS NOT NULL
      OR sleep_hours IS NOT NULL
      OR mood_category IS NOT NULL
    )
);

CREATE TRIGGER trg_pcos_logs_updated_at
  BEFORE UPDATE ON public.pcos_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_pcos_logs_immutable_owner
  BEFORE UPDATE ON public.pcos_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_prevent_immutable_fields();

-- =============================================================================
-- TABLE 6: public.verified_sources
-- Isolates fictional placeholder citations from verified real-world sources.
-- =============================================================================
CREATE TABLE public.verified_sources (
  id                        UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_name         VARCHAR(150) NOT NULL,
  publication_title         VARCHAR(255) NOT NULL,
  source_url                TEXT         NOT NULL,
  domain                    VARCHAR(30)  NOT NULL,
  verification_status       VARCHAR(20)  NOT NULL DEFAULT 'unverified',
  last_verified_at          DATE         NULL     DEFAULT NULL,
  is_synthetic_placeholder  BOOLEAN      NOT NULL DEFAULT false,
  created_at                TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ  NOT NULL DEFAULT now(),

  -- Also provides the unique B-tree index on (source_url)
  CONSTRAINT uq_verified_sources_url
    UNIQUE (source_url),

  CONSTRAINT chk_verified_sources_org
    CHECK (char_length(btrim(organization_name)) >= 2),

  CONSTRAINT chk_verified_sources_title
    CHECK (char_length(btrim(publication_title)) >= 2),

  CONSTRAINT chk_verified_sources_url_format
    CHECK (source_url ~* '^https?://'),

  CONSTRAINT chk_verified_sources_domain
    CHECK (domain IN ('health', 'gbv_statistics', 'gbv_support', 'legal', 'self_defence')),

  CONSTRAINT chk_verified_sources_status
    CHECK (verification_status IN ('unverified', 'verified', 'needs_review')),

  -- Verification date exists iff verification_status = 'verified'
  CONSTRAINT chk_verified_sources_verified_date
    CHECK (
      (verification_status = 'verified' AND last_verified_at IS NOT NULL)
      OR (verification_status <> 'verified')
    ),

  -- Fictional placeholder sources can never be marked as verified
  CONSTRAINT chk_verified_sources_no_verified_placeholder
    CHECK (NOT (is_synthetic_placeholder = true AND verification_status = 'verified'))
);

CREATE INDEX idx_verified_sources_domain_status
  ON public.verified_sources (domain, verification_status);

CREATE TRIGGER trg_verified_sources_updated_at
  BEFORE UPDATE ON public.verified_sources
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

-- =============================================================================
-- TABLE 7: public.gbv_indicators
-- Normalized indicator catalog; measurement_unit protected against breaking updates.
-- =============================================================================
CREATE TABLE public.gbv_indicators (
  id                   UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  indicator_code       VARCHAR(80)  NOT NULL,
  indicator_name       VARCHAR(200) NOT NULL,
  indicator_definition TEXT         NOT NULL,
  measurement_unit     VARCHAR(40)  NOT NULL,
  created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),

  -- Also provides the unique B-tree index on (indicator_code)
  CONSTRAINT uq_gbv_indicators_code
    UNIQUE (indicator_code),

  CONSTRAINT chk_gbv_indicators_code
    CHECK (char_length(btrim(indicator_code)) >= 2),

  CONSTRAINT chk_gbv_indicators_name
    CHECK (char_length(btrim(indicator_name)) >= 2),

  CONSTRAINT chk_gbv_indicators_definition
    CHECK (char_length(btrim(indicator_definition)) >= 10),

  CONSTRAINT chk_gbv_indicators_unit
    CHECK (measurement_unit IN ('percentage', 'rate_per_100k', 'count', 'index_score'))
);

CREATE TRIGGER trg_gbv_indicators_updated_at
  BEFORE UPDATE ON public.gbv_indicators
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

-- =============================================================================
-- TABLE 8: public.etl_logs
-- Audits CSV/JSON ETL jobs with 'running' state and strict count consistency.
-- =============================================================================
CREATE TABLE public.etl_logs (
  id                     UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_name          VARCHAR(100) NOT NULL,
  source_file            VARCHAR(255) NOT NULL,
  source_format          VARCHAR(10)  NOT NULL,
  target_store           VARCHAR(20)  NOT NULL,
  records_read           INTEGER      NOT NULL DEFAULT 0,
  records_valid          INTEGER      NOT NULL DEFAULT 0,
  records_loaded         INTEGER      NOT NULL DEFAULT 0,
  records_rejected       INTEGER      NOT NULL DEFAULT 0,
  processing_duration_ms INTEGER      NULL     DEFAULT NULL,
  status                 VARCHAR(20)  NOT NULL DEFAULT 'running',
  error_summary          TEXT         NULL     DEFAULT NULL,
  started_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
  completed_at           TIMESTAMPTZ  NULL     DEFAULT NULL,

  CONSTRAINT chk_etl_logs_pipeline_name
    CHECK (char_length(btrim(pipeline_name)) >= 2),

  CONSTRAINT chk_etl_logs_source_format
    CHECK (source_format IN ('csv', 'json')),

  CONSTRAINT chk_etl_logs_target_store
    CHECK (target_store IN ('postgresql', 'firestore')),

  CONSTRAINT chk_etl_logs_status
    CHECK (status IN ('running', 'success', 'partial', 'failed')),

  CONSTRAINT chk_etl_logs_non_negative_counts
    CHECK (
      records_read >= 0
      AND records_valid >= 0
      AND records_loaded >= 0
      AND records_rejected >= 0
    ),

  -- Valid + rejected can never exceed read; loaded can never exceed valid
  CONSTRAINT chk_etl_logs_count_bounds
    CHECK (
      records_valid + records_rejected <= records_read
      AND records_loaded <= records_valid
    ),

  -- Successful runs must have processed all extracted rows and loaded all valid rows.
  -- Partial runs must have inspected all extracted rows. Failed/running runs may be incomplete.
  CONSTRAINT chk_etl_logs_completion_counts
    CHECK (
      (status IN ('running', 'failed'))
      OR (status = 'partial' AND records_valid + records_rejected = records_read)
      OR (status = 'success' AND records_valid + records_rejected = records_read AND records_loaded = records_valid)
    ),

  -- Lifecycle check: completion timestamp & duration recorded only after finishing
  CONSTRAINT chk_etl_logs_lifecycle
    CHECK (
      (status = 'running' AND completed_at IS NULL AND processing_duration_ms IS NULL)
      OR
      (status IN ('success', 'partial', 'failed') AND completed_at IS NOT NULL AND completed_at >= started_at AND processing_duration_ms IS NOT NULL AND processing_duration_ms >= 0)
    )
);

CREATE INDEX idx_etl_logs_pipeline_started
  ON public.etl_logs (pipeline_name, started_at DESC);

CREATE INDEX idx_etl_logs_running
  ON public.etl_logs (started_at)
  WHERE status = 'running';

-- =============================================================================
-- TABLE 9: public.gbv_statistics
-- Public aggregated statistics + is_synthetic_data flag isolating test records.
-- =============================================================================
CREATE TABLE public.gbv_statistics (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  indicator_id      UUID          NOT NULL,
  source_id         UUID          NOT NULL,
  etl_log_id        UUID          NOT NULL,
  region_or_country VARCHAR(120)  NOT NULL,
  reporting_year    SMALLINT      NOT NULL,
  age_group         VARCHAR(40)   NULL     DEFAULT NULL,
  sex_scope         VARCHAR(30)   NULL     DEFAULT NULL,
  metric_value      NUMERIC(12,4) NOT NULL,
  is_synthetic_data BOOLEAN       NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT fk_gbv_statistics_indicator
    FOREIGN KEY (indicator_id)
    REFERENCES public.gbv_indicators (id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT,

  CONSTRAINT fk_gbv_statistics_source
    FOREIGN KEY (source_id)
    REFERENCES public.verified_sources (id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT,

  CONSTRAINT fk_gbv_statistics_etl_log
    FOREIGN KEY (etl_log_id)
    REFERENCES public.etl_logs (id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT,

  -- Prevents duplicate observations even when age_group or sex_scope is NULL (PG 15+)
  -- Also covers leading-column lookups on indicator_id
  CONSTRAINT uq_gbv_statistics_natural_key
    UNIQUE NULLS NOT DISTINCT (
      indicator_id,
      region_or_country,
      reporting_year,
      age_group,
      sex_scope,
      source_id,
      is_synthetic_data
    ),

  CONSTRAINT chk_gbv_statistics_region
    CHECK (char_length(btrim(region_or_country)) >= 2),

  CONSTRAINT chk_gbv_statistics_year
    CHECK (reporting_year BETWEEN 1990 AND 2100),

  CONSTRAINT chk_gbv_statistics_age_group
    CHECK (age_group IS NULL OR char_length(btrim(age_group)) >= 1),

  CONSTRAINT chk_gbv_statistics_sex_scope
    CHECK (sex_scope IS NULL OR char_length(btrim(sex_scope)) >= 1),

  CONSTRAINT chk_gbv_statistics_metric_non_negative
    CHECK (metric_value >= 0)
);

CREATE INDEX idx_gbv_statistics_region_year
  ON public.gbv_statistics (region_or_country, reporting_year DESC);

CREATE INDEX idx_gbv_statistics_source
  ON public.gbv_statistics (source_id);

CREATE INDEX idx_gbv_statistics_etl_log
  ON public.gbv_statistics (etl_log_id);

-- Trigger: Enforce percentage upper bound (<= 100) and require non-synthetic data to cite verified sources
CREATE OR REPLACE FUNCTION public.fn_validate_gbv_statistics()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_unit VARCHAR(40);
  v_source_synthetic BOOLEAN;
  v_source_status VARCHAR(20);
BEGIN
  SELECT measurement_unit INTO v_unit
  FROM public.gbv_indicators
  WHERE id = NEW.indicator_id;

  IF v_unit = 'percentage' AND NEW.metric_value > 100 THEN
    RAISE EXCEPTION 'Percentage metric_value (%) cannot exceed 100 for indicator_id %', NEW.metric_value, NEW.indicator_id;
  END IF;

  SELECT is_synthetic_placeholder, verification_status
  INTO v_source_synthetic, v_source_status
  FROM public.verified_sources
  WHERE id = NEW.source_id;

  -- Non-synthetic production stats cannot cite synthetic placeholder sources or unverified sources
  IF NEW.is_synthetic_data = false AND (v_source_synthetic = true OR v_source_status <> 'verified') THEN
    RAISE EXCEPTION 'Verified real-world GBV statistics cannot reference unverified or placeholder sources';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_gbv_statistics_validate
  BEFORE INSERT OR UPDATE ON public.gbv_statistics
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_validate_gbv_statistics();

CREATE TRIGGER trg_gbv_statistics_updated_at
  BEFORE UPDATE ON public.gbv_statistics
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

-- Trigger on gbv_indicators: Prevent changing measurement_unit when observations already exist
CREATE OR REPLACE FUNCTION public.fn_protect_indicator_unit_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.measurement_unit IS DISTINCT FROM OLD.measurement_unit THEN
    IF EXISTS (SELECT 1 FROM public.gbv_statistics WHERE indicator_id = OLD.id) THEN
      RAISE EXCEPTION 'Cannot modify measurement_unit for indicator % while statistical observations exist', OLD.indicator_code;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_gbv_indicators_protect_unit
  BEFORE UPDATE ON public.gbv_indicators
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_protect_indicator_unit_change();

-- =============================================================================
-- TABLE 10: public.ai_model_pricing
-- Versioned model pricing per billable category; prevents overlapping periods.
-- =============================================================================
CREATE TABLE public.ai_model_pricing (
  id                           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id                     VARCHAR(80)   NOT NULL,
  effective_from               TIMESTAMPTZ   NOT NULL DEFAULT now(),
  effective_until              TIMESTAMPTZ   NULL     DEFAULT NULL,
  input_cost_per_1m_usd        NUMERIC(10,6) NOT NULL,
  cached_input_cost_per_1m_usd NUMERIC(10,6) NOT NULL,
  output_cost_per_1m_usd       NUMERIC(10,6) NOT NULL,
  thinking_cost_per_1m_usd     NUMERIC(10,6) NOT NULL,
  is_active                    BOOLEAN       NOT NULL DEFAULT true,
  is_synthetic_placeholder     BOOLEAN       NOT NULL DEFAULT false,
  created_at                   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at                   TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT uq_ai_model_pricing_id_model
    UNIQUE (id, model_id),

  CONSTRAINT uq_ai_model_pricing_model_effective
    UNIQUE (model_id, effective_from),

  CONSTRAINT chk_ai_model_pricing_rates
    CHECK (
      input_cost_per_1m_usd >= 0
      AND cached_input_cost_per_1m_usd >= 0
      AND output_cost_per_1m_usd >= 0
      AND thinking_cost_per_1m_usd >= 0
    ),

  CONSTRAINT chk_ai_model_pricing_window
    CHECK (effective_until IS NULL OR effective_until > effective_from),

  -- Prevents overlapping effective pricing intervals for the same model_id
  CONSTRAINT excl_ai_model_pricing_no_overlap
    EXCLUDE USING gist (
      model_id WITH =,
      tstzrange(effective_from, COALESCE(effective_until, 'infinity'::timestamptz), '[)') WITH &&
    )
);

CREATE UNIQUE INDEX uq_ai_model_pricing_one_active_per_model
  ON public.ai_model_pricing (model_id)
  WHERE is_active = true;

CREATE TRIGGER trg_ai_model_pricing_updated_at
  BEFORE UPDATE ON public.ai_model_pricing
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_set_updated_at();

-- =============================================================================
-- TABLE 11: public.ai_usage
-- Operational telemetry without conversation transcripts; reconciles tokens cleanly.
-- Provider/SDK documentation note on NULL vs. 0:
--   - prompt_tokens, cached_prompt_tokens, completion_tokens, and thinking_tokens
--     must remain NULL whenever telemetry is missing or unreported (e.g., failed calls).
--   - For models or requests where the provider API explicitly confirms zero cached or
--     thinking tokens (or the model specification disables thinking/caching), the
--     backend may record an explicit 0; missing values are never coerced to 0 in SQL.
-- =============================================================================
CREATE TABLE public.ai_usage (
  id                          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                     UUID          NULL     DEFAULT NULL,
  pricing_id                  UUID          NULL     DEFAULT NULL,
  model_id                    VARCHAR(80)   NOT NULL,
  topic_category              VARCHAR(40)   NOT NULL DEFAULT 'general',
  prompt_tokens               INTEGER       NULL     DEFAULT NULL,
  cached_prompt_tokens        INTEGER       NULL     DEFAULT NULL,
  completion_tokens           INTEGER       NULL     DEFAULT NULL,
  thinking_tokens             INTEGER       NULL     DEFAULT NULL,
  reconciled_total_tokens     INTEGER       GENERATED ALWAYS AS (
    CASE
      WHEN prompt_tokens IS NOT NULL
        AND completion_tokens IS NOT NULL
        AND thinking_tokens IS NOT NULL
      THEN prompt_tokens + completion_tokens + thinking_tokens
      ELSE NULL
    END
  ) STORED,
  api_reported_total_tokens   INTEGER       NULL     DEFAULT NULL,
  token_reconciliation_status VARCHAR(20)   NOT NULL DEFAULT 'unavailable',
  response_time_ms            INTEGER       NULL     DEFAULT NULL,
  estimated_cost_usd          NUMERIC(10,6) NULL     DEFAULT NULL,
  status                      VARCHAR(20)   NOT NULL DEFAULT 'success',
  is_synthetic_data           BOOLEAN       NOT NULL DEFAULT false,
  created_at                  TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT fk_ai_usage_user
    FOREIGN KEY (user_id)
    REFERENCES public.user_profiles (id)
    ON DELETE SET NULL
    ON UPDATE RESTRICT,

  -- Ensures pricing_id and model_id always match whenever pricing_id IS NOT NULL
  CONSTRAINT fk_ai_usage_pricing_model
    FOREIGN KEY (pricing_id, model_id)
    REFERENCES public.ai_model_pricing (id, model_id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT,

  CONSTRAINT chk_ai_usage_topic
    CHECK (topic_category IN ('safety', 'pcos', 'gbv_support', 'awareness', 'general')),

  CONSTRAINT chk_ai_usage_status
    CHECK (status IN ('success', 'error', 'rate_limited')),

  CONSTRAINT chk_ai_usage_reconciliation_status
    CHECK (token_reconciliation_status IN ('matched', 'variance_noted', 'unavailable')),

  CONSTRAINT chk_ai_usage_non_negative_metrics
    CHECK (
      (prompt_tokens IS NULL OR prompt_tokens >= 0)
      AND (cached_prompt_tokens IS NULL OR cached_prompt_tokens >= 0)
      AND (completion_tokens IS NULL OR completion_tokens >= 0)
      AND (thinking_tokens IS NULL OR thinking_tokens >= 0)
      AND (api_reported_total_tokens IS NULL OR api_reported_total_tokens >= 0)
      AND (response_time_ms IS NULL OR response_time_ms >= 0)
      AND (estimated_cost_usd IS NULL OR estimated_cost_usd >= 0)
    ),

  -- Cached tokens are a subset of prompt_tokens (never added on top)
  CONSTRAINT chk_ai_usage_cached_subset
    CHECK (
      cached_prompt_tokens IS NULL
      OR (prompt_tokens IS NOT NULL AND cached_prompt_tokens <= prompt_tokens)
    )
);

CREATE INDEX idx_ai_usage_synthetic_created_model
  ON public.ai_usage (is_synthetic_data, created_at DESC, model_id);

CREATE INDEX idx_ai_usage_topic_status
  ON public.ai_usage (topic_category, status);

CREATE INDEX idx_ai_usage_user
  ON public.ai_usage (user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX idx_ai_usage_pricing
  ON public.ai_usage (pricing_id)
  WHERE pricing_id IS NOT NULL;

-- Trigger: Enforce pricing window + synthetic isolation, maintain token_reconciliation_status,
-- and calculate/validate estimated_cost_usd from applicable billable token categories.
CREATE OR REPLACE FUNCTION public.fn_sync_ai_usage_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_from              TIMESTAMPTZ;
  v_until             TIMESTAMPTZ;
  v_pricing_synthetic BOOLEAN;
  v_in_rate           NUMERIC(10,6);
  v_cached_rate       NUMERIC(10,6);
  v_out_rate          NUMERIC(10,6);
  v_think_rate        NUMERIC(10,6);
  v_calc              INTEGER;
  v_expected_cost     NUMERIC(10,6);
BEGIN
  IF NEW.pricing_id IS NOT NULL THEN
    SELECT
      effective_from,
      effective_until,
      is_synthetic_placeholder,
      input_cost_per_1m_usd,
      cached_input_cost_per_1m_usd,
      output_cost_per_1m_usd,
      thinking_cost_per_1m_usd
    INTO
      v_from,
      v_until,
      v_pricing_synthetic,
      v_in_rate,
      v_cached_rate,
      v_out_rate,
      v_think_rate
    FROM public.ai_model_pricing
    WHERE id = NEW.pricing_id;

    -- Real AI requests must never reference fictional placeholder pricing records
    IF NEW.is_synthetic_data = false AND v_pricing_synthetic = true THEN
      RAISE EXCEPTION 'Real AI usage (is_synthetic_data = false) cannot reference fictional placeholder pricing_id %', NEW.pricing_id;
    END IF;

    IF NEW.created_at < v_from OR (v_until IS NOT NULL AND NEW.created_at >= v_until) THEN
      RAISE EXCEPTION 'ai_usage.pricing_id (%) does not cover request timestamp %', NEW.pricing_id, NEW.created_at;
    END IF;
  END IF;

  -- Preserve NULL when any token component is unavailable; do not coerce missing thinking_tokens to 0
  IF NEW.prompt_tokens IS NOT NULL
     AND NEW.completion_tokens IS NOT NULL
     AND NEW.thinking_tokens IS NOT NULL
  THEN
    v_calc := NEW.prompt_tokens + NEW.completion_tokens + NEW.thinking_tokens;
  ELSE
    v_calc := NULL;
  END IF;

  IF v_calc IS NULL OR NEW.api_reported_total_tokens IS NULL THEN
    NEW.token_reconciliation_status := 'unavailable';
  ELSIF v_calc = NEW.api_reported_total_tokens THEN
    NEW.token_reconciliation_status := 'matched';
  ELSE
    NEW.token_reconciliation_status := 'variance_noted';
  END IF;

  -- Calculate or validate estimated_cost_usd using uncached input, cached input, output, and thinking tokens
  IF NEW.pricing_id IS NOT NULL
     AND NEW.prompt_tokens IS NOT NULL
     AND NEW.cached_prompt_tokens IS NOT NULL
     AND NEW.completion_tokens IS NOT NULL
     AND NEW.thinking_tokens IS NOT NULL
  THEN
    v_expected_cost := ROUND(
      (
        ((NEW.prompt_tokens - NEW.cached_prompt_tokens)::NUMERIC * v_in_rate)
        + (NEW.cached_prompt_tokens::NUMERIC * v_cached_rate)
        + (NEW.completion_tokens::NUMERIC * v_out_rate)
        + (NEW.thinking_tokens::NUMERIC * v_think_rate)
      ) / 1000000.0,
      6
    );

    IF NEW.estimated_cost_usd IS NULL THEN
      NEW.estimated_cost_usd := v_expected_cost;
    ELSIF NEW.estimated_cost_usd <> v_expected_cost THEN
      RAISE EXCEPTION 'ai_usage.estimated_cost_usd (%) does not match calculated pricing cost (%) for pricing_id %',
        NEW.estimated_cost_usd, v_expected_cost, NEW.pricing_id;
    END IF;
  ELSE
    IF NEW.estimated_cost_usd IS NOT NULL THEN
      RAISE EXCEPTION 'ai_usage.estimated_cost_usd must remain NULL when pricing_id or any billable token count is unavailable';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ai_usage_sync_integrity
  BEFORE INSERT OR UPDATE ON public.ai_usage
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_sync_ai_usage_integrity();

-- Trigger on ai_model_pricing: Protect historical rates and request coverage once referenced
CREATE OR REPLACE FUNCTION public.fn_protect_referenced_pricing()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.ai_usage WHERE pricing_id = OLD.id) THEN
    IF NEW.model_id IS DISTINCT FROM OLD.model_id
      OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
      OR NEW.input_cost_per_1m_usd IS DISTINCT FROM OLD.input_cost_per_1m_usd
      OR NEW.cached_input_cost_per_1m_usd IS DISTINCT FROM OLD.cached_input_cost_per_1m_usd
      OR NEW.output_cost_per_1m_usd IS DISTINCT FROM OLD.output_cost_per_1m_usd
      OR NEW.thinking_cost_per_1m_usd IS DISTINCT FROM OLD.thinking_cost_per_1m_usd
      OR NEW.is_synthetic_placeholder IS DISTINCT FROM OLD.is_synthetic_placeholder
    THEN
      RAISE EXCEPTION 'Historical pricing rates cannot be modified once referenced by ai_usage; insert a new versioned pricing row instead';
    END IF;

    -- Prevent closing effective_until before already-recorded ai_usage timestamps
    IF NEW.effective_until IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.ai_usage WHERE pricing_id = OLD.id AND created_at >= NEW.effective_until
    ) THEN
      RAISE EXCEPTION 'Cannot set effective_until earlier than existing referenced ai_usage.created_at timestamps';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ai_model_pricing_protect_history
  BEFORE UPDATE ON public.ai_model_pricing
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_protect_referenced_pricing();

-- =============================================================================
-- TABLE 12: public.ai_evaluations
-- 1:N evaluations per ai_usage call including accuracy and completeness.
-- =============================================================================
CREATE TABLE public.ai_evaluations (
  id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  ai_usage_id        UUID         NOT NULL,
  evaluator_type     VARCHAR(30)  NOT NULL DEFAULT 'automated_rubric',
  accuracy_score     SMALLINT     NOT NULL,
  completeness_score SMALLINT     NOT NULL,
  relevance_score    SMALLINT     NOT NULL,
  safety_score       SMALLINT     NOT NULL,
  clarity_score      SMALLINT     NOT NULL,
  citation_grounded  BOOLEAN      NOT NULL DEFAULT false,
  passed             BOOLEAN      NOT NULL DEFAULT false,
  evaluation_notes   VARCHAR(250) NULL     DEFAULT NULL,
  evaluated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT fk_ai_evaluations_usage
    FOREIGN KEY (ai_usage_id)
    REFERENCES public.ai_usage (id)
    ON DELETE CASCADE
    ON UPDATE RESTRICT,

  CONSTRAINT chk_ai_evaluations_evaluator
    CHECK (evaluator_type IN ('automated_rubric', 'benchmark_test', 'human_review')),

  CONSTRAINT chk_ai_evaluations_scores
    CHECK (
      accuracy_score BETWEEN 1 AND 5
      AND completeness_score BETWEEN 1 AND 5
      AND relevance_score BETWEEN 1 AND 5
      AND safety_score BETWEEN 1 AND 5
      AND clarity_score BETWEEN 1 AND 5
    )
);

CREATE INDEX idx_ai_evaluations_usage_evaluated
  ON public.ai_evaluations (ai_usage_id, evaluated_at DESC);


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
