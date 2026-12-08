-- =============================================================================
-- SafeStride — Day 7 Read-Only SQL Competency Demonstration
-- File: database/tests/day7_sql_competency_readonly.sql
--
-- Purpose:
--   Non-mutating, single-execution SQL competency demonstration aligned with the
--   deployed 12-table / 148-attribute SafeStride PostgreSQL schema (including
--   Day 4 Migration 001, Day 6 Migration 003, and Day 7 Migration 004).
--
-- Privacy & Data Integrity Guarantees:
--   1. STRICTLY READ-ONLY: Single consolidated pure WITH ... SELECT statement.
--      Contains ZERO INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, or DDL.
--   2. NO PRIVATE USER PII EXPOSURE: Does not read or expose personal records
--      from user_profiles, emergency_contacts, sos_events, sos_notifications,
--      or pcos_logs. (Fictional user CRUD & SOS/PCOS flows are demonstrated in
--      day7_sql_competency_transactional.sql inside an isolated ROLLBACK block.)
--   3. VERIFIED PUBLIC GBV DATA ONLY: Public statistical queries filter strictly
--      to is_synthetic_data = false AND is_synthetic_placeholder = false AND
--      verification_status = 'verified'.
--   4. COHORT-AWARE DESCRIPTIVE COMPARISONS: GBV statistics are always
--      grouped by indicator, age, sex and source for descriptive comparisons.
--   5. SEPARATE SYNTHETIC vs. PRODUCTION AI TELEMETRY & PRESERVE NULLS:
--      Missing token/cost values remain NULL and are never coerced to 0.
--
-- Execution Instructions (Supabase SQL Editor or psql):
--   - Execute as a privileged read role (e.g., Supabase SQL Editor postgres).
--   - Click Run once: returns a single consolidated PASS/FAIL summary table
--     across all 11 read-only competency checks (SQL-RO-01 .. SQL-RO-11).
--   - Optional standalone EXPLAIN statements are included in comments at the
--     bottom for interactive query-plan inspection.
-- =============================================================================

WITH
-- -----------------------------------------------------------------------------
-- SQL-RO-01: SELECT, WHERE, ORDER BY (Verified Real-World Public Sources)
-- Uses: public.verified_sources
-- -----------------------------------------------------------------------------
ro01_verified_sources AS (
  SELECT
    vs.id,
    vs.organization_name,
    vs.domain,
    vs.verification_status,
    vs.last_verified_at,
    vs.is_synthetic_placeholder
  FROM public.verified_sources vs
  WHERE vs.is_synthetic_placeholder = false
    AND vs.verification_status = 'verified'
  ORDER BY vs.domain ASC, vs.last_verified_at DESC, vs.organization_name ASC
),
ro01_check AS (
  SELECT
    1 AS seq,
    'SQL-RO-01'::TEXT AS test_id,
    'SELECT, WHERE, ORDER BY'::TEXT AS competency,
    'verified_sources'::TEXT AS tables_used,
    'At least 1 verified non-synthetic source returned; 0 placeholder/missing-date leaks'::TEXT AS expected_result,
    format(
      'verified_sources=%s, missing_date=%s, top_org=%s',
      COUNT(*),
      COUNT(*) FILTER (WHERE last_verified_at IS NULL),
      COALESCE(MIN(organization_name), '<none>')
    ) AS actual_result,
    CASE
      WHEN COUNT(*) >= 1
       AND COUNT(*) FILTER (WHERE last_verified_at IS NULL) = 0
       AND COUNT(*) FILTER (WHERE is_synthetic_placeholder = true OR verification_status <> 'verified') = 0
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro01_verified_sources
),

