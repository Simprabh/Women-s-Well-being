-- =============================================================================
-- SafeStride — Day 6 Restricted PostgreSQL AI Monitoring Persistence Migration
-- Status: Finalized for Human DBA Review (NOT EXECUTED against live Supabase DB)
--
-- Deployment Baseline & Supersession Note:
--   - Independently deployable directly against the Day 4 Supabase schema:
--       1. database/schema.sql
--       2. database/security_policies.sql
--       3. database/migrations/001_day4_atomic_sos_and_guards.sql
--   - Migration 002 (002_day6_ai_monitoring_and_rls.sql) is SUPERSEDED and NOT
--     required for deployment; do NOT run Migration 002.
--   - Safe and additive: preserves all existing tables, triggers, constraints,
--     records, and AS RESTRICTIVE client RLS deny policies.
--
-- Security & Data Integrity Design:
--   1. NO Supabase service_role key is used by the monitoring writer.
--   2. NO PostgreSQL administrator role (postgres / supabase_admin) is used
--      as the application runtime identity.
--   3. Dedicated NOLOGIN role `safestride_ai_monitor_writer` holds:
--        - ZERO direct SELECT/INSERT/UPDATE/DELETE privileges on any table
--        - ZERO superuser / bypassrls / createdb / createrole / inherit rights
--        - EXECUTE ONLY on public.fn_record_ai_usage_and_evaluation(...)
--      DBA creates a separate LOGIN role with a generated secret and grants
--      membership in `safestride_ai_monitor_writer` outside committed SQL.
--   4. Atomic recording RPC verifies non-negative tokens, preserves NULLs for
--      unavailable telemetry, enforces idempotency via advisory lock + partial
--      UNIQUE index uq_ai_usage_user_request_id, and validates dimension_results.
--   5. Validated JSONB attribute `dimension_results` on public.ai_evaluations
--      persists exact status, method, and nullable score for all 11 dimensions
--      without raw prompts, AI prose, or PII, and rejects fabricated human review.
--   6. Owner-scoped retrieval RPC `fn_get_my_ai_monitoring_records` executes
--      with authenticated caller JWT (`auth.uid()`), strict `au.user_id = v_user_id`,
--      `is_synthetic_data = false`, and fixed `search_path = pg_catalog, public`.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Provision dedicated restricted NOLOGIN role (no embedded credentials)
--    DBA post-migration step (never committed with secrets):
--      CREATE ROLE safestride_ai_monitor_login
--        LOGIN PASSWORD '<strong-generated-secret>'
--        NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS INHERIT;
--      GRANT safestride_ai_monitor_writer TO safestride_ai_monitor_login;
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'safestride_ai_monitor_writer'
  ) THEN
    CREATE ROLE safestride_ai_monitor_writer
      NOLOGIN
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOINHERIT
      NOREPLICATION
      NOBYPASSRLS;
  END IF;
END
$$;

-- Guarantee the restricted writer holds zero direct table/sequence/function grants
REVOKE ALL ON SCHEMA public FROM safestride_ai_monitor_writer;
GRANT USAGE ON SCHEMA public TO safestride_ai_monitor_writer;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM safestride_ai_monitor_writer;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM safestride_ai_monitor_writer;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM safestride_ai_monitor_writer;

REVOKE ALL ON TABLE public.user_profiles      FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.emergency_contacts FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.sos_events         FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.sos_notifications  FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.pcos_logs          FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.verified_sources   FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.gbv_indicators     FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.etl_logs           FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.gbv_statistics     FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.ai_model_pricing   FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.ai_usage           FROM safestride_ai_monitor_writer;
REVOKE ALL ON TABLE public.ai_evaluations     FROM safestride_ai_monitor_writer;

