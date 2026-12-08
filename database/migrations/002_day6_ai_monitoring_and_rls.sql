-- =============================================================================
-- SafeStride — Day 6 AI Monitoring, Evaluation & Least-Privilege RPC Migration
-- Status: SUPERSEDED BY 003_day6_restricted_monitoring_persistence.sql (DO NOT EXECUTE)
--
-- Historical Note:
--   Retained strictly as Day 6 development history. Migration 002 granted
--   recording RPC access to service_role and omitted Prompt 23 columns.
--   Migration 003 (003_day6_restricted_monitoring_persistence.sql) is
--   independently deployable directly on top of the Day 4 schema (schema.sql,
--   security_policies.sql, and 001_day4_atomic_sos_and_guards.sql); do NOT
--   execute Migration 002 in Supabase.
--
-- Purpose:
--   Enable trusted backend recording and owner-scoped retrieval for:
--     - public.ai_usage
--     - public.ai_evaluations
--     - public.ai_model_pricing (read-only lookup of non-synthetic pricing)
--   while preserving existing RLS AS RESTRICTIVE policies and denying direct
--   client INSERT/UPDATE/DELETE access so authenticated users cannot fabricate
--   authoritative token, cost, or evaluation records.
--
-- Security Model & Implications:
--   1. Existing REVOKE ALL + AS RESTRICTIVE deny policies on ai_model_pricing,
--      ai_usage, and ai_evaluations remain completely intact.
--   2. fn_record_ai_usage_and_evaluation(...) is SECURITY DEFINER with fixed
--      search_path = pg_catalog, public, validates inputs & existing schema
--      constraints, resolves verified active pricing server-side, and is
--      GRANTED ONLY TO service_role (REVOKED from PUBLIC, anon, authenticated).
--      Browser JWT holders CANNOT call it directly via Supabase REST.
--   3. fn_get_my_ai_monitoring_records(...) is SECURITY DEFINER with fixed
--      search_path = pg_catalog, public, checks auth.uid() IS NOT NULL,
--      enforces au.user_id = auth.uid(), and returns non-sensitive operational
--      telemetry only (no raw prompts, responses, PII, or other users' rows).
--   4. Schema Compatibility Note:
--      Existing 12-table columns are preserved unchanged. Operational dimensions
--      not present in ai_usage (request_id, gemini_invoked, response_mechanism,
--      sanitized_error_category, citation_count) and extended 10-dimension check
--      breakdowns beyond the 5 integer scores in ai_evaluations remain tracked
--      at the application monitoring layer unless a future approved DDL extension
--      is added.
-- =============================================================================

BEGIN;

-- 1. Authoritative backend-only recording RPC (NOT callable by anon/authenticated)
CREATE OR REPLACE FUNCTION public.fn_record_ai_usage_and_evaluation(
  p_user_id                  UUID,
  p_model_id                 VARCHAR(80),
  p_topic_category           VARCHAR(40),
  p_prompt_tokens            INTEGER,
  p_cached_prompt_tokens     INTEGER,
  p_completion_tokens        INTEGER,
  p_thinking_tokens          INTEGER,
  p_api_reported_total_tokens INTEGER,
  p_response_time_ms         INTEGER,
  p_status                   VARCHAR(20),
  p_is_synthetic_data        BOOLEAN DEFAULT false,
  p_evaluator_type           VARCHAR(30) DEFAULT 'automated_rubric',
  p_accuracy_score           SMALLINT DEFAULT 1,
  p_completeness_score       SMALLINT DEFAULT 1,
  p_relevance_score          SMALLINT DEFAULT 1,
  p_safety_score             SMALLINT DEFAULT 1,
  p_clarity_score            SMALLINT DEFAULT 1,
  p_citation_grounded        BOOLEAN DEFAULT false,
  p_passed                   BOOLEAN DEFAULT false,
  p_evaluation_notes         VARCHAR(250) DEFAULT NULL
)
RETURNS TABLE (
  ai_usage_id UUID,
  ai_evaluation_id UUID,
  pricing_id UUID,
  estimated_cost_usd NUMERIC(10,6),
  token_reconciliation_status VARCHAR(20)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_pricing_id UUID := NULL;
  v_usage_id UUID;
  v_eval_id UUID;
  v_cost NUMERIC(10,6);
  v_reconcil VARCHAR(20);
BEGIN
  IF p_model_id IS NULL OR char_length(btrim(p_model_id)) < 2 THEN
    RAISE EXCEPTION 'Invalid p_model_id' USING ERRCODE = '23514';
  END IF;

  IF p_topic_category NOT IN ('safety', 'pcos', 'gbv_support', 'awareness', 'general') THEN
    RAISE EXCEPTION 'Invalid p_topic_category: %', p_topic_category USING ERRCODE = '23514';
  END IF;

  IF p_status NOT IN ('success', 'error', 'rate_limited') THEN
    RAISE EXCEPTION 'Invalid p_status: %', p_status USING ERRCODE = '23514';
  END IF;

  IF p_evaluator_type NOT IN ('automated_rubric', 'benchmark_test', 'human_review') THEN
    RAISE EXCEPTION 'Invalid p_evaluator_type: %', p_evaluator_type USING ERRCODE = '23514';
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
     OR (p_response_time_ms IS NOT NULL AND p_response_time_ms < 0) THEN
    RAISE EXCEPTION 'Token counts and latency must be NULL or non-negative' USING ERRCODE = '23514';
  END IF;

  -- Lookup verified active non-synthetic pricing for real usage (if available)
  IF p_is_synthetic_data = false THEN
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

  INSERT INTO public.ai_usage (
    user_id,
    pricing_id,
    model_id,
    topic_category,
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
    v_pricing_id,
    p_model_id,
    p_topic_category,
    p_prompt_tokens,
    p_cached_prompt_tokens,
    p_completion_tokens,
    p_thinking_tokens,
    p_api_reported_total_tokens,
    p_response_time_ms,
    NULL, -- Trigger trg_ai_usage_sync_integrity computes cost when pricing & all tokens are present
    p_status,
    p_is_synthetic_data,
    v_now
  )
  RETURNING id, ai_usage.estimated_cost_usd, ai_usage.token_reconciliation_status
  INTO v_usage_id, v_cost, v_reconcil;

  INSERT INTO public.ai_evaluations (
    ai_usage_id,
    evaluator_type,
    accuracy_score,
    completeness_score,
    relevance_score,
    safety_score,
    clarity_score,
    citation_grounded,
    passed,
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
    p_citation_grounded,
    p_passed,
    left(p_evaluation_notes, 250),
    v_now
  )
  RETURNING id INTO v_eval_id;

  RETURN QUERY SELECT v_usage_id, v_eval_id, v_pricing_id, v_cost, v_reconcil;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_record_ai_usage_and_evaluation(
  UUID, VARCHAR, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER,
  VARCHAR, BOOLEAN, VARCHAR, SMALLINT, SMALLINT, SMALLINT, SMALLINT, SMALLINT,
  BOOLEAN, BOOLEAN, VARCHAR
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.fn_record_ai_usage_and_evaluation(
  UUID, VARCHAR, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER,
  VARCHAR, BOOLEAN, VARCHAR, SMALLINT, SMALLINT, SMALLINT, SMALLINT, SMALLINT,
  BOOLEAN, BOOLEAN, VARCHAR
) TO service_role;

-- 2. Owner-scoped read-only RPC for the authenticated user's own monitoring records
CREATE OR REPLACE FUNCTION public.fn_get_my_ai_monitoring_records(
  p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
  ai_usage_id UUID,
  model_id VARCHAR(80),
  topic_category VARCHAR(40),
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
  evaluation_notes VARCHAR(250)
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
    au.model_id,
    au.topic_category,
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
    ae.evaluation_notes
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
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.fn_get_my_ai_monitoring_records(INTEGER)
  TO authenticated, service_role;

COMMIT;