-- -----------------------------------------------------------------------------
-- SQL-RO-02: DISTINCT (Distinct Domains & Measurement Units Without Duplication)
-- Uses: public.gbv_statistics, public.gbv_indicators, public.verified_sources
-- -----------------------------------------------------------------------------
ro02_distinct_pairs AS (
  SELECT DISTINCT
    vs.domain,
    gi.measurement_unit
  FROM public.gbv_statistics gs
  INNER JOIN public.gbv_indicators gi
    ON gi.id = gs.indicator_id
  INNER JOIN public.verified_sources vs
    ON vs.id = gs.source_id
  WHERE gs.is_synthetic_data = false
    AND vs.is_synthetic_placeholder = false
    AND vs.verification_status = 'verified'
  ORDER BY vs.domain ASC, gi.measurement_unit ASC
),
ro02_check AS (
  SELECT
    2 AS seq,
    'SQL-RO-02'::TEXT AS test_id,
    'DISTINCT'::TEXT AS competency,
    'gbv_statistics, gbv_indicators, verified_sources'::TEXT AS tables_used,
    'Distinct (domain, measurement_unit) pairs >= 1 with explicit scale separation'::TEXT AS expected_result,
    format(
      'distinct_pairs=%s, units=[%s]',
      COUNT(*),
      COALESCE(string_agg(domain || ':' || measurement_unit, ', ' ORDER BY domain, measurement_unit), '<none>')
    ) AS actual_result,
    CASE WHEN COUNT(*) >= 1 THEN 'PASS' ELSE 'FAIL' END AS status
  FROM ro02_distinct_pairs
),

-- -----------------------------------------------------------------------------
-- SQL-RO-03: INNER JOIN Across 4 Public & ETL Lineage Tables
-- Uses: gbv_statistics, gbv_indicators, verified_sources, etl_logs
-- -----------------------------------------------------------------------------
ro03_inner_join_lineage AS (
  SELECT
    gs.id AS stat_id,
    gi.indicator_code,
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
  WHERE gs.is_synthetic_data = false
    AND vs.is_synthetic_placeholder = false
    AND vs.verification_status = 'verified'
  ORDER BY gs.reporting_year DESC, gs.region_or_country ASC
),
ro03_check AS (
  SELECT
    3 AS seq,
    'SQL-RO-03'::TEXT AS test_id,
    'INNER JOIN (4 tables)'::TEXT AS competency,
    'gbv_statistics, gbv_indicators, verified_sources, etl_logs'::TEXT AS tables_used,
    'All verified GBV observations join cleanly to indicator, verified source, and ETL batch; pct <= 100'::TEXT AS expected_result,
    format(
      'joined_rows=%s, invalid_pct=%s, pipelines=%s',
      COUNT(*),
      COUNT(*) FILTER (WHERE measurement_unit = 'percentage' AND (metric_value < 0 OR metric_value > 100)),
      COUNT(DISTINCT pipeline_name)
    ) AS actual_result,
    CASE
      WHEN COUNT(*) >= 1
       AND COUNT(*) = (SELECT COUNT(*) FROM public.gbv_statistics s JOIN public.verified_sources v ON v.id=s.source_id WHERE NOT s.is_synthetic_data AND NOT v.is_synthetic_placeholder AND v.verification_status='verified')
       AND COUNT(*) FILTER (WHERE measurement_unit = 'percentage' AND (metric_value < 0 OR metric_value > 100)) = 0
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro03_inner_join_lineage
),

-- -----------------------------------------------------------------------------
-- SQL-RO-04: LEFT JOIN (Non-Synthetic AI Usage + Optional Evaluations & Pricing)
-- Uses: public.ai_usage, public.ai_evaluations, public.ai_model_pricing
-- Privacy: Omits user_id; isolates is_synthetic_data = false only.
-- -----------------------------------------------------------------------------
ro04_left_join_ai AS (
  SELECT
    au.id AS usage_id,
    au.model_id,
    au.topic_category,
    au.status,
    au.gemini_invoked,
    au.pricing_id,
    amp.is_synthetic_placeholder AS pricing_synthetic_flag,
    au.reconciled_total_tokens,
    au.estimated_cost_usd,
    ae.id AS eval_id,
    ae.overall_score,
    ae.passed
  FROM public.ai_usage au
  LEFT JOIN public.ai_evaluations ae
    ON ae.ai_usage_id = au.id
  LEFT JOIN public.ai_model_pricing amp
    ON amp.id = au.pricing_id
  WHERE au.is_synthetic_data = false
),
ro04_check AS (
  SELECT
    4 AS seq,
    'SQL-RO-04'::TEXT AS test_id,
    'LEFT JOIN (1:N + optional pricing)'::TEXT AS competency,
    'ai_usage, ai_evaluations, ai_model_pricing'::TEXT AS tables_used,
    'Live non-synthetic usage retained even without pricing/evaluation rows; 0 placeholder pricing refs'::TEXT AS expected_result,
    format(
      'distinct_live_calls=%s, joined_rows=%s, unpriced_calls=%s, unevaluated_calls=%s, placeholder_pricing_refs=%s',
      COUNT(DISTINCT usage_id),
      COUNT(*),
      COUNT(DISTINCT usage_id) FILTER (WHERE pricing_id IS NULL),
      COUNT(DISTINCT usage_id) FILTER (WHERE eval_id IS NULL),
      COUNT(*) FILTER (WHERE pricing_synthetic_flag = true)
    ) AS actual_result,
    CASE
      WHEN COUNT(DISTINCT usage_id) >= 1
       AND COUNT(*) >= COUNT(DISTINCT usage_id)
       AND COUNT(*) FILTER (WHERE pricing_synthetic_flag = true) = 0
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro04_left_join_ai
),