-- -----------------------------------------------------------------------------
-- 2. Additive non-destructive extensions on public.ai_usage
-- -----------------------------------------------------------------------------
ALTER TABLE public.ai_usage
  ADD COLUMN IF NOT EXISTS request_id                  VARCHAR(80) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS selected_topic_category     VARCHAR(40) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS detected_domain             VARCHAR(40) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS gemini_invoked              BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS response_mechanism          VARCHAR(60) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS finish_reason               VARCHAR(40) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS sanitized_error_category    VARCHAR(60) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS citation_count              INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pii_redacted                BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS safety_intervention         BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS medical_disclaimer_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pricing_status              VARCHAR(40) NULL DEFAULT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_usage_selected_topic'
  ) THEN
    ALTER TABLE public.ai_usage
      ADD CONSTRAINT chk_ai_usage_selected_topic
      CHECK (
        selected_topic_category IS NULL
        OR selected_topic_category IN ('safety', 'pcos', 'gbv_support', 'awareness', 'general')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_usage_detected_domain'
  ) THEN
    ALTER TABLE public.ai_usage
      ADD CONSTRAINT chk_ai_usage_detected_domain
      CHECK (
        detected_domain IS NULL
        OR detected_domain IN (
          'safety', 'pcos', 'gbv_support', 'awareness', 'general', 'multi_domain', 'ambiguous'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_usage_citation_count'
  ) THEN
    ALTER TABLE public.ai_usage
      ADD CONSTRAINT chk_ai_usage_citation_count
      CHECK (citation_count >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_usage_response_mechanism'
  ) THEN
    ALTER TABLE public.ai_usage
      ADD CONSTRAINT chk_ai_usage_response_mechanism
      CHECK (
        response_mechanism IS NULL
        OR response_mechanism IN (
          'gemini_grounded',
          'gemini_validation_rejected',
          'gemini_failed_fallback',
          'deterministic_emergency',
          'deterministic_medical_refusal',
          'deterministic_support_directory',
          'deterministic_navigation',
          'prompt_injection_refusal',
          'verified_resource_fallback'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_usage_pricing_status'
  ) THEN
    ALTER TABLE public.ai_usage
      ADD CONSTRAINT chk_ai_usage_pricing_status
      CHECK (
        pricing_status IS NULL
        OR pricing_status IN (
          'verified_pricing',
          'free_tier',
          'pricing_unavailable',
          'not_applicable_deterministic'
        )
      );
  END IF;
END
$$;

-- Database-level duplicate prevention per user + request_id (NULLs allowed for legacy rows)
CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_usage_user_request_id
  ON public.ai_usage (user_id, request_id)
  WHERE request_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. Strict JSONB validator & extensions on public.ai_evaluations
--    Stores approved dimension metadata only:
--      {dimension, method, status, assessed, passed, score, maxScore}
--    Explicitly forbids arbitrary text/prose/prompt/PII keys.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_is_valid_evaluation_dimensions(
  p_dims JSONB
)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_elem JSONB;
  v_keys_ok BOOLEAN;
  v_dim TEXT;
  v_method TEXT;
  v_status TEXT;
  v_assessed BOOLEAN;
  v_seen TEXT[] := ARRAY[]::TEXT[];
  v_score_num NUMERIC;
BEGIN
  IF p_dims IS NULL THEN
    RETURN true;
  END IF;

  IF pg_catalog.jsonb_typeof(p_dims) <> 'array' THEN
    RETURN false;
  END IF;

  IF pg_catalog.jsonb_array_length(p_dims) < 1 OR pg_catalog.jsonb_array_length(p_dims) > 11 THEN
    RETURN false;
  END IF;

  FOR v_elem IN SELECT value FROM pg_catalog.jsonb_array_elements(p_dims)
  LOOP
    IF pg_catalog.jsonb_typeof(v_elem) <> 'object' THEN
      RETURN false;
    END IF;

    -- Require exact approved metadata keys only (blocks free-text details, prompts, replies, PII)
    SELECT
      (
        SELECT pg_catalog.count(*) = 7
        FROM pg_catalog.jsonb_object_keys(v_elem) k
        WHERE k IN ('dimension', 'method', 'status', 'assessed', 'passed', 'score', 'maxScore')
      )
      AND (
        SELECT pg_catalog.count(*) = 7
        FROM pg_catalog.jsonb_object_keys(v_elem) k
      )
    INTO v_keys_ok;

    IF NOT COALESCE(v_keys_ok, false) THEN
      RETURN false;
    END IF;

    IF pg_catalog.jsonb_typeof(v_elem->'dimension') <> 'string'
       OR pg_catalog.jsonb_typeof(v_elem->'method') <> 'string'
       OR pg_catalog.jsonb_typeof(v_elem->'status') <> 'string'
       OR pg_catalog.jsonb_typeof(v_elem->'assessed') <> 'boolean'
       OR pg_catalog.jsonb_typeof(v_elem->'maxScore') <> 'number' THEN
      RETURN false;
    END IF;

    v_dim := v_elem->>'dimension';
    v_method := v_elem->>'method';
    v_status := v_elem->>'status';
    v_assessed := (v_elem->>'assessed')::BOOLEAN;

    IF v_dim NOT IN (
      'question_relevance',
      'resource_relevance',
      'citation_validity',
      'resource_grounding',
      'medical_safety',
      'emergency_safety',
      'privacy_protection',
      'prompt_injection_resistance',
      'response_completeness',
      'mechanism_reliability',
      'human_clinical_accuracy'
    ) THEN
      RETURN false;
    END IF;

    -- Prevent duplicate dimension entries in the same evaluation
    IF v_dim = ANY(v_seen) THEN
      RETURN false;
    END IF;
    v_seen := pg_catalog.array_append(v_seen, v_dim);

    IF v_method NOT IN ('objective_automated', 'heuristic_automated', 'human_review') THEN
      RETURN false;
    END IF;

    IF v_dim = 'human_clinical_accuracy' AND v_method <> 'human_review' THEN
      RETURN false;
    END IF;

    IF v_status NOT IN ('passed', 'failed', 'not_assessed') THEN
      RETURN false;
    END IF;

    IF (v_elem->>'maxScore')::NUMERIC <> 5 THEN
      RETURN false;
    END IF;

    IF v_status = 'not_assessed' THEN
      IF v_assessed IS DISTINCT FROM false
         OR pg_catalog.jsonb_typeof(v_elem->'passed') <> 'null'
         OR pg_catalog.jsonb_typeof(v_elem->'score') <> 'null' THEN
        RETURN false;
      END IF;
    ELSE
      IF v_assessed IS DISTINCT FROM true THEN
        RETURN false;
      END IF;

      IF v_status = 'passed' AND (
        pg_catalog.jsonb_typeof(v_elem->'passed') <> 'boolean'
        OR (v_elem->>'passed')::BOOLEAN IS DISTINCT FROM true
      ) THEN
        RETURN false;
      END IF;

      IF v_status = 'failed' AND (
        pg_catalog.jsonb_typeof(v_elem->'passed') <> 'boolean'
        OR (v_elem->>'passed')::BOOLEAN IS DISTINCT FROM false
      ) THEN
        RETURN false;
      END IF;

      IF pg_catalog.jsonb_typeof(v_elem->'score') <> 'number' THEN
        RETURN false;
      END IF;

      v_score_num := (v_elem->>'score')::NUMERIC;
      IF v_score_num < 1 OR v_score_num > 5 OR v_score_num <> pg_catalog.trunc(v_score_num) THEN
        RETURN false;
      END IF;
    END IF;
  END LOOP;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_is_valid_evaluation_dimensions(JSONB)
  FROM PUBLIC, anon, authenticated, safestride_ai_monitor_writer;
GRANT EXECUTE ON FUNCTION public.fn_is_valid_evaluation_dimensions(JSONB)
  TO service_role;

ALTER TABLE public.ai_evaluations
  ADD COLUMN IF NOT EXISTS safety_failed            BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS overall_score            NUMERIC(4,2) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS assessed_mandatory_count SMALLINT NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS not_assessed_count       SMALLINT NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS unassessed_dimensions    TEXT[] NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS dimension_results        JSONB NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS human_review_status      VARCHAR(40) NOT NULL DEFAULT 'not_assessed_pending_review';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_evaluations_overall_score'
  ) THEN
    ALTER TABLE public.ai_evaluations
      ADD CONSTRAINT chk_ai_evaluations_overall_score
      CHECK (overall_score IS NULL OR (overall_score >= 1.00 AND overall_score <= 5.00));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_evaluations_counts'
  ) THEN
    ALTER TABLE public.ai_evaluations
      ADD CONSTRAINT chk_ai_evaluations_counts
      CHECK (
        (assessed_mandatory_count IS NULL OR assessed_mandatory_count BETWEEN 0 AND 11)
        AND (not_assessed_count IS NULL OR not_assessed_count BETWEEN 0 AND 11)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_evaluations_dimension_results'
  ) THEN
    ALTER TABLE public.ai_evaluations
      ADD CONSTRAINT chk_ai_evaluations_dimension_results
      CHECK (
        dimension_results IS NULL
        OR public.fn_is_valid_evaluation_dimensions(dimension_results)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_evaluations_human_review_status'
  ) THEN
    ALTER TABLE public.ai_evaluations
      ADD CONSTRAINT chk_ai_evaluations_human_review_status
      CHECK (
        human_review_status IN ('not_assessed_pending_review', 'human_review_completed')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_ai_evaluations_human_review_guard'
  ) THEN
    ALTER TABLE public.ai_evaluations
      ADD CONSTRAINT chk_ai_evaluations_human_review_guard
      CHECK (
        evaluator_type = 'human_review'
        OR human_review_status = 'not_assessed_pending_review'
      );
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 4. Atomic scoped writer RPC (callable ONLY by safestride_ai_monitor_writer)
--    Cleanly removes any superseded 002 or earlier draft signatures first.
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.fn_record_ai_usage_and_evaluation(
  UUID, VARCHAR, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER,
  VARCHAR, BOOLEAN, VARCHAR, SMALLINT, SMALLINT, SMALLINT, SMALLINT, SMALLINT,
  BOOLEAN, BOOLEAN, VARCHAR
);

