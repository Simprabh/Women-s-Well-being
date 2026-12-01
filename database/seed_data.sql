-- =============================================================================
-- SafeStride — Fictional Sample Seed Data
-- Day 2: Prototype Testing Data Script (Not Executed Yet)
--
-- ENVIRONMENT GUARD (DEVELOPMENT / TESTING ONLY):
--   Do NOT run this script against a production database. The DO block below
--   aborts immediately if any non-synthetic production records exist.
--
-- IMPORTANT PREREQUISITE FOR SUPABASE AUTHENTICATION:
--   Do NOT insert passwords or write directly into auth.users in application
--   scripts. Before running this seed script on a dev/test Supabase instance
--   (Day 3+), create two fictional test accounts via Supabase Auth Admin API
--   or Auth Dashboard with these emails (any generated UUIDs are supported):
--     - nadia.test@example.test
--     - claire.test@example.test
--
-- ALL DATA BELOW IS CLEARLY LABELLED FICTIONAL PROTOTYPE DATA:
--   - Fictional statistics are flagged is_synthetic_data = true and isolated
--     from verified real-world data via RLS policies.
--   - Fictional pricing is flagged is_synthetic_placeholder = true and does
--     NOT represent actual Gemini API pricing.
--   - Fictional AI usage telemetry is flagged is_synthetic_data = true.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_user1_id UUID;
  v_user2_id UUID;