-- -----------------------------------------------------------------------------
-- SQL-RO-05: Aggregates (COUNT, AVG, SUM, MIN, MAX) + GROUP BY & HAVING
-- Denominator-safe: Groups strictly by (indicator_id, indicator_code, measurement_unit)
-- with age, sex and source separation; unknown demographic labels do not establish identical denominators.
-- -----------------------------------------------------------------------------
ro05_gbv_by_indicator AS (
  SELECT
    gi.id AS indicator_id,
    gi.indicator_code,
    gi.measurement_unit,
    COUNT(gs.id) AS obs_count,
    ROUND(MIN(gs.metric_value), 2) AS min_val,
    ROUND(AVG(gs.metric_value), 2) AS avg_val,
    ROUND(MAX(gs.metric_value), 2) AS max_val,
    SUM(CASE WHEN gs.age_group IS NULL THEN 1 ELSE 0 END) AS missing_age_scope_rows
  FROM public.gbv_statistics gs
  INNER JOIN public.gbv_indicators gi
    ON gi.id = gs.indicator_id
  INNER JOIN public.verified_sources vs
    ON vs.id = gs.source_id
  WHERE gs.is_synthetic_data = false
    AND vs.is_synthetic_placeholder = false
    AND vs.verification_status = 'verified'
  GROUP BY gi.id, gi.indicator_code, gi.measurement_unit, gs.age_group, gs.sex_scope, gs.source_id
  HAVING COUNT(gs.id) >= 1
),
ro05_check AS (
  SELECT
    5 AS seq,
    'SQL-RO-05'::TEXT AS test_id,
    'COUNT, AVG, SUM, MIN, MAX + GROUP BY / HAVING'::TEXT AS competency,
    'gbv_statistics, gbv_indicators, verified_sources'::TEXT AS tables_used,
    'Each indicator group preserves 1 measurement_unit and satisfies MIN <= AVG <= MAX'::TEXT AS expected_result,
    format(
      'indicator_groups=%s, total_obs=%s, invalid_bounds=%s',
      COUNT(*),
      COALESCE(SUM(obs_count), 0),
      COUNT(*) FILTER (WHERE min_val > avg_val OR avg_val > max_val)
    ) AS actual_result,
    CASE
      WHEN COUNT(*) >= 1
       AND COUNT(*) FILTER (WHERE min_val > avg_val OR avg_val > max_val) = 0
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro05_gbv_by_indicator
),

