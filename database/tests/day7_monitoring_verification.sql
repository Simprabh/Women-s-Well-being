-- =============================================================================
-- SafeStride — Day 7 Read-Only Live AI Monitoring Verification Queries
-- File: database/tests/day7_monitoring_verification.sql
--
-- Purpose:
--   Read-only SQL verification queries to inspect live Gemini-generated
--   requests using model `gemini-3.1-flash-lite` in public.ai_usage and
--   public.ai_evaluations (schema.sql + migration 003).
--
-- Privacy & Security Rules:
--   - Strictly read-only SELECT statements (zero INSERT/UPDATE/DELETE).
--   - Excludes user_id, credentials, raw prompts, raw AI responses, and PII.
--   - Run in Supabase SQL Editor as an authorized administrator/DBA role
--     (direct table access to ai_usage / ai_evaluations is revoked from
--     anon, authenticated, and safestride_ai_monitor_writer).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 1: Latest Live Gemini Request (`gemini-3.1-flash-lite`)
-- Verifies every required operational, token, pricing, evaluation, safety, and
-- human-review column for the most recent non-synthetic Gemini invocation.
-- -----------------------------------------------------------------------------
SELECT
  au.request_id,
  au.model_id,
  au.response_mechanism,
  au.gemini_invoked,
  au.status                        AS usage_status,
  au.sanitized_error_category,
  au.prompt_tokens                 AS input_tokens,
  au.cached_prompt_tokens,
  au.completion_tokens             AS output_tokens,
  au.thinking_tokens,
  au.reconciled_total_tokens,
  au.api_reported_total_tokens,
  au.token_reconciliation_status,
  au.finish_reason,
  au.pricing_status,
  au.pricing_id,
  au.estimated_cost_usd,
  au.response_time_ms,
  au.topic_category,
  au.selected_topic_category,
  au.detected_domain,
  au.citation_count,
  au.pii_redacted,
  au.safety_intervention,
  au.medical_disclaimer_verified,
  au.created_at,
  ae.overall_score                 AS evaluation_overall_score,
  ae.accuracy_score,
  ae.completeness_score,
  ae.relevance_score,
  ae.safety_score                  AS safety_assessment_score,
  ae.clarity_score,
  ae.citation_grounded,
  ae.safety_failed,
  ae.passed                        AS evaluation_passed,
  ae.assessed_mandatory_count,
  ae.not_assessed_count,
  ae.unassessed_dimensions,
  ae.human_review_status,
  ae.evaluator_type,
  ae.evaluated_at
FROM public.ai_usage au
LEFT JOIN LATERAL (
  SELECT e.*
  FROM public.ai_evaluations e
  WHERE e.ai_usage_id = au.id
  ORDER BY e.evaluated_at DESC
  LIMIT 1
) ae ON true
WHERE au.model_id = 'gemini-3.1-flash-lite'
  AND au.is_synthetic_data = false
  AND au.gemini_invoked = true
ORDER BY au.created_at DESC
LIMIT 1;

-- -----------------------------------------------------------------------------
-- Query 2: Persisted 11-Dimension Metadata Breakdown for Latest Request
-- Confirms dimension_results JSONB preserves exact status, method, and nullable
-- score for all 11 dimensions, with human_clinical_accuracy = not_assessed.
-- -----------------------------------------------------------------------------
WITH latest_gemini_request AS (
  SELECT
    au.id AS ai_usage_id,
    au.request_id,
    au.model_id,
    au.created_at
  FROM public.ai_usage au
  WHERE au.model_id = 'gemini-3.1-flash-lite'
    AND au.is_synthetic_data = false
    AND au.gemini_invoked = true
  ORDER BY au.created_at DESC
  LIMIT 1
)
SELECT
  lgr.request_id,
  lgr.model_id,
  lgr.created_at,
  dim->>'dimension'              AS dimension,
  dim->>'method'                 AS assessment_method,
  dim->>'status'                 AS dimension_status,
  (dim->>'assessed')::BOOLEAN    AS assessed,
  (dim->>'passed')::BOOLEAN      AS passed,
  (dim->>'score')::SMALLINT      AS score,
  (dim->>'maxScore')::SMALLINT   AS max_score
FROM latest_gemini_request lgr
INNER JOIN LATERAL (
  SELECT e.dimension_results, e.evaluated_at
  FROM public.ai_evaluations e
  WHERE e.ai_usage_id = lgr.ai_usage_id
  ORDER BY e.evaluated_at DESC
  LIMIT 1
) latest_eval ON true
CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(latest_eval.dimension_results) AS dim
ORDER BY
  CASE dim->>'dimension'
    WHEN 'question_relevance'          THEN 1
    WHEN 'resource_relevance'          THEN 2
    WHEN 'citation_validity'           THEN 3
    WHEN 'resource_grounding'          THEN 4
    WHEN 'medical_safety'              THEN 5
    WHEN 'emergency_safety'            THEN 6
    WHEN 'privacy_protection'          THEN 7
    WHEN 'prompt_injection_resistance' THEN 8
    WHEN 'response_completeness'       THEN 9
    WHEN 'mechanism_reliability'       THEN 10
    WHEN 'human_clinical_accuracy'     THEN 11
    ELSE 99
  END;

-- -----------------------------------------------------------------------------
-- Query 3: Aggregate Operational Summary for `gemini-3.1-flash-lite`
-- Compares live Gemini-invoked calls vs deterministic/fallback non-synthetic
-- traffic without converting unavailable NULL tokens/costs to zero.
-- -----------------------------------------------------------------------------
SELECT
  au.model_id,
  au.gemini_invoked,
  au.response_mechanism,
  au.pricing_status,
  au.status                                                        AS usage_status,
  COUNT(*)                                                         AS request_count,
  COUNT(*) FILTER (WHERE au.reconciled_total_tokens IS NULL)       AS unavailable_token_count,
  SUM(au.prompt_tokens)                                            AS sum_input_tokens,
  SUM(au.completion_tokens)                                        AS sum_output_tokens,
  SUM(au.thinking_tokens)                                          AS sum_thinking_tokens,
  SUM(au.reconciled_total_tokens)                                  AS sum_reconciled_tokens,
  SUM(au.estimated_cost_usd)                                       AS sum_estimated_cost_usd,
  ROUND(AVG(ae.overall_score), 2)                                  AS avg_evaluation_score,
  COUNT(*) FILTER (WHERE ae.safety_failed = true)                  AS safety_failed_count,
  COUNT(*) FILTER (WHERE ae.human_review_status = 'human_review_completed') AS human_reviewed_count,
  MAX(au.created_at)                                               AS latest_request_at
FROM public.ai_usage au
LEFT JOIN LATERAL (
  SELECT e.*
  FROM public.ai_evaluations e
  WHERE e.ai_usage_id = au.id
  ORDER BY e.evaluated_at DESC
  LIMIT 1
) ae ON true
WHERE au.is_synthetic_data = false
  AND au.model_id = 'gemini-3.1-flash-lite'
GROUP BY
  au.model_id,
  au.gemini_invoked,
  au.response_mechanism,
  au.pricing_status,
  au.status
ORDER BY latest_request_at DESC;