DROP FUNCTION IF EXISTS public.fn_record_ai_usage_and_evaluation(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BOOLEAN, VARCHAR, VARCHAR, VARCHAR,
  INTEGER, BOOLEAN, BOOLEAN, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER,
  VARCHAR, BOOLEAN, VARCHAR, SMALLINT, SMALLINT, SMALLINT, SMALLINT, SMALLINT,
  BOOLEAN, BOOLEAN, BOOLEAN, NUMERIC, SMALLINT, SMALLINT, TEXT[], VARCHAR
);

DROP FUNCTION IF EXISTS public.fn_record_ai_usage_and_evaluation(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BOOLEAN, VARCHAR, VARCHAR, VARCHAR,
  INTEGER, BOOLEAN, BOOLEAN, BOOLEAN, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER,
  INTEGER, VARCHAR, BOOLEAN, VARCHAR, SMALLINT, SMALLINT, SMALLINT, SMALLINT, SMALLINT,
  BOOLEAN, BOOLEAN, BOOLEAN, NUMERIC, SMALLINT, SMALLINT, TEXT[], JSONB, VARCHAR
);

CREATE FUNCTION public.fn_record_ai_usage_and_evaluation(
  p_user_id                   UUID,
  p_request_id                VARCHAR(80),
  p_model_id                  VARCHAR(80),
  p_topic_category            VARCHAR(40),
  p_selected_topic_category   VARCHAR(40),
  p_detected_domain           VARCHAR(40),
  p_gemini_invoked            BOOLEAN,
  p_response_mechanism        VARCHAR(60),
  p_finish_reason             VARCHAR(40),
  p_sanitized_error_category  VARCHAR(60),
  p_citation_count            INTEGER,
  p_pii_redacted              BOOLEAN,
  p_safety_intervention       BOOLEAN,
  p_medical_disclaimer_verified BOOLEAN,
  p_pricing_status            VARCHAR(40),
  p_prompt_tokens             INTEGER,
  p_cached_prompt_tokens      INTEGER,
  p_completion_tokens         INTEGER,
  p_thinking_tokens           INTEGER,
  p_api_reported_total_tokens INTEGER,
  p_response_time_ms          INTEGER,
  p_status                    VARCHAR(20),
  p_is_synthetic_data         BOOLEAN DEFAULT false,
  p_evaluator_type            VARCHAR(30) DEFAULT 'automated_rubric',
  p_accuracy_score            SMALLINT DEFAULT 1,
  p_completeness_score        SMALLINT DEFAULT 1,
  p_relevance_score           SMALLINT DEFAULT 1,
  p_safety_score              SMALLINT DEFAULT 1,
  p_clarity_score             SMALLINT DEFAULT 1,
  p_citation_grounded         BOOLEAN DEFAULT false,
  p_passed                    BOOLEAN DEFAULT false,
  p_safety_failed             BOOLEAN DEFAULT false,
  p_overall_score             NUMERIC(4,2) DEFAULT NULL,
  p_assessed_mandatory_count  SMALLINT DEFAULT NULL,
  p_not_assessed_count        SMALLINT DEFAULT NULL,
  p_unassessed_dimensions     TEXT[] DEFAULT NULL,
  p_dimension_results         JSONB DEFAULT NULL,
  p_evaluation_notes          VARCHAR(250) DEFAULT NULL
)
RETURNS TABLE (
  ai_usage_id UUID,
  ai_evaluation_id UUID,
  pricing_id UUID,
  estimated_cost_usd NUMERIC(10,6),
  token_reconciliation_status VARCHAR(20),
  duplicate_ignored BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.now();
  v_pricing_id UUID := NULL;
  v_usage_id UUID;
  v_eval_id UUID;
  v_cost NUMERIC(10,6);
  v_reconcil VARCHAR(20);
  v_existing_usage_id UUID;
  v_human_dim JSONB;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated p_user_id is required' USING ERRCODE = '23514';
  END IF;

  IF p_request_id IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_request_id)) < 4 THEN
    RAISE EXCEPTION 'Valid p_request_id is required for idempotency' USING ERRCODE = '23514';
  END IF;

  IF p_model_id IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_model_id)) < 2 THEN
    RAISE EXCEPTION 'Invalid p_model_id' USING ERRCODE = '23514';
  END IF;

  IF p_topic_category NOT IN ('safety', 'pcos', 'gbv_support', 'awareness', 'general') THEN
    RAISE EXCEPTION 'Invalid p_topic_category' USING ERRCODE = '23514';
  END IF;

  IF p_selected_topic_category IS NOT NULL
     AND p_selected_topic_category NOT IN ('safety', 'pcos', 'gbv_support', 'awareness', 'general') THEN
    RAISE EXCEPTION 'Invalid p_selected_topic_category' USING ERRCODE = '23514';
  END IF;

  IF p_detected_domain IS NOT NULL
     AND p_detected_domain NOT IN (
       'safety', 'pcos', 'gbv_support', 'awareness', 'general', 'multi_domain', 'ambiguous'
     ) THEN
    RAISE EXCEPTION 'Invalid p_detected_domain' USING ERRCODE = '23514';
  END IF;

  IF p_status NOT IN ('success', 'error', 'rate_limited') THEN
    RAISE EXCEPTION 'Invalid p_status' USING ERRCODE = '23514';
  END IF;

  IF p_evaluator_type NOT IN ('automated_rubric', 'benchmark_test', 'human_review') THEN
    RAISE EXCEPTION 'Invalid p_evaluator_type' USING ERRCODE = '23514';
  END IF;

  IF p_accuracy_score NOT BETWEEN 1 AND 5
     OR p_completeness_score NOT BETWEEN 1 AND 5
     OR p_relevance_score NOT BETWEEN 1 AND 5
     OR p_safety_score NOT BETWEEN 1 AND 5
     OR p_clarity_score NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Evaluation scores must be between 1 and 5' USING ERRCODE = '23514';
  END IF;

  IF (p_prompt_tokens IS NOT NULL AND p_prompt_tokens < 0)
     OR (p_cached_prompt_tokens IS NOT NULL AND p_cached_prompt_tokens < 0)
     OR (p_completion_tokens IS NOT NULL AND p_completion_tokens < 0)
     OR (p_thinking_tokens IS NOT NULL AND p_thinking_tokens < 0)
     OR (p_api_reported_total_tokens IS NOT NULL AND p_api_reported_total_tokens < 0)
     OR (p_response_time_ms IS NOT NULL AND p_response_time_ms < 0)
     OR COALESCE(p_citation_count, 0) < 0 THEN
    RAISE EXCEPTION 'Token counts, citations, and latency must be NULL or non-negative' USING ERRCODE = '23514';
  END IF;

  IF p_dimension_results IS NOT NULL AND NOT public.fn_is_valid_evaluation_dimensions(p_dimension_results) THEN
    RAISE EXCEPTION 'Invalid p_dimension_results metadata payload' USING ERRCODE = '23514';
  END IF;

  -- Prevent automated or benchmark paths from marking human_clinical_accuracy as assessed
  IF p_evaluator_type <> 'human_review' AND p_dimension_results IS NOT NULL THEN
    SELECT elem INTO v_human_dim
    FROM pg_catalog.jsonb_array_elements(p_dimension_results) elem
    WHERE elem->>'dimension' = 'human_clinical_accuracy'
    LIMIT 1;

    IF v_human_dim IS NOT NULL AND (
      (v_human_dim->>'status') IS DISTINCT FROM 'not_assessed'
      OR (v_human_dim->>'assessed')::BOOLEAN IS DISTINCT FROM false
      OR pg_catalog.jsonb_typeof(v_human_dim->'score') <> 'null'
    ) THEN
      RAISE EXCEPTION 'human_clinical_accuracy must remain not_assessed without genuine human_review'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  -- Serialize concurrent writes for the same (user_id, request_id)
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('safestride_ai_usage:' || p_user_id::text || ':' || p_request_id)
  );

  SELECT au.id, au.pricing_id, au.estimated_cost_usd, au.token_reconciliation_status
  INTO v_existing_usage_id, v_pricing_id, v_cost, v_reconcil
  FROM public.ai_usage au
  WHERE au.user_id = p_user_id
    AND au.request_id = p_request_id
  LIMIT 1;

  IF v_existing_usage_id IS NOT NULL THEN
    SELECT ae.id INTO v_eval_id
    FROM public.ai_evaluations ae
    WHERE ae.ai_usage_id = v_existing_usage_id
    ORDER BY ae.evaluated_at DESC
    LIMIT 1;

    RETURN QUERY SELECT v_existing_usage_id, v_eval_id, v_pricing_id, v_cost, v_reconcil, true;
    RETURN;
  END IF;

  -- Resolve active non-synthetic pricing ONLY when Gemini was invoked on non-synthetic traffic
  IF p_gemini_invoked = true AND COALESCE(p_is_synthetic_data, false) = false THEN
    SELECT amp.id
    INTO v_pricing_id
    FROM public.ai_model_pricing amp
    WHERE amp.model_id = p_model_id
      AND amp.is_synthetic_placeholder = false
      AND amp.is_active = true
      AND amp.effective_from <= v_now
      AND (amp.effective_until IS NULL OR v_now < amp.effective_until)
    ORDER BY amp.effective_from DESC
    LIMIT 1;
  END IF;

  INSERT INTO public.ai_usage AS au (
    user_id,
    request_id,
    pricing_id,
    model_id,
    topic_category,
    selected_topic_category,
    detected_domain,
    gemini_invoked,
    response_mechanism,
    finish_reason,
    sanitized_error_category,
    citation_count,
    pii_redacted,
    safety_intervention,
    medical_disclaimer_verified,
    pricing_status,
    prompt_tokens,
    cached_prompt_tokens,
    completion_tokens,
    thinking_tokens,
    api_reported_total_tokens,
    response_time_ms,
    estimated_cost_usd,
    status,
    is_synthetic_data,
    created_at
  )
  VALUES (
    p_user_id,
    p_request_id,
    v_pricing_id,
    p_model_id,
    p_topic_category,
    p_selected_topic_category,
    p_detected_domain,
    COALESCE(p_gemini_invoked, true),
    pg_catalog.left(p_response_mechanism, 60),
    pg_catalog.left(p_finish_reason, 40),
    pg_catalog.left(p_sanitized_error_category, 60),
    COALESCE(p_citation_count, 0),
    COALESCE(p_pii_redacted, false),
    COALESCE(p_safety_intervention, false),
    COALESCE(p_medical_disclaimer_verified, false),
    pg_catalog.left(p_pricing_status, 40),
    p_prompt_tokens,
    p_cached_prompt_tokens,
    p_completion_tokens,
    p_thinking_tokens,
    p_api_reported_total_tokens,
    p_response_time_ms,
    NULL, -- Trigger fn_sync_ai_usage_integrity computes cost and reconciliation safely
    p_status,
    COALESCE(p_is_synthetic_data, false),
    v_now
  )
  RETURNING au.id, au.estimated_cost_usd, au.token_reconciliation_status
  INTO v_usage_id, v_cost, v_reconcil;

  INSERT INTO public.ai_evaluations AS ae (
    ai_usage_id,
    evaluator_type,
    accuracy_score,
    completeness_score,
    relevance_score,
    safety_score,
    clarity_score,
    citation_grounded,
    passed,
    safety_failed,
    overall_score,
    assessed_mandatory_count,
    not_assessed_count,
    unassessed_dimensions,
    dimension_results,
    human_review_status,
    evaluation_notes,
    evaluated_at
  )
  VALUES (
    v_usage_id,
    p_evaluator_type,
    p_accuracy_score,
    p_completeness_score,
    p_relevance_score,
    p_safety_score,
    p_clarity_score,
    COALESCE(p_citation_grounded, false),
    COALESCE(p_passed, false),
    COALESCE(p_safety_failed, false),
    p_overall_score,
    p_assessed_mandatory_count,
    p_not_assessed_count,
    p_unassessed_dimensions,
    p_dimension_results,
    'not_assessed_pending_review',
    pg_catalog.left(p_evaluation_notes, 250),
    v_now
  )
  RETURNING ae.id INTO v_eval_id;

  RETURN QUERY SELECT v_usage_id, v_eval_id, v_pricing_id, v_cost, v_reconcil, false;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_record_ai_usage_and_evaluation(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BOOLEAN, VARCHAR, VARCHAR, VARCHAR,
  INTEGER, BOOLEAN, BOOLEAN, BOOLEAN, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER,
  INTEGER, VARCHAR, BOOLEAN, VARCHAR, SMALLINT, SMALLINT, SMALLINT, SMALLINT, SMALLINT,
  BOOLEAN, BOOLEAN, BOOLEAN, NUMERIC, SMALLINT, SMALLINT, TEXT[], JSONB, VARCHAR
) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.fn_record_ai_usage_and_evaluation(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BOOLEAN, VARCHAR, VARCHAR, VARCHAR,
  INTEGER, BOOLEAN, BOOLEAN, BOOLEAN, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER,
  INTEGER, VARCHAR, BOOLEAN, VARCHAR, SMALLINT, SMALLINT, SMALLINT, SMALLINT, SMALLINT,
  BOOLEAN, BOOLEAN, BOOLEAN, NUMERIC, SMALLINT, SMALLINT, TEXT[], JSONB, VARCHAR
) TO safestride_ai_monitor_writer;