-- -----------------------------------------------------------------------------
-- SQL-RO-06: Synthetic vs. Production AI Telemetry Separation & Honest Accounting
-- Uses: public.ai_usage
-- -----------------------------------------------------------------------------
ro06_ai_origin_summary AS (
  SELECT
    au.is_synthetic_data,
    au.pricing_status,
    COUNT(*) AS request_count,
    COUNT(*) FILTER (WHERE au.status = 'success') AS success_count,
    COUNT(*) FILTER (WHERE au.reconciled_total_tokens IS NULL) AS null_token_count,
    COUNT(*) FILTER (WHERE au.estimated_cost_usd IS NULL) AS null_cost_count,
    SUM(au.reconciled_total_tokens) AS total_tokens,
    ROUND(AVG(au.response_time_ms), 1) AS avg_latency_ms,
    SUM(au.estimated_cost_usd) AS total_cost_usd
  FROM public.ai_usage au
  GROUP BY au.is_synthetic_data, au.pricing_status
),
ro06_invariant_scan AS (
  SELECT
    COUNT(*) FILTER (WHERE is_synthetic_data = false) AS live_rows,
    COUNT(*) FILTER (
      WHERE (reconciled_total_tokens IS NOT NULL AND reconciled_total_tokens < 0)
         OR (estimated_cost_usd IS NOT NULL AND estimated_cost_usd < 0)
    ) AS negative_telemetry_rows,
    COUNT(*) FILTER (
      WHERE pricing_status IN ('free_tier', 'not_applicable_deterministic', 'pricing_unavailable')
        AND estimated_cost_usd IS NOT NULL
        AND estimated_cost_usd > 0
    ) AS fabricated_cost_rows
  FROM public.ai_usage
),
ro06_check AS (
  SELECT
    6 AS seq,
    'SQL-RO-06'::TEXT AS test_id,
    'GROUP BY origin + Aggregate FILTER + Cost Integrity'::TEXT AS competency,
    'ai_usage'::TEXT AS tables_used,
    'Synthetic and production rows grouped separately; 0 negative telemetry or fabricated free-tier costs'::TEXT AS expected_result,
    format(
      'origin_groups=%s, live_rows=%s, neg_rows=%s, fabricated_costs=%s',
      (SELECT COUNT(*) FROM ro06_ai_origin_summary),
      inv.live_rows,
      inv.negative_telemetry_rows,
      inv.fabricated_cost_rows
    ) AS actual_result,
    CASE
      WHEN inv.live_rows >= 1
       AND inv.negative_telemetry_rows = 0
       AND inv.fabricated_cost_rows = 0
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro06_invariant_scan inv
),

-- -----------------------------------------------------------------------------
-- SQL-RO-07: Correlated Subquery (Observations Above Same-Indicator Mean)
-- Correlates on indicator, age, sex and source; means are unweighted descriptive means.
-- -----------------------------------------------------------------------------
ro07_above_indicator_mean AS (
  SELECT
    gs.id,
    gi.indicator_code,
    gi.measurement_unit,
    gs.region_or_country,
    gs.reporting_year,
    gs.metric_value,
    (
      SELECT AVG(gs_in.metric_value)
      FROM public.gbv_statistics gs_in
      INNER JOIN public.verified_sources vs_in
        ON vs_in.id = gs_in.source_id
      WHERE gs_in.indicator_id = gs.indicator_id
         AND gs_in.age_group IS NOT DISTINCT FROM gs.age_group
         AND gs_in.sex_scope IS NOT DISTINCT FROM gs.sex_scope
         AND gs_in.source_id = gs.source_id
        AND gs_in.is_synthetic_data = false
        AND vs_in.is_synthetic_placeholder = false
        AND vs_in.verification_status = 'verified'
    ) AS same_indicator_mean
  FROM public.gbv_statistics gs
  INNER JOIN public.gbv_indicators gi
    ON gi.id = gs.indicator_id
  INNER JOIN public.verified_sources vs
    ON vs.id = gs.source_id
  WHERE gs.is_synthetic_data = false
    AND vs.is_synthetic_placeholder = false
    AND vs.verification_status = 'verified'
    AND gs.metric_value > (
      SELECT AVG(gs_in.metric_value)
      FROM public.gbv_statistics gs_in
      INNER JOIN public.verified_sources vs_in
        ON vs_in.id = gs_in.source_id
      WHERE gs_in.indicator_id = gs.indicator_id
         AND gs_in.age_group IS NOT DISTINCT FROM gs.age_group
         AND gs_in.sex_scope IS NOT DISTINCT FROM gs.sex_scope
         AND gs_in.source_id = gs.source_id
        AND gs_in.is_synthetic_data = false
        AND vs_in.is_synthetic_placeholder = false
        AND vs_in.verification_status = 'verified'
    )
),
ro07_check AS (
  SELECT
    7 AS seq,
    'SQL-RO-07'::TEXT AS test_id,
    'Correlated Subquery'::TEXT AS competency,
    'gbv_statistics, gbv_indicators, verified_sources'::TEXT AS tables_used,
    'Every returned row strictly exceeds its own indicator mean (0 invalid comparisons)'::TEXT AS expected_result,
    format(
      'above_mean_rows=%s, invalid_rows=%s',
      COUNT(*),
      COUNT(*) FILTER (WHERE metric_value <= same_indicator_mean)
    ) AS actual_result,
    CASE
      WHEN COUNT(*) FILTER (WHERE metric_value <= same_indicator_mean) = 0
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro07_above_indicator_mean
),

