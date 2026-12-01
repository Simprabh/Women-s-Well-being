-- =============================================================================
-- SafeStride — IT505 SQL Showcase Queries
-- Day 2: Relational Query Demonstration Script (Not Executed Yet)
--
-- Covers: SELECT, WHERE, ORDER BY, DISTINCT, INNER JOIN, LEFT JOIN, GROUP BY,
-- HAVING, COUNT, SUM, AVG, MIN, MAX, Subqueries, CTEs, INSERT, UPDATE, DELETE.
-- All mutating/destructive demonstrations are wrapped in ROLLBACK transactions.
-- Execution Roles:
--   - [authenticated]: User-scoped client queries constrained by RLS (auth.uid()).
--   - [service_role]:  Backend-only privileged queries (telemetry, ETL, audits).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SELECT, WHERE, ORDER BY
-- [EXECUTION ROLE: authenticated (RLS-scoped) | or service_role in SQL Editor]
-- Business Purpose: Retrieve active emergency contacts for synthetic User 1
-- ordered by notification priority (1 = primary contact). Uses dynamic lookup
-- via user_profiles (in app runtime, RLS further enforces ec.user_id = auth.uid()).
-- -----------------------------------------------------------------------------
SELECT
  ec.contact_name,
  ec.relationship,
  ec.phone_number,
  ec.priority_order
FROM public.emergency_contacts ec
INNER JOIN public.user_profiles up
  ON up.id = ec.user_id
WHERE up.full_name = 'Nadia Mensah (Synthetic Test User)'
  AND up.is_synthetic_test_user = true
  AND ec.is_active = true
ORDER BY ec.priority_order ASC;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   2 rows:
--   1) Amara Okafor (Fictional Contact) | Sister            | +00 000 010 2401 | 1
--   2) Priya Nair (Fictional Contact)   | Trusted Neighbour | +00 000 010 2402 | 2

-- -----------------------------------------------------------------------------
-- 2. DISTINCT
-- [EXECUTION ROLE: service_role (Backend / Privileged Only)]
-- Business Purpose: List all distinct topic categories that generated AI
-- requests, separated by synthetic vs. production origin, without user IDs.
-- -----------------------------------------------------------------------------
SELECT DISTINCT
  is_synthetic_data,
  topic_category
FROM public.ai_usage
WHERE status = 'success'
ORDER BY is_synthetic_data DESC, topic_category ASC;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   2 rows:
--   1) true | pcos
--   2) true | safety

-- -----------------------------------------------------------------------------
-- 3. INNER JOIN (Multi-Table Join)
-- [EXECUTION ROLE: authenticated (RLS-scoped to caller) | service_role (SQL Editor demo)]
-- Business Purpose: Inspect demonstration SOS notifications alongside the
-- initiating user profile, event status, and target contact details.
-- -----------------------------------------------------------------------------
SELECT
  up.full_name,
  se.triggered_at,
  se.status AS event_status,
  ec.contact_name,
  ec.priority_order,
  sn.channel,
  sn.delivery_status
FROM public.sos_notifications sn
INNER JOIN public.sos_events se
  ON se.id = sn.sos_event_id
INNER JOIN public.emergency_contacts ec
  ON ec.id = sn.contact_id
INNER JOIN public.user_profiles up
  ON up.id = se.user_id
WHERE se.is_demo_mode = true
ORDER BY se.triggered_at DESC, ec.priority_order ASC;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   Under service_role -> 3 rows (Claire's active demo event + Nadia's 2 resolved notifications).
--   Under authenticated as Nadia -> 2 rows (Nadia's resolved demo event notifications only).

-- -----------------------------------------------------------------------------
-- 4. LEFT JOIN
-- [EXECUTION ROLE: service_role (Backend / Privileged Only)]
-- Business Purpose: Audit all AI usage calls alongside any evaluations they
-- received, including failed or un-evaluated calls, reconciliation status, and cost.
-- -----------------------------------------------------------------------------
SELECT
  au.id AS usage_id,
  au.is_synthetic_data,
  au.model_id,
  au.topic_category,
  au.status,
  au.reconciled_total_tokens,
  au.token_reconciliation_status,
  au.estimated_cost_usd,
  ae.evaluator_type,
  ae.accuracy_score,
  ae.completeness_score,
  ae.passed
FROM public.ai_usage au
LEFT JOIN public.ai_evaluations ae
  ON ae.ai_usage_id = au.id
ORDER BY au.created_at DESC, ae.evaluated_at DESC NULLS LAST;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   4 rows:
--   1) 1515...0003 | true | error   | NULL tokens | unavailable    | NULL cost     | NULL eval columns
--   2) 1515...0001 | true | success | 750 tokens  | matched        | 0.000143 USD  | human_review (5/5, true)
--   3) 1515...0001 | true | success | 750 tokens  | matched        | 0.000143 USD  | automated_rubric (5/4, true)
--   4) 1515...0002 | true | success | 450 tokens  | variance_noted | 0.000104 USD  | benchmark_test (4/4, true)