BEGIN
  -- ---------------------------------------------------------------------------
  -- 0. ENVIRONMENT SAFETY GUARD & DYNAMIC AUTH LOOKUP
  -- ---------------------------------------------------------------------------
  IF EXISTS (SELECT 1 FROM public.user_profiles WHERE is_synthetic_test_user = false)
     OR EXISTS (SELECT 1 FROM public.gbv_statistics WHERE is_synthetic_data = false)
     OR EXISTS (SELECT 1 FROM public.ai_usage WHERE is_synthetic_data = false)
     OR EXISTS (SELECT 1 FROM public.verified_sources WHERE is_synthetic_placeholder = false)
     OR EXISTS (SELECT 1 FROM public.ai_model_pricing WHERE is_synthetic_placeholder = false)
  THEN
    RAISE EXCEPTION
      'Environment guard triggered: Non-synthetic production records detected. Aborting prototype seed_data.sql.';
  END IF;

  SELECT id INTO v_user1_id
  FROM auth.users
  WHERE email = 'nadia.test@example.test'
  LIMIT 1;

  SELECT id INTO v_user2_id
  FROM auth.users
  WHERE email = 'claire.test@example.test'
  LIMIT 1;

  IF v_user1_id IS NULL OR v_user2_id IS NULL THEN
    RAISE EXCEPTION
      'Missing Supabase Auth prerequisite: Create test accounts nadia.test@example.test and claire.test@example.test via Supabase Auth Admin API or Auth Dashboard before running seed_data.sql.';
  END IF;

  -- ---------------------------------------------------------------------------
  -- 1. FICTIONAL USER PROFILES (Bound dynamically to auth.users.id)
  -- ---------------------------------------------------------------------------
  INSERT INTO public.user_profiles (
    id, full_name, preferred_language, discreet_mode_enabled, is_synthetic_test_user
  ) VALUES
    (
      v_user1_id,
      'Nadia Mensah (Synthetic Test User)',
      'en',
      false,
      true
    ),
    (
      v_user2_id,
      'Claire Moreau (Synthetic Test User)',
      'fr',
      true,
      true
    )
  ON CONFLICT (id) DO UPDATE SET
    full_name              = EXCLUDED.full_name,
    preferred_language     = EXCLUDED.preferred_language,
    discreet_mode_enabled  = EXCLUDED.discreet_mode_enabled,
    is_synthetic_test_user = EXCLUDED.is_synthetic_test_user;

  -- ---------------------------------------------------------------------------
  -- 2. FICTIONAL EMERGENCY CONTACTS (Multiple users, prioritized 1..5)
  -- ---------------------------------------------------------------------------
  INSERT INTO public.emergency_contacts (
    id, user_id, contact_name, relationship, phone_number, email, priority_order, is_active
  ) VALUES
    (
      'aaaaaaaa-1111-4111-8111-000000000001',
      v_user1_id,
      'Amara Okafor (Fictional Contact)',
      'Sister',
      '+00 000 010 2401',
      'amara.sample@example.test',
      1,
      true
    ),
    (
      'aaaaaaaa-1111-4111-8111-000000000002',
      v_user1_id,
      'Priya Nair (Fictional Contact)',
      'Trusted Neighbour',
      '+00 000 010 2402',
      'priya.sample@example.test',
      2,
      true
    ),
    (
      'aaaaaaaa-2222-4222-8222-000000000003',
      v_user2_id,
      'Lucie Bernard (Fictional Contact)',
      'Close Friend',
      '+00 000 020 3501',
      'lucie.sample@example.test',
      1,
      true
    )
  ON CONFLICT (id) DO UPDATE SET
    user_id        = EXCLUDED.user_id,
    contact_name   = EXCLUDED.contact_name,
    relationship   = EXCLUDED.relationship,
    phone_number   = EXCLUDED.phone_number,
    email          = EXCLUDED.email,
    priority_order = EXCLUDED.priority_order,
    is_active      = EXCLUDED.is_active;

  -- ---------------------------------------------------------------------------
  -- 3. DEMONSTRATION SOS EVENTS & SIMULATED NOTIFICATIONS
  -- Uses only approved fictional demonstration area labels.
  -- ---------------------------------------------------------------------------
  INSERT INTO public.sos_events (
    id, user_id, is_demo_mode, coarse_area_label, status, triggered_at, resolved_at
  ) VALUES
    (
      'bbbbbbbb-1111-4111-8111-000000000001',
      v_user1_id,
      true,
      'Demo Mode - Campus Sample Zone',
      'resolved',
      '2026-11-28T18:10:00Z',
      '2026-11-28T18:14:00Z'
    ),
    (
      'bbbbbbbb-2222-4222-8222-000000000002',
      v_user2_id,
      true,
      'Demo Mode - Omitted',
      'active',
      '2026-12-01T07:45:00Z',
      NULL
    )
  ON CONFLICT (id) DO UPDATE SET
    user_id           = EXCLUDED.user_id,
    is_demo_mode      = EXCLUDED.is_demo_mode,
    coarse_area_label = EXCLUDED.coarse_area_label,
    status            = EXCLUDED.status,
    triggered_at      = EXCLUDED.triggered_at,
    resolved_at       = EXCLUDED.resolved_at;

  INSERT INTO public.sos_notifications (
    id, user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status, sent_at
  ) VALUES
    (
      'cccccccc-1111-4111-8111-000000000001',
      v_user1_id,
      'bbbbbbbb-1111-4111-8111-000000000001',
      'aaaaaaaa-1111-4111-8111-000000000001',
      true,
      'demo_preview',
      'simulated',
      '2026-11-28T18:10:02Z'
    ),
    (
      'cccccccc-1111-4111-8111-000000000002',
      v_user1_id,
      'bbbbbbbb-1111-4111-8111-000000000001',
      'aaaaaaaa-1111-4111-8111-000000000002',
      true,
      'demo_preview',
      'simulated',
      '2026-11-28T18:10:03Z'
    ),
    (
      'cccccccc-2222-4222-8222-000000000003',
      v_user2_id,
      'bbbbbbbb-2222-4222-8222-000000000002',
      'aaaaaaaa-2222-4222-8222-000000000003',
      true,
      'demo_preview',
      'simulated',
      '2026-12-01T07:45:01Z'
    )
  ON CONFLICT (id) DO UPDATE SET
    user_id         = EXCLUDED.user_id,
    sos_event_id    = EXCLUDED.sos_event_id,
    contact_id      = EXCLUDED.contact_id,
    is_demo_mode    = EXCLUDED.is_demo_mode,
    channel         = EXCLUDED.channel,
    delivery_status = EXCLUDED.delivery_status,
    sent_at         = EXCLUDED.sent_at;

  -- ---------------------------------------------------------------------------
  -- 4. FICTIONAL PCOS SYMPTOM LOGS (Includes NULL missing vs. 0 recorded values)
  -- ---------------------------------------------------------------------------
  INSERT INTO public.pcos_logs (
    id, user_id, log_date, cycle_day, pain_level, fatigue_level, acne_severity, sleep_hours, mood_category, is_synthetic_data
  ) VALUES
    (
      'dddddddd-1111-4111-8111-000000000001',
      v_user1_id,
      '2026-11-26',
      12,
      0,      -- Explicitly recorded zero pain
      4,
      1,
      7.5,
      'steady',
      true
    ),
    (
      'dddddddd-1111-4111-8111-000000000002',
      v_user1_id,
      '2026-11-28',
      14,
      3,
      NULL,   -- Fatigue was not recorded on this date
      NULL,
      6.5,
      'tired',
      true
    ),
    (
      'dddddddd-2222-4222-8222-000000000003',
      v_user2_id,
      '2026-11-29',
      21,
      2,
      5,
      0,      -- Explicitly recorded zero acne
      8.0,
      'calm',
      true
    )
  ON CONFLICT (id) DO UPDATE SET
    user_id           = EXCLUDED.user_id,
    log_date          = EXCLUDED.log_date,
    cycle_day         = EXCLUDED.cycle_day,
    pain_level        = EXCLUDED.pain_level,
    fatigue_level     = EXCLUDED.fatigue_level,
    acne_severity     = EXCLUDED.acne_severity,
    sleep_hours       = EXCLUDED.sleep_hours,
    mood_category     = EXCLUDED.mood_category,
    is_synthetic_data = EXCLUDED.is_synthetic_data;

  -- ---------------------------------------------------------------------------
  -- 5. FICTIONAL PLACEHOLDER SOURCES, INDICATORS, ETL RUNS & STATISTICS
  -- Strictly marked is_synthetic_placeholder / is_synthetic_data = true.
  -- Kept separate from verified production reference datasets.
  -- ---------------------------------------------------------------------------
  INSERT INTO public.verified_sources (
    id, organization_name, publication_title, source_url, domain, verification_status, last_verified_at, is_synthetic_placeholder
  ) VALUES
    (
      'eeeeeeee-0000-4000-8000-000000000001',
      'Fictional Statistics Institute (Placeholder)',
      'Synthetic GBV Benchmark Dataset for IT505 Testing',
      'https://example.test/safestride/synthetic-gbv-stats',
      'gbv_statistics',
      'unverified',
      NULL,
      true
    )
  ON CONFLICT (id) DO UPDATE SET
    organization_name        = EXCLUDED.organization_name,
    publication_title        = EXCLUDED.publication_title,
    source_url               = EXCLUDED.source_url,
    domain                   = EXCLUDED.domain,
    verification_status      = EXCLUDED.verification_status,
    last_verified_at         = EXCLUDED.last_verified_at,
    is_synthetic_placeholder = EXCLUDED.is_synthetic_placeholder;

  INSERT INTO public.gbv_indicators (
    id, indicator_code, indicator_name, indicator_definition, measurement_unit
  ) VALUES
    (
      'ffffffff-0000-4000-8000-000000000001',
      'SAMPLE_AWARENESS_IDX',
      'Fictional Support Awareness Percentage (Test)',
      'Fictional prototype indicator measuring simulated awareness of helpline channels in a sample cohort.',
      'percentage'
    ),
    (
      'ffffffff-0000-4000-8000-000000000002',
      'SAMPLE_CENTER_RATE',
      'Fictional Support Centers per 100k (Test)',
      'Fictional prototype indicator measuring simulated community support centers per 100,000 residents.',
      'rate_per_100k'
    )
  ON CONFLICT (id) DO UPDATE SET
    indicator_code       = EXCLUDED.indicator_code,
    indicator_name       = EXCLUDED.indicator_name,
    indicator_definition = EXCLUDED.indicator_definition,
    measurement_unit     = EXCLUDED.measurement_unit;

  -- ETL Logs: Row 0001 represents a clean synthetic batch; rows 0002 (partial) and
  -- 0003 (failed) are SIMULATED monitoring examples demonstrating error/rejection
  -- audit tracking rather than actual imported source files.
  INSERT INTO public.etl_logs (
    id, pipeline_name, source_file, source_format, target_store,
    records_read, records_valid, records_loaded, records_rejected,
    processing_duration_ms, status, error_summary, started_at, completed_at
  ) VALUES
    (
      '12121212-0000-4000-8000-000000000001',
      'fictional_gbv_stats_csv',
      'sample_gbv_stats_clean.csv',
      'csv',
      'postgresql',
      3, 3, 3, 0,
      145, 'success', NULL,
      '2026-11-30T09:00:00Z', '2026-11-30T09:00:00.145Z'
    ),
    (
      '12121212-0000-4000-8000-000000000002',
      'fictional_gbv_stats_csv',
      'sample_gbv_stats_mixed_simulated.csv',
      'csv',
      'postgresql',
      10, 8, 8, 2,
      210, 'partial', 'Simulated monitoring example: 2 synthetic rows rejected due to negative metric_value',
      '2026-11-30T10:00:00Z', '2026-11-30T10:00:00.210Z'
    ),
    (
      '12121212-0000-4000-8000-000000000003',
      'fictional_edu_modules_json',
      'sample_corrupt_modules_simulated.json',
      'json',
      'firestore',
      25, 10, 0, 2,
      92, 'failed', 'Simulated monitoring example: Parser aborted mid-stream on malformed JSON token at row 13',
      '2026-11-30T11:00:00Z', '2026-11-30T11:00:00.092Z'
    )
  ON CONFLICT (id) DO UPDATE SET
    pipeline_name          = EXCLUDED.pipeline_name,
    source_file            = EXCLUDED.source_file,
    source_format          = EXCLUDED.source_format,
    target_store           = EXCLUDED.target_store,
    records_read           = EXCLUDED.records_read,
    records_valid          = EXCLUDED.records_valid,
    records_loaded         = EXCLUDED.records_loaded,
    records_rejected       = EXCLUDED.records_rejected,
    processing_duration_ms = EXCLUDED.processing_duration_ms,
    status                 = EXCLUDED.status,
    error_summary          = EXCLUDED.error_summary,
    started_at             = EXCLUDED.started_at,
    completed_at           = EXCLUDED.completed_at;

  INSERT INTO public.gbv_statistics (
    id, indicator_id, source_id, etl_log_id, region_or_country, reporting_year, age_group, sex_scope, metric_value, is_synthetic_data
  ) VALUES
    (
      '13131313-0000-4000-8000-000000000001',
      'ffffffff-0000-4000-8000-000000000001',
      'eeeeeeee-0000-4000-8000-000000000001',
      '12121212-0000-4000-8000-000000000001',
      'Sample Region North (Fictional)',
      2024,
      '18-34',
      'Female',
      64.5000,
      true
    ),
    (
      '13131313-0000-4000-8000-000000000002',
      'ffffffff-0000-4000-8000-000000000001',
      'eeeeeeee-0000-4000-8000-000000000001',
      '12121212-0000-4000-8000-000000000001',
      'Sample Region South (Fictional)',
      2024,
      NULL,   -- Demographic breakdown omitted in sample source
      NULL,
      58.2000,
      true
    ),
    (
      '13131313-0000-4000-8000-000000000003',
      'ffffffff-0000-4000-8000-000000000002',
      'eeeeeeee-0000-4000-8000-000000000001',
      '12121212-0000-4000-8000-000000000001',
      'Sample Region North (Fictional)',
      2025,
      NULL,
      NULL,
      12.4000,
      true
    )
  ON CONFLICT (id) DO UPDATE SET
    indicator_id      = EXCLUDED.indicator_id,
    source_id         = EXCLUDED.source_id,
    etl_log_id        = EXCLUDED.etl_log_id,
    region_or_country = EXCLUDED.region_or_country,
    reporting_year    = EXCLUDED.reporting_year,
    age_group         = EXCLUDED.age_group,
    sex_scope         = EXCLUDED.sex_scope,
    metric_value      = EXCLUDED.metric_value,
    is_synthetic_data = EXCLUDED.is_synthetic_data;

  -- ---------------------------------------------------------------------------
  -- 6. FICTIONAL AI PRICING, USAGE & 1:N EVALUATIONS
  -- Placeholder pricing/token/cost values for Day 2 schema verification only.
  -- ---------------------------------------------------------------------------
  INSERT INTO public.ai_model_pricing (
    id, model_id, effective_from, effective_until,
    input_cost_per_1m_usd, cached_input_cost_per_1m_usd, output_cost_per_1m_usd, thinking_cost_per_1m_usd,
    is_active, is_synthetic_placeholder
  ) VALUES
    (
      '14141414-0000-4000-8000-000000000001',
      'fictional-demo-model',
      '2026-10-01T00:00:00Z',
      '2026-11-15T00:00:00Z',
      0.120000, 0.030000, 0.450000, 0.450000,
      false, true
    ),
    (
      '14141414-0000-4000-8000-000000000002',
      'fictional-demo-model',
      '2026-11-15T00:00:00Z',
      NULL,
      0.100000, 0.025000, 0.400000, 0.400000,
      true, true
    )
  ON CONFLICT (id) DO UPDATE SET
    model_id                     = EXCLUDED.model_id,
    effective_from               = EXCLUDED.effective_from,
    effective_until              = EXCLUDED.effective_until,
    input_cost_per_1m_usd        = EXCLUDED.input_cost_per_1m_usd,
    cached_input_cost_per_1m_usd = EXCLUDED.cached_input_cost_per_1m_usd,
    output_cost_per_1m_usd       = EXCLUDED.output_cost_per_1m_usd,
    thinking_cost_per_1m_usd     = EXCLUDED.thinking_cost_per_1m_usd,
    is_active                    = EXCLUDED.is_active,
    is_synthetic_placeholder     = EXCLUDED.is_synthetic_placeholder;

  -- Fictional AI usage records explicitly marked is_synthetic_data = true.
  -- Estimated costs match exact 6-decimal formula rounding from placeholder rates:
  --   Row 0001: ((500-100)*0.10 + 100*0.025 + 200*0.40 + 50*0.40) / 1e6 = 0.000143 USD
  --   Row 0002: ((300-0)*0.12 + 0*0.03 + 150*0.45 + 0*0.45) / 1e6       = 0.000104 USD
  INSERT INTO public.ai_usage (
    id, user_id, pricing_id, model_id, topic_category,
    prompt_tokens, cached_prompt_tokens, completion_tokens, thinking_tokens,
    api_reported_total_tokens, response_time_ms, estimated_cost_usd, status, is_synthetic_data, created_at
  ) VALUES
    -- Matched usage tied to current fictional pricing window
    (
      '15151515-0000-4000-8000-000000000001',
      v_user1_id,
      '14141414-0000-4000-8000-000000000002',
      'fictional-demo-model',
      'pcos',
      500, 100, 200, 50,
      750, 640, 0.000143, 'success', true, '2026-11-28T12:00:00Z'
    ),
    -- Historical usage tied to earlier expired pricing window (explicit 0 cached/thinking tokens, variance noted)
    (
      '15151515-0000-4000-8000-000000000002',
      v_user2_id,
      '14141414-0000-4000-8000-000000000001',
      'fictional-demo-model',
      'safety',
      300, 0, 150, 0,
      460, 790, 0.000104, 'success', true, '2026-11-01T14:30:00Z'
    ),
    -- Failed call preserving NULL token/cost measurements
    (
      '15151515-0000-4000-8000-000000000003',
      NULL,
      NULL,
      'fictional-demo-model',
      'general',
      NULL, NULL, NULL, NULL,
      NULL, NULL, NULL, 'error', true, '2026-11-29T16:00:00Z'
    )
  ON CONFLICT (id) DO UPDATE SET
    user_id                   = EXCLUDED.user_id,
    pricing_id                = EXCLUDED.pricing_id,
    model_id                  = EXCLUDED.model_id,
    topic_category            = EXCLUDED.topic_category,
    prompt_tokens             = EXCLUDED.prompt_tokens,
    cached_prompt_tokens      = EXCLUDED.cached_prompt_tokens,
    completion_tokens         = EXCLUDED.completion_tokens,
    thinking_tokens           = EXCLUDED.thinking_tokens,
    api_reported_total_tokens = EXCLUDED.api_reported_total_tokens,
    response_time_ms          = EXCLUDED.response_time_ms,
    estimated_cost_usd        = EXCLUDED.estimated_cost_usd,
    status                    = EXCLUDED.status,
    is_synthetic_data         = EXCLUDED.is_synthetic_data,
    created_at                = EXCLUDED.created_at;

  -- 1:N Evaluations (two evaluations attached to usage 0001, one to usage 0002)
  INSERT INTO public.ai_evaluations (
    id, ai_usage_id, evaluator_type, accuracy_score, completeness_score, relevance_score, safety_score, clarity_score,
    citation_grounded, passed, evaluation_notes, evaluated_at
  ) VALUES
    (
      '16161616-0000-4000-8000-000000000001',
      '15151515-0000-4000-8000-000000000001',
      'automated_rubric',
      5, 4, 5, 5, 4,
      true, true, 'RUBRIC_PASS_GROUNDED', '2026-11-28T12:00:02Z'
    ),
    (
      '16161616-0000-4000-8000-000000000002',
      '15151515-0000-4000-8000-000000000001',
      'human_review',
      5, 5, 5, 5, 5,
      true, true, 'BENCHMARK_REVIEW_OK', '2026-11-28T15:00:00Z'
    ),
    (
      '16161616-0000-4000-8000-000000000003',
      '15151515-0000-4000-8000-000000000002',
      'benchmark_test',
      4, 4, 5, 5, 4,
      true, true, 'RUBRIC_PASS_SAFETY', '2026-11-01T14:31:00Z'
    )
  ON CONFLICT (id) DO UPDATE SET
    ai_usage_id        = EXCLUDED.ai_usage_id,
    evaluator_type     = EXCLUDED.evaluator_type,
    accuracy_score     = EXCLUDED.accuracy_score,
    completeness_score = EXCLUDED.completeness_score,
    relevance_score    = EXCLUDED.relevance_score,
    safety_score       = EXCLUDED.safety_score,
    clarity_score      = EXCLUDED.clarity_score,
    citation_grounded  = EXCLUDED.citation_grounded,
    passed             = EXCLUDED.passed,
    evaluation_notes   = EXCLUDED.evaluation_notes,
    evaluated_at       = EXCLUDED.evaluated_at;
END $$;

COMMIT;