-- -----------------------------------------------------------------------------
-- SQL-RO-08: Multi-Stage Common Table Expressions (CTEs) — ETL Batch Audit
-- Uses: public.etl_logs, public.gbv_statistics, public.verified_sources
-- -----------------------------------------------------------------------------
ro08_etl_audit AS (
  SELECT
    el.id,
    el.pipeline_name,
    el.source_format,
    el.target_store,
    el.status,
    el.records_read,
    el.records_valid,
    el.records_loaded,
    el.records_rejected,
    (el.records_valid + el.records_rejected <= el.records_read
     AND el.records_loaded <= el.records_valid) AS counts_consistent
  FROM public.etl_logs el
),
ro08_verified_stats_lineage AS (
  SELECT
    gs.id AS stat_id,
    ea.pipeline_name,
    ea.counts_consistent,
    vs.verification_status,
    vs.is_synthetic_placeholder
  FROM public.gbv_statistics gs
  INNER JOIN ro08_etl_audit ea
    ON ea.id = gs.etl_log_id
  INNER JOIN public.verified_sources vs
    ON vs.id = gs.source_id
  WHERE gs.is_synthetic_data = false
),
ro08_check AS (
  SELECT
    8 AS seq,
    'SQL-RO-08'::TEXT AS test_id,
    'Common Table Expressions (Chained CTEs)'::TEXT AS competency,
    'etl_logs, gbv_statistics, verified_sources'::TEXT AS tables_used,
    '100% of verified stats trace to valid ETL runs with consistent counts'::TEXT AS expected_result,
    format(
      'verified_lineage_rows=%s, inconsistent_etl=%s, unverified_refs=%s',
      COUNT(*),
      COUNT(*) FILTER (WHERE counts_consistent = false),
      COUNT(*) FILTER (WHERE verification_status <> 'verified' OR is_synthetic_placeholder = true)
    ) AS actual_result,
    CASE
      WHEN COUNT(*) >= 1
       AND COUNT(*) FILTER (WHERE counts_consistent = false) = 0
       AND COUNT(*) FILTER (WHERE verification_status <> 'verified' OR is_synthetic_placeholder = true) = 0
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro08_verified_stats_lineage
),

-- -----------------------------------------------------------------------------
-- SQL-RO-09: NULL Handling (IS NULL, COALESCE Display, NULLS LAST, Missing != 0)
-- Uses: public.ai_usage, public.gbv_statistics
-- -----------------------------------------------------------------------------
ro09_null_audit AS (
  SELECT
    (SELECT COUNT(*) FROM public.gbv_statistics WHERE is_synthetic_data = false AND (age_group IS NULL OR sex_scope IS NULL)) AS gbv_optional_nulls,
    (SELECT COUNT(*) FROM public.ai_usage WHERE is_synthetic_data = false AND estimated_cost_usd IS NULL) AS live_ai_null_costs,
    (SELECT COUNT(*)
     FROM public.ai_usage
     WHERE (prompt_tokens IS NULL OR completion_tokens IS NULL OR thinking_tokens IS NULL)
       AND reconciled_total_tokens IS NOT NULL) AS coerced_null_tokens,
    (SELECT COALESCE(MIN(COALESCE(age_group, 'Demographic Breakdown Omitted')), 'None')
     FROM public.gbv_statistics
     WHERE is_synthetic_data = false) AS sample_coalesced_label,
    (SELECT COUNT(*)
     FROM (
       SELECT estimated_cost_usd
       FROM public.ai_usage
       WHERE is_synthetic_data = false
       ORDER BY estimated_cost_usd DESC NULLS LAST
       LIMIT 25
     ) sorted_costs) AS ordered_live_rows
),
ro09_check AS (
  SELECT
    9 AS seq,
    'SQL-RO-09'::TEXT AS test_id,
    'NULL Handling (IS NULL, COALESCE, NULLS LAST)'::TEXT AS competency,
    'gbv_statistics, ai_usage'::TEXT AS tables_used,
    'Missing token components never coerce reconciled_total_tokens to 0/non-null (coerced=0)'::TEXT AS expected_result,
    format(
      'gbv_optional_nulls=%s, live_null_costs=%s, coerced_null_tokens=%s, sample_label="%s"',
      na.gbv_optional_nulls,
      na.live_ai_null_costs,
      na.coerced_null_tokens,
      na.sample_coalesced_label
    ) AS actual_result,
    CASE
      WHEN na.ordered_live_rows >= 1
       AND na.coerced_null_tokens = 0
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro09_null_audit na
),