-- -----------------------------------------------------------------------------
-- 5. AGGREGATES: COUNT, SUM, AVG, MIN, MAX with GROUP BY & HAVING
-- [EXECUTION ROLE: authenticated (RLS-scoped to caller) | service_role (multi-user test audit)]
-- Business Purpose: Evaluate synthetic PCOS symptom averages per user for users
-- who have logged at least 2 entries, excluding NULL (unrecorded) metrics.
-- -----------------------------------------------------------------------------
SELECT
  up.full_name,
  COUNT(pl.id) AS total_logs,
  ROUND(AVG(pl.pain_level), 2) AS avg_pain,
  MAX(pl.pain_level) AS peak_pain,
  MIN(pl.sleep_hours) AS min_sleep_hours,
  SUM(CASE WHEN pl.fatigue_level IS NULL THEN 1 ELSE 0 END) AS missing_fatigue_entries
FROM public.user_profiles up
INNER JOIN public.pcos_logs pl
  ON pl.user_id = up.id
WHERE pl.is_synthetic_data = true
GROUP BY up.id, up.full_name
HAVING COUNT(pl.id) >= 2;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   1 row (Claire has only 1 log, filtered out by HAVING):
--   Nadia Mensah (Synthetic Test User) | total_logs=2 | avg_pain=1.50 | peak_pain=3 | min_sleep_hours=6.5 | missing_fatigue_entries=1

-- -----------------------------------------------------------------------------
-- 6. AGGREGATES ON AI TELEMETRY & COST BY ORIGIN AND TOPIC
-- [EXECUTION ROLE: service_role (Backend / Privileged Only)]
-- Business Purpose: Separately report synthetic prototype telemetry vs.
-- production API telemetry, explicitly counting unavailable token/cost calls
-- without dropping failed requests or converting NULL totals to zero.
-- -----------------------------------------------------------------------------
SELECT
  CASE
    WHEN is_synthetic_data THEN 'Synthetic Prototype'
    ELSE 'Production API'
  END AS data_origin,
  topic_category,
  COUNT(*) AS total_requests,
  COUNT(*) FILTER (WHERE status = 'success') AS successful_requests,
  COUNT(*) FILTER (WHERE reconciled_total_tokens IS NULL) AS unavailable_token_calls,
  COUNT(*) FILTER (WHERE estimated_cost_usd IS NULL) AS unavailable_cost_calls,
  SUM(reconciled_total_tokens) AS total_reconciled_tokens,
  ROUND(AVG(response_time_ms), 1) AS avg_latency_ms,
  SUM(estimated_cost_usd) AS total_estimated_cost_usd
FROM public.ai_usage
GROUP BY is_synthetic_data, topic_category
ORDER BY is_synthetic_data DESC, total_reconciled_tokens DESC NULLS LAST, topic_category ASC;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   3 rows:
--   1) Synthetic Prototype | pcos    | req=1 | ok=1 | unavail_tok=0 | unavail_cost=0 | tokens=750  | latency=640.0 | cost=0.000143
--   2) Synthetic Prototype | safety  | req=1 | ok=1 | unavail_tok=0 | unavail_cost=0 | tokens=450  | latency=790.0 | cost=0.000104
--   3) Synthetic Prototype | general | req=1 | ok=0 | unavail_tok=1 | unavail_cost=1 | tokens=NULL | latency=NULL  | cost=NULL

-- -----------------------------------------------------------------------------
-- 7. SUBQUERY (Correlated / Scalar Subquery)
-- [EXECUTION ROLE: authenticated (RLS-scoped to caller) | service_role (SQL Editor demo)]
-- Business Purpose: Find synthetic PCOS logs where recorded pain exceeds that
-- specific user's own average recorded synthetic pain level.
-- -----------------------------------------------------------------------------
SELECT
  up.full_name,
  pl.log_date,
  pl.pain_level,
  pl.mood_category
FROM public.pcos_logs pl
INNER JOIN public.user_profiles up
  ON up.id = pl.user_id
WHERE pl.is_synthetic_data = true
  AND pl.pain_level IS NOT NULL
  AND pl.pain_level > (
    SELECT AVG(pl_inner.pain_level)
    FROM public.pcos_logs pl_inner
    WHERE pl_inner.user_id = pl.user_id
      AND pl_inner.is_synthetic_data = true
      AND pl_inner.pain_level IS NOT NULL
  )