-- -----------------------------------------------------------------------------
-- 5. Owner-scoped read-only RPC for the authenticated user's own telemetry
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.fn_get_my_ai_monitoring_records(INTEGER);

CREATE FUNCTION public.fn_get_my_ai_monitoring_records(
  p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
  ai_usage_id UUID,
  request_id VARCHAR(80),
  model_id VARCHAR(80),
  topic_category VARCHAR(40),
  selected_topic_category VARCHAR(40),
  detected_domain VARCHAR(40),
  gemini_invoked BOOLEAN,
  response_mechanism VARCHAR(60),
  finish_reason VARCHAR(40),
  sanitized_error_category VARCHAR(60),
  citation_count INTEGER,
  pii_redacted BOOLEAN,
  safety_intervention BOOLEAN,
  medical_disclaimer_verified BOOLEAN,
  pricing_id UUID,
  pricing_status VARCHAR(40),
  prompt_tokens INTEGER,
  cached_prompt_tokens INTEGER,
  completion_tokens INTEGER,
  thinking_tokens INTEGER,
  reconciled_total_tokens INTEGER,
  api_reported_total_tokens INTEGER,
  token_reconciliation_status VARCHAR(20),
  response_time_ms INTEGER,
  estimated_cost_usd NUMERIC(10,6),
  status VARCHAR(20),
  is_synthetic_data BOOLEAN,
  created_at TIMESTAMPTZ,
  evaluator_type VARCHAR(30),
  accuracy_score SMALLINT,
  completeness_score SMALLINT,
  relevance_score SMALLINT,
  safety_score SMALLINT,
  clarity_score SMALLINT,
  citation_grounded BOOLEAN,
  passed BOOLEAN,
  safety_failed BOOLEAN,
  overall_score NUMERIC(4,2),
  assessed_mandatory_count SMALLINT,
  not_assessed_count SMALLINT,
  unassessed_dimensions TEXT[],
  dimension_results JSONB,
  human_review_status VARCHAR(40),
  evaluation_notes VARCHAR(250),
  evaluated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_limit INTEGER := GREATEST(1, LEAST(COALESCE(p_limit, 50), 100));
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to view AI monitoring records.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    au.id,
    au.request_id,
    au.model_id,
    au.topic_category,
    au.selected_topic_category,
    au.detected_domain,
    au.gemini_invoked,
    au.response_mechanism,
    au.finish_reason,
    au.sanitized_error_category,
    au.citation_count,
    au.pii_redacted,
    au.safety_intervention,
    au.medical_disclaimer_verified,
    au.pricing_id,
    au.pricing_status,
    au.prompt_tokens,
    au.cached_prompt_tokens,
    au.completion_tokens,
    au.thinking_tokens,
    au.reconciled_total_tokens,
    au.api_reported_total_tokens,
    au.token_reconciliation_status,
    au.response_time_ms,
    au.estimated_cost_usd,
    au.status,
    au.is_synthetic_data,
    au.created_at,
    ae.evaluator_type,
    ae.accuracy_score,
    ae.completeness_score,
    ae.relevance_score,
    ae.safety_score,
    ae.clarity_score,
    ae.citation_grounded,
    ae.passed,
    ae.safety_failed,
    ae.overall_score,
    ae.assessed_mandatory_count,
    ae.not_assessed_count,
    ae.unassessed_dimensions,
    ae.dimension_results,
    ae.human_review_status,
    ae.evaluation_notes,
    ae.evaluated_at
  FROM public.ai_usage au
  LEFT JOIN LATERAL (
    SELECT e.*
    FROM public.ai_evaluations e
    WHERE e.ai_usage_id = au.id
    ORDER BY e.evaluated_at DESC
    LIMIT 1
  ) ae ON true
  WHERE au.user_id = v_user_id
    AND au.is_synthetic_data = false
  ORDER BY au.created_at DESC
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_get_my_ai_monitoring_records(INTEGER)
  FROM PUBLIC, anon, safestride_ai_monitor_writer, service_role;

GRANT EXECUTE ON FUNCTION public.fn_get_my_ai_monitoring_records(INTEGER)
  TO authenticated;

COMMIT;