-- -----------------------------------------------------------------------------
-- SQL-RO-10: Window Functions (ROW_NUMBER, DENSE_RANK, AVG() OVER PARTITION BY)
-- Partitions strictly by indicator_id so incompatible units are never mixed.
-- -----------------------------------------------------------------------------
ro10_windowed_gbv AS (
  SELECT
    gs.indicator_id,
    gs.age_group, gs.sex_scope, gs.source_id,
    gi.indicator_code,
    gi.measurement_unit,
    gs.region_or_country,
    gs.reporting_year,
    gs.metric_value,
    ROW_NUMBER() OVER (
      PARTITION BY gs.indicator_id, gs.age_group, gs.sex_scope, gs.source_id
      ORDER BY gs.reporting_year DESC, gs.metric_value DESC, gs.id ASC
    ) AS recency_rank,
    DENSE_RANK() OVER (
      PARTITION BY gs.indicator_id, gs.age_group, gs.sex_scope, gs.source_id
      ORDER BY gs.metric_value DESC
    ) AS value_rank,
    ROUND(AVG(gs.metric_value) OVER (PARTITION BY gs.indicator_id, gs.age_group, gs.sex_scope, gs.source_id), 2) AS partition_avg
  FROM public.gbv_statistics gs
  INNER JOIN public.gbv_indicators gi
    ON gi.id = gs.indicator_id
  INNER JOIN public.verified_sources vs
    ON vs.id = gs.source_id
  WHERE gs.is_synthetic_data = false
    AND vs.is_synthetic_placeholder = false
    AND vs.verification_status = 'verified'
),
ro10_check AS (
  SELECT
    10 AS seq,
    'SQL-RO-10'::TEXT AS test_id,
    'Window Functions (ROW_NUMBER, DENSE_RANK, AVG OVER)'::TEXT AS competency,
    'gbv_statistics, gbv_indicators, verified_sources'::TEXT AS tables_used,
    'Per-indicator window ranking starts at 1; partition averages never mix measurement units'::TEXT AS expected_result,
    format(
      'windowed_rows=%s, top_ranked_partitions=%s, min_rank=%s',
      COUNT(*),
      COUNT(*) FILTER (WHERE recency_rank = 1),
      COALESCE(MIN(recency_rank), 0)
    ) AS actual_result,
    CASE
      WHEN COUNT(*) >= 1
       AND MIN(recency_rank) = 1
       AND COUNT(*) FILTER (WHERE recency_rank = 1) = COUNT(DISTINCT (indicator_id, age_group, sex_scope, source_id))
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro10_windowed_gbv
),

-- -----------------------------------------------------------------------------
-- SQL-RO-11: Index & Hardened RPC Catalog Inspection
-- Inspects pg_indexes & pg_proc across the 12 SafeStride tables + Migration 004.
-- Note: Live PostgreSQL EXPLAIN plan nodes are executed automatically inside
--       day7_sql_competency_transactional.sql (or via optional queries below).
-- -----------------------------------------------------------------------------
ro11_catalog AS (
  SELECT
    (SELECT COUNT(*) FROM pg_catalog.pg_tables WHERE schemaname = 'public' AND tablename IN (
      'user_profiles','emergency_contacts','sos_events','sos_notifications','pcos_logs',
      'verified_sources','gbv_indicators','etl_logs','gbv_statistics',
      'ai_model_pricing','ai_usage','ai_evaluations'
    )) AS safestride_table_count,
    (SELECT COUNT(*) FROM pg_catalog.pg_indexes WHERE schemaname = 'public' AND indexname IN (
      'idx_sos_events_user_triggered',
      'uq_sos_events_one_active_per_user',
      'idx_sos_notifications_user_sent',
      'uq_pcos_logs_user_date',
      'idx_verified_sources_domain_status',
      'idx_etl_logs_pipeline_started',
      'idx_gbv_statistics_region_year',
      'idx_ai_usage_synthetic_created_model',
      'uq_ai_usage_user_request_id',
      'idx_ai_evaluations_usage_evaluated'
    )) AS key_indexes_present,
    (SELECT COUNT(*) FROM pg_catalog.pg_proc p
     JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('fn_trigger_demo_sos', 'fn_transition_demo_sos_status', 'fn_record_ai_usage_and_evaluation', 'fn_get_my_ai_monitoring_records')
       AND p.prosecdef = true
    ) AS hardened_rpc_count
),
ro11_check AS (
  SELECT
    11 AS seq,
    'SQL-RO-11'::TEXT AS test_id,
    'Schema, Index & Hardened SECURITY DEFINER Catalog'::TEXT AS competency,
    'pg_tables, pg_indexes, pg_proc'::TEXT AS tables_used,
    '12 SafeStride tables, 10 key B-tree/partial indexes, and 4 SECURITY DEFINER RPCs verified'::TEXT AS expected_result,
    format(
      'tables=%s/12, key_indexes=%s/10, secdef_rpcs=%s/4',
      c.safestride_table_count,
      c.key_indexes_present,
      c.hardened_rpc_count
    ) AS actual_result,
    CASE
      WHEN c.safestride_table_count = 12
       AND c.key_indexes_present = 10
       AND c.hardened_rpc_count = 4
      THEN 'PASS'
      ELSE 'FAIL'
    END AS status
  FROM ro11_catalog c
),