ORDER BY pl.log_date DESC;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   1 row (Nadia's avg = 1.50, so 2026-11-28 pain=3 > 1.50; Claire's single log pain=2 equals her avg 2.00):
--   Nadia Mensah (Synthetic Test User) | 2026-11-28 | 3 | tired

-- -----------------------------------------------------------------------------
-- 8. COMMON TABLE EXPRESSION (CTE)
-- [EXECUTION ROLE: service_role (Backend / Privileged Only — accesses etl_logs)]
-- Business Purpose: Combine synthetic GBV statistics with indicator metadata
-- and ETL batch metrics to verify lineage and filter percentage values <= 100.
-- -----------------------------------------------------------------------------
WITH synthetic_stats_report AS (
  SELECT
    gi.indicator_code,
    gi.indicator_name,
    gi.measurement_unit,
    gs.region_or_country,
    gs.reporting_year,
    gs.metric_value,
    vs.organization_name,
    el.pipeline_name,
    el.status AS etl_status
  FROM public.gbv_statistics gs
  INNER JOIN public.gbv_indicators gi
    ON gi.id = gs.indicator_id
  INNER JOIN public.verified_sources vs
    ON vs.id = gs.source_id
  INNER JOIN public.etl_logs el
    ON el.id = gs.etl_log_id
  WHERE gs.is_synthetic_data = true
)
SELECT
  indicator_code,
  region_or_country,
  reporting_year,
  metric_value,
  measurement_unit,
  organization_name,
  etl_status
FROM synthetic_stats_report
WHERE measurement_unit <> 'percentage'
   OR (metric_value >= 0 AND metric_value <= 100)
ORDER BY reporting_year DESC, region_or_country ASC;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   3 rows:
--   1) SAMPLE_CENTER_RATE   | Sample Region North (Fictional) | 2025 | 12.4000 | rate_per_100k | Fictional Statistics Institute (Placeholder) | success
--   2) SAMPLE_AWARENESS_IDX | Sample Region North (Fictional) | 2024 | 64.5000 | percentage    | Fictional Statistics Institute (Placeholder) | success
--   3) SAMPLE_AWARENESS_IDX | Sample Region South (Fictional) | 2024 | 58.2000 | percentage    | Fictional Statistics Institute (Placeholder) | success

-- -----------------------------------------------------------------------------
-- 9. CRUD DEMONSTRATION (INSERT, UPDATE, DELETE) SAFELY WRAPPED IN ROLLBACK
-- [EXECUTION ROLE: authenticated (RLS-scoped as Nadia) | service_role (SQL Editor demo)]
-- Business Purpose: Demonstrate transactional INSERT, UPDATE, and DELETE on
-- fictional emergency contacts without permanently altering seeded rows.
-- Resolves Nadia dynamically via user_profiles and targets UPDATE/DELETE using
-- the exact id returned by INSERT ... RETURNING id.
-- -----------------------------------------------------------------------------
BEGIN;

  CREATE TEMP TABLE _crud_demo_target (
    contact_id UUID PRIMARY KEY
  ) ON COMMIT DROP;

  -- INSERT: Add a temporary fictional contact for Nadia in priority slot 3 and capture its id
  WITH inserted_contact AS (
    INSERT INTO public.emergency_contacts (
      user_id, contact_name, relationship, phone_number, priority_order
    )
    SELECT
      up.id,
      'Test Contact Temp',
      'Colleague',
      '+00 000 010 2499',
      3
    FROM public.user_profiles up
    WHERE up.full_name = 'Nadia Mensah (Synthetic Test User)'
      AND up.is_synthetic_test_user = true
    LIMIT 1
    RETURNING id
  )
  INSERT INTO _crud_demo_target (contact_id)
  SELECT id FROM inserted_contact;

  -- UPDATE: Deactivate the exact inserted contact using its captured id
  UPDATE public.emergency_contacts ec
  SET is_active = false
  FROM _crud_demo_target tgt
  WHERE ec.id = tgt.contact_id;

  -- DELETE: Remove the exact inserted contact using its captured id
  DELETE FROM public.emergency_contacts ec
  USING _crud_demo_target tgt
  WHERE ec.id = tgt.contact_id;

ROLLBACK;

-- Predicted Result (Based on seed_data.sql — Not Executed):
--   INSERT inserts 1 row and stores its generated UUID in _crud_demo_target;
--   UPDATE modifies 1 row (is_active = false); DELETE removes 1 row; ROLLBACK
--   restores database state with zero permanent mutations.