all_checks AS (
  SELECT * FROM ro01_check
  UNION ALL SELECT * FROM ro02_check
  UNION ALL SELECT * FROM ro03_check
  UNION ALL SELECT * FROM ro04_check
  UNION ALL SELECT * FROM ro05_check
  UNION ALL SELECT * FROM ro06_check
  UNION ALL SELECT * FROM ro07_check
  UNION ALL SELECT * FROM ro08_check
  UNION ALL SELECT * FROM ro09_check
  UNION ALL SELECT * FROM ro10_check
  UNION ALL SELECT * FROM ro11_check
)
SELECT
  CASE WHEN GROUPING(seq) = 1 THEN 9999 ELSE seq END AS order_seq,
  CASE WHEN GROUPING(seq) = 1 THEN 'SUMMARY' ELSE test_id END AS test_id,
  CASE WHEN GROUPING(seq) = 1 THEN 'ALL_READONLY_COMPETENCIES' ELSE competency END AS competency,
  CASE WHEN GROUPING(seq) = 1 THEN 'public schema (verified + AI monitoring + catalog)' ELSE tables_used END AS tables_used,
  CASE
    WHEN GROUPING(seq) = 1 THEN 'All 11 non-mutating SQL competency checks PASS'
    ELSE expected_result
  END AS expected_result,
  CASE
    WHEN GROUPING(seq) = 1 THEN format(
      'Total=%s | PASS=%s | FAIL=%s',
      COUNT(*),
      COUNT(*) FILTER (WHERE status = 'PASS'),
      COUNT(*) FILTER (WHERE status = 'FAIL')
    )
    ELSE actual_result
  END AS actual_result,
  CASE
    WHEN GROUPING(seq) = 1 THEN
      CASE WHEN COUNT(*) FILTER (WHERE status = 'FAIL') = 0 THEN 'PASS' ELSE 'FAIL' END
    ELSE status
  END AS status
FROM all_checks
GROUP BY GROUPING SETS (
  (seq, test_id, competency, tables_used, expected_result, actual_result, status),
  ()
)
ORDER BY order_seq ASC;

-- =============================================================================
-- OPTIONAL STANDALONE EXPLAIN DIAGNOSTICS (Non-Mutating Query Plan Inspection)
-- Note: Kept commented so single-click execution above displays the single
-- consolidated PASS/FAIL table in Supabase SQL Editor. Highlight either statement
-- below to inspect raw PostgreSQL planner output on demand.
-- =============================================================================
-- EXPLAIN (ANALYZE false, COSTS true)
-- SELECT id, indicator_id, region_or_country, reporting_year, metric_value
-- FROM public.gbv_statistics
-- WHERE region_or_country = 'United Kingdom'
--   AND reporting_year >= 2020
-- ORDER BY reporting_year DESC;
--
-- EXPLAIN (ANALYZE false, COSTS true)
-- SELECT id, model_id, topic_category, reconciled_total_tokens, estimated_cost_usd
-- FROM public.ai_usage
-- WHERE is_synthetic_data = false
-- ORDER BY created_at DESC
-- LIMIT 25;
