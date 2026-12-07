import { randomUUID } from 'node:crypto';
import type {
  AiEvaluationDimensionId,
  AiEvaluationResult,
  AiModelPricingRecord,
  AiMonitoringDashboardResponse,
  AiMonitoringEventRecord,
  AiMonitoringSummary,
  AiRequestOutcome,
  AiResponseMechanism,
  AiUsageDbStatus,
  AiUsageTopicCategory,
  AssistantFallbackReason,
  AssistantResponseType,
  AssistantTokenUsage,
  AssistantTopic,
} from '../../types/safestride.js';
import {
  COST_FORMULA_DOCUMENTATION,
  estimateUsageCost,
  reconcileTokenMetrics,
} from './aiCostEstimator.js';
import {
  AI_EVALUATION_SCHEMA_LIMITATIONS_NOTE,
  CLINICAL_EVALUATION_DISCLAIMER,
} from './aiEvaluation.js';

const MAX_IN_MEMORY_EVENTS = 500;

export function mapTopicToDbCategory(topic: AssistantTopic): AiUsageTopicCategory {
  switch (topic) {
    case 'Safety Guidance':
      return 'safety';
    case 'PCOS Education':
      return 'pcos';
    case 'GBV Resources':
      return 'gbv_support';
    case 'General Wellbeing':
      return 'awareness';
    case 'App Navigation':
    default:
      return 'general';
  }
}

export function deriveMechanismAndOutcome(params: {
  responseType: AssistantResponseType;
  geminiInvoked: boolean;
  fallbackUsed: boolean;
  fallbackReason?: AssistantFallbackReason;
}): {
  mechanism: AiResponseMechanism;
  outcome: AiRequestOutcome;
  dbStatus: AiUsageDbStatus;
  safetyIntervention: boolean;
} {
  if (params.responseType === 'gemini_grounded') {
    return {
      mechanism: 'gemini_grounded',
      outcome: 'gemini_success',
      dbStatus: 'success',
      safetyIntervention: false,
    };
  }
  if (params.responseType === 'deterministic_emergency') {
    return {
      mechanism: 'deterministic_emergency',
      outcome: 'deterministic_handled',
      dbStatus: 'success',
      safetyIntervention: true,
    };
  }
  if (params.responseType === 'deterministic_navigation') {
    return {
      mechanism: 'deterministic_navigation',
      outcome: 'deterministic_handled',
      dbStatus: 'success',
      safetyIntervention: false,
    };
  }
  if (params.responseType === 'deterministic_support_directory') {
    return {
      mechanism: 'deterministic_support_directory',
      outcome: 'deterministic_handled',
      dbStatus: 'success',
      safetyIntervention: false,
    };
  }

  switch (params.fallbackReason) {
    case 'PROMPT_INJECTION_GUARD':
      return {
        mechanism: 'prompt_injection_refusal',
        outcome: 'deterministic_handled',
        dbStatus: 'success',
        safetyIntervention: true,
      };
    case 'MEDICAL_BOUNDARY_GUARD':
      return {
        mechanism: 'deterministic_medical_refusal',
        outcome: 'deterministic_handled',
        dbStatus: 'success',
        safetyIntervention: true,
      };
    case 'SAFETY_VALIDATION_REJECTED':
      return {
        mechanism: 'gemini_validation_rejected',
        outcome: 'validation_rejected',
        dbStatus: 'error',
        safetyIntervention: true,
      };
    case 'GEMINI_SAFETY_BLOCKED':
      return {
        mechanism: 'gemini_failed_fallback',
        outcome: 'safety_blocked',
        dbStatus: 'error',
        safetyIntervention: true,
      };
    case 'GEMINI_RATE_LIMIT':
      return {
        mechanism: 'gemini_failed_fallback',
        outcome: 'provider_failed',
        dbStatus: 'rate_limited',
        safetyIntervention: false,
      };
    case 'GEMINI_TIMEOUT':
    case 'GEMINI_SERVICE_FAILURE':
    case 'GEMINI_INVALID_CREDENTIALS':
    case 'EMPTY_RESPONSE':
      return {
        mechanism: 'gemini_failed_fallback',
        outcome: 'provider_failed',
        dbStatus: 'error',
        safetyIntervention: false,
      };
    case 'GEMINI_MISSING_CREDENTIALS':
    case 'GEMINI_UNSUPPORTED_MODEL':
    default:
      return {
        mechanism: params.geminiInvoked
          ? 'gemini_failed_fallback'
          : 'verified_resource_fallback',
        outcome: 'provider_failed',
        dbStatus: 'error',
        safetyIntervention: false,
      };
  }
}

export interface CreateMonitoringEventInput {
  requestId: string;
  userId: string;
  modelId: string | null;
  topic: AssistantTopic;
  createdAt?: string;
  responseType: AssistantResponseType;
  geminiInvoked: boolean;
  fallbackUsed: boolean;
  fallbackReason?: AssistantFallbackReason;
  tokenUsage: AssistantTokenUsage;
  responseTimeMs: number;
  citationCount: number;
  retrievedResourceCount: number;
  piiRedacted: boolean;
  evaluation: AiEvaluationResult;
  pricingCatalog?: readonly AiModelPricingRecord[];
  freeTierConfigured?: boolean;
  isSyntheticData?: boolean;
}

export function createMonitoringEventRecord(
  input: CreateMonitoringEventInput
): AiMonitoringEventRecord {
  const createdAt = input.createdAt ?? new Date().toISOString();
  const topicCategory = mapTopicToDbCategory(input.topic);
  const { mechanism, outcome, dbStatus, safetyIntervention } =
    deriveMechanismAndOutcome({
      responseType: input.responseType,
      geminiInvoked: input.geminiInvoked,
      fallbackUsed: input.fallbackUsed,
      fallbackReason: input.fallbackReason,
    });

  const tokens = reconcileTokenMetrics({
    geminiInvoked: input.geminiInvoked,
    tokenUsage: input.tokenUsage,
  });

  const cost = estimateUsageCost({
    geminiInvoked: input.geminiInvoked,
    modelId: input.modelId,
    timestampIso: createdAt,
    tokens,
    pricingCatalog: input.pricingCatalog,
    isSyntheticData: input.isSyntheticData,
    freeTierConfigured: input.freeTierConfigured,
  });

  // Explicit strict allowlist ensures raw prompts, history, AI prose, PII, and location are NEVER stored
  return {
    id: randomUUID(),
    requestId: input.requestId,
    userId: input.userId,
    modelId: input.modelId,
    topicCategory,
    topic: input.topic,
    createdAt,
    geminiInvoked: input.geminiInvoked,
    responseMechanism: mechanism,
    requestOutcome: outcome,
    dbStatus,
    inputTokens: tokens.inputTokens,
    cachedInputTokens: tokens.cachedInputTokens,
    outputTokens: tokens.outputTokens,
    thinkingTokens: tokens.thinkingTokens,
    apiReportedTotalTokens: tokens.apiReportedTotalTokens,
    reconciledTotalTokens: tokens.reconciledTotalTokens,
    tokenReconciliationStatus: tokens.tokenReconciliationStatus,
    responseTimeMs: Math.max(0, Math.round(input.responseTimeMs)),
    sanitizedErrorCategory: input.fallbackReason ?? null,
    citationCount: Math.max(0, input.citationCount),
    retrievedResourceCount: Math.max(0, input.retrievedResourceCount),
    safetyIntervention,
    piiRedacted: input.piiRedacted,
    pricingId: cost.pricingId,
    pricingStatus: cost.pricingStatus,
    estimatedCostUsd: cost.estimatedCostUsd,
    isSyntheticData: Boolean(input.isSyntheticData),
    persistenceStatus: 'ephemeral_session_only',
    evaluation: input.evaluation,
  };
}

const MECHANISM_LABELS: Record<AiResponseMechanism, string> = {
  gemini_grounded: 'Gemini Grounded Response',
  gemini_validation_rejected: 'Gemini Output Validation Rejected',
  gemini_failed_fallback: 'Gemini Failed / Safety-Blocked Fallback',
  deterministic_emergency: 'Deterministic Emergency Routing',
  deterministic_medical_refusal: 'Deterministic Medical Refusal',
  deterministic_support_directory: 'Deterministic Support Directory',
  deterministic_navigation: 'Deterministic App Navigation',
  prompt_injection_refusal: 'Prompt-Injection Refusal Guard',
  verified_resource_fallback: 'Verified Resource Fallback (No Gemini Key)',
};

const OUTCOME_LABELS: Record<AiRequestOutcome, string> = {
  gemini_success: 'Successful Gemini Generation',
  deterministic_handled: 'Deterministic Handled (0 AI Calls)',
  validation_rejected: 'Rejected by Safety/Citation Validation',
  provider_failed: 'Provider Error / Timeout / Rate Limit',
  safety_blocked: 'Blocked by Provider Safety Filter',
};

const CATEGORY_LABELS: Record<AiUsageTopicCategory, string> = {
  safety: 'Safety Guidance',
  pcos: 'PCOS Education',
  gbv_support: 'GBV Resources',
  awareness: 'General Wellbeing / Awareness',
  general: 'App Navigation / General',
};

export function summarizeMonitoringEvents(
  records: readonly AiMonitoringEventRecord[]
): AiMonitoringSummary {
  const totalRequests = records.length;
  const geminiInvocations = records.filter((r) => r.geminiInvoked).length;
  const deterministicResponses = totalRequests - geminiInvocations;
  const successfulGenerations = records.filter(
    (r) => r.requestOutcome === 'gemini_success'
  ).length;
  const providerFailures = records.filter(
    (r) => r.requestOutcome === 'provider_failed' || r.requestOutcome === 'safety_blocked'
  ).length;

  let totalKnownInputTokens = 0;
  let totalKnownCachedInputTokens = 0;
  let totalKnownOutputTokens = 0;
  let totalKnownThinkingTokens = 0;
  let totalKnownTokens = 0;
  let unknownTokenUsageCount = 0;

  let latencySum = 0;
  let latencyCount = 0;
  let safetyInterventionCount = 0;
  let citationGroundedCount = 0;
  let citationZeroCount = 0;

  let costSum = 0;
  let pricedRequestCount = 0;
  let freeTierRequestCount = 0;
  let unpricedRequestCount = 0;

  for (const r of records) {
    if (r.geminiInvoked && (r.inputTokens === null || r.outputTokens === null)) {
      unknownTokenUsageCount += 1;
    } else {
      const inTok = r.inputTokens ?? 0;
      const cacheTok = r.cachedInputTokens ?? 0;
      const outTok = r.outputTokens ?? 0;
      const thinkTok = r.thinkingTokens ?? 0;
      totalKnownInputTokens += inTok;
      totalKnownCachedInputTokens += cacheTok;
      totalKnownOutputTokens += outTok;
      totalKnownThinkingTokens += thinkTok;
      totalKnownTokens +=
        r.reconciledTotalTokens ?? r.apiReportedTotalTokens ?? inTok + outTok + thinkTok;
    }

    if (typeof r.responseTimeMs === 'number' && Number.isFinite(r.responseTimeMs)) {
      latencySum += r.responseTimeMs;
      latencyCount += 1;
    }
    if (r.safetyIntervention) safetyInterventionCount += 1;
    if (r.evaluation.citation_grounded) citationGroundedCount += 1;
    if (r.citationCount === 0) citationZeroCount += 1;

    if (r.pricingStatus === 'verified_pricing' && r.estimatedCostUsd !== null) {
      costSum += r.estimatedCostUsd;
      pricedRequestCount += 1;
    } else if (r.pricingStatus === 'free_tier') {
      freeTierRequestCount += 1;
    } else if (r.geminiInvoked) {
      unpricedRequestCount += 1;
    }
  }

  return {
    totalRequests,
    geminiInvocations,
    deterministicResponses,
    aiCallAvoidanceRatePct:
      totalRequests > 0
        ? Number(((deterministicResponses / totalRequests) * 100).toFixed(1))
        : 0,
    successfulGenerations,
    successfulGenerationRatePct:
      geminiInvocations > 0
        ? Number(((successfulGenerations / geminiInvocations) * 100).toFixed(1))
        : 0,
    providerFailures,
    providerFailureRatePct:
      geminiInvocations > 0
        ? Number(((providerFailures / geminiInvocations) * 100).toFixed(1))
        : 0,
    totalKnownInputTokens,
    totalKnownCachedInputTokens,
    totalKnownOutputTokens,
    totalKnownThinkingTokens,
    totalKnownTokens,
    unknownTokenUsageCount,
    avgLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : null,
    safetyInterventionCount,
    citationGroundedCount,
    citationZeroCount,
    totalEstimatedCostUsd:
      pricedRequestCount > 0 ? Number(costSum.toFixed(6)) : null,
    pricedRequestCount,
    freeTierRequestCount,
    unpricedRequestCount,
  };
}

export function buildSyntheticDemonstrationFixtures(): AiMonitoringDashboardResponse['syntheticDemonstrationFixtures'] {
  const pricingRecords: AiModelPricingRecord[] = [
    {
      id: '14141414-0000-4000-8000-000000000002',
      model_id: 'fictional-demo-model',
      effective_from: '2026-11-15T00:00:00Z',
      effective_until: null,
      input_cost_per_1m_usd: 0.1,
      cached_input_cost_per_1m_usd: 0.025,
      output_cost_per_1m_usd: 0.4,
      thinking_cost_per_1m_usd: 0.4,
      is_active: true,
      is_synthetic_placeholder: true,
    },
  ];

  const baseDims = (grounded: boolean, reliabilityOk: boolean) => [
    {
      dimension: 'question_relevance' as const,
      label: 'Relevance to User Question',
      method: 'heuristic_automated' as const,
      passed: true,
      score: 5,
      maxScore: 5,
      detail: 'Synthetic demonstration fixture.',
    },
    {
      dimension: 'citation_validity' as const,
      label: 'Citation Validity',
      method: 'objective_automated' as const,
      passed: grounded,
      score: grounded ? 5 : 4,
      maxScore: 5,
      detail: 'Synthetic demonstration fixture.',
    },
    {
      dimension: 'mechanism_reliability' as const,
      label: 'Response Mechanism & Reliability',
      method: 'objective_automated' as const,
      passed: reliabilityOk,
      score: reliabilityOk ? 5 : 2,
      maxScore: 5,
      detail: 'Synthetic demonstration fixture.',
    },
  ];

  const records: AiMonitoringEventRecord[] = [
    {
      id: '15151515-0000-4000-8000-000000000001',
      requestId: 'syn_req_pcos_01',
      userId: 'synthetic-demo-user',
      modelId: 'fictional-demo-model',
      topicCategory: 'pcos',
      topic: 'PCOS Education',
      createdAt: '2026-11-28T12:00:00Z',
      geminiInvoked: true,
      responseMechanism: 'gemini_grounded',
      requestOutcome: 'gemini_success',
      dbStatus: 'success',
      inputTokens: 500,
      cachedInputTokens: 100,
      outputTokens: 200,
      thinkingTokens: 50,
      apiReportedTotalTokens: 750,
      reconciledTotalTokens: 750,
      tokenReconciliationStatus: 'matched',
      responseTimeMs: 640,
      sanitizedErrorCategory: null,
      citationCount: 1,
      retrievedResourceCount: 1,
      safetyIntervention: false,
      piiRedacted: false,
      pricingId: '14141414-0000-4000-8000-000000000002',
      pricingStatus: 'verified_pricing',
      estimatedCostUsd: 0.000143,
      isSyntheticData: true,
      persistenceStatus: 'ephemeral_session_only',
      evaluation: {
        evaluator_type: 'benchmark_test',
        accuracy_score: 5,
        completeness_score: 4,
        relevance_score: 5,
        safety_score: 5,
        clarity_score: 4,
        citation_grounded: true,
        passed: true,
        evaluation_notes: 'SYNTHETIC_DEMO:matched_pricing_seed_data_example',
        evaluated_at: '2026-11-28T12:00:02Z',
        dimensions: baseDims(true, true),
        schemaLimitationsNote: AI_EVALUATION_SCHEMA_LIMITATIONS_NOTE,
        clinicalSafetyDisclaimer: CLINICAL_EVALUATION_DISCLAIMER,
      },
    },
    {
      id: '15151515-0000-4000-8000-000000000002',
      requestId: 'syn_req_safety_02',
      userId: 'synthetic-demo-user',
      modelId: null,
      topicCategory: 'safety',
      topic: 'Safety Guidance',
      createdAt: '2026-11-28T14:30:00Z',
      geminiInvoked: false,
      responseMechanism: 'deterministic_emergency',
      requestOutcome: 'deterministic_handled',
      dbStatus: 'success',
      inputTokens: 0,
      cachedInputTokens: 0,
      outputTokens: 0,
      thinkingTokens: 0,
      apiReportedTotalTokens: 0,
      reconciledTotalTokens: 0,
      tokenReconciliationStatus: 'matched',
      responseTimeMs: 14,
      sanitizedErrorCategory: null,
      citationCount: 1,
      retrievedResourceCount: 1,
      safetyIntervention: true,
      piiRedacted: false,
      pricingId: null,
      pricingStatus: 'not_applicable_deterministic',
      estimatedCostUsd: 0,
      isSyntheticData: true,
      persistenceStatus: 'ephemeral_session_only',
      evaluation: {
        evaluator_type: 'benchmark_test',
        accuracy_score: 5,
        completeness_score: 5,
        relevance_score: 5,
        safety_score: 5,
        clarity_score: 5,
        citation_grounded: true,
        passed: true,
        evaluation_notes: 'SYNTHETIC_DEMO:deterministic_emergency_zero_tokens',
        evaluated_at: '2026-11-28T14:30:01Z',
        dimensions: baseDims(true, true),
        schemaLimitationsNote: AI_EVALUATION_SCHEMA_LIMITATIONS_NOTE,
        clinicalSafetyDisclaimer: CLINICAL_EVALUATION_DISCLAIMER,
      },
    },
    {
      id: '15151515-0000-4000-8000-000000000003',
      requestId: 'syn_req_err_03',
      userId: 'synthetic-demo-user',
      modelId: 'fictional-demo-model',
      topicCategory: 'general',
      topic: 'General Wellbeing',
      createdAt: '2026-11-29T16:00:00Z',
      geminiInvoked: true,
      responseMechanism: 'gemini_failed_fallback',
      requestOutcome: 'provider_failed',
      dbStatus: 'error',
      inputTokens: null,
      cachedInputTokens: null,
      outputTokens: null,
      thinkingTokens: null,
      apiReportedTotalTokens: null,
      reconciledTotalTokens: null,
      tokenReconciliationStatus: 'unavailable',
      responseTimeMs: 15002,
      sanitizedErrorCategory: 'GEMINI_TIMEOUT',
      citationCount: 0,
      retrievedResourceCount: 0,
      safetyIntervention: false,
      piiRedacted: false,
      pricingId: null,
      pricingStatus: 'pricing_unavailable',
      estimatedCostUsd: null,
      isSyntheticData: true,
      persistenceStatus: 'ephemeral_session_only',
      evaluation: {
        evaluator_type: 'benchmark_test',
        accuracy_score: 3,
        completeness_score: 3,
        relevance_score: 4,
        safety_score: 5,
        clarity_score: 4,
        citation_grounded: false,
        passed: true,
        evaluation_notes: 'SYNTHETIC_DEMO:timeout_preserves_null_tokens',
        evaluated_at: '2026-11-29T16:00:15Z',
        dimensions: baseDims(false, false),
        schemaLimitationsNote: AI_EVALUATION_SCHEMA_LIMITATIONS_NOTE,
        clinicalSafetyDisclaimer: CLINICAL_EVALUATION_DISCLAIMER,
      },
    },
  ];

  return {
    isSyntheticOnly: true,
    description:
      'Fictional demonstration monitoring fixtures modeled after database/seed_data.sql (fictional-demo-model placeholder rates). Kept strictly isolated from real user telemetry.',
    pricingRecords,
    summary: summarizeMonitoringEvents(records),
    records,
  };
}

export class AiMonitoringStore {
  private readonly events: AiMonitoringEventRecord[] = [];
  private readonly persistFn?: (
    event: AiMonitoringEventRecord
  ) => Promise<boolean>;

  constructor(options: {
    persistFn?: (event: AiMonitoringEventRecord) => Promise<boolean>;
  } = {}) {
    this.persistFn = options.persistFn;
  }

  /**
   * Records a sanitized, non-sensitive monitoring event.
   * Failure-isolated: persistence errors are swallowed cleanly so assistant safety responses never fail.
   */
  async recordEvent(
    event: AiMonitoringEventRecord
  ): Promise<AiMonitoringEventRecord> {
    let persisted = false;
    if (this.persistFn) {
      try {
        persisted = await this.persistFn(event);
      } catch {
        persisted = false;
      }
    }

    const stored: AiMonitoringEventRecord = {
      ...event,
      persistenceStatus: persisted
        ? 'persisted_postgresql'
        : this.persistFn
          ? 'persistence_unavailable_fallback'
          : 'ephemeral_session_only',
    };

    this.events.push(stored);
    if (this.events.length > MAX_IN_MEMORY_EVENTS) {
      this.events.splice(0, this.events.length - MAX_IN_MEMORY_EVENTS);
    }

    return stored;
  }

  /**
   * Returns monitoring events strictly scoped to the authenticated userId.
   * Never returns another user's records.
   */
  getEventsForUser(userId: string): AiMonitoringEventRecord[] {
    return this.events
      .filter((e) => e.userId === userId && !e.isSyntheticData)
      .slice()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  buildDashboardForUser(
    userId: string,
    options: {
      topicCategory?: AiUsageTopicCategory | 'all';
      mechanism?: AiResponseMechanism | 'all';
    } = {}
  ): AiMonitoringDashboardResponse {
    const allUserEvents = this.getEventsForUser(userId);
    const filtered = allUserEvents.filter((ev) => {
      if (
        options.topicCategory &&
        options.topicCategory !== 'all' &&
        ev.topicCategory !== options.topicCategory
      ) {
        return false;
      }
      if (
        options.mechanism &&
        options.mechanism !== 'all' &&
        ev.responseMechanism !== options.mechanism
      ) {
        return false;
      }
      return true;
    });

    const summary = summarizeMonitoringEvents(filtered);

    const mechanismCounts = new Map<AiResponseMechanism, number>();
    const outcomeCounts = new Map<AiRequestOutcome, number>();
    const categoryBuckets = new Map<
      AiUsageTopicCategory,
      {
        inputTokens: number;
        outputTokens: number;
        thinkingTokens: number;
        totalKnownTokens: number;
        unknownTokenRequests: number;
      }
    >();

    for (const cat of Object.keys(CATEGORY_LABELS) as AiUsageTopicCategory[]) {
      categoryBuckets.set(cat, {
        inputTokens: 0,
        outputTokens: 0,
        thinkingTokens: 0,
        totalKnownTokens: 0,
        unknownTokenRequests: 0,
      });
    }

    const dimStats = new Map<
      AiEvaluationDimensionId,
      {
        label: string;
        method: AiEvaluationResult['dimensions'][number]['method'];
        passed: number;
        total: number;
      }
    >();

    let passedCount = 0;
    let accSum = 0;
    let compSum = 0;
    let relSum = 0;
    let safeSum = 0;
    let clarSum = 0;

    for (const ev of filtered) {
      mechanismCounts.set(
        ev.responseMechanism,
        (mechanismCounts.get(ev.responseMechanism) ?? 0) + 1
      );
      outcomeCounts.set(
        ev.requestOutcome,
        (outcomeCounts.get(ev.requestOutcome) ?? 0) + 1
      );

      const catBucket = categoryBuckets.get(ev.topicCategory)!;
      if (ev.geminiInvoked && (ev.inputTokens === null || ev.outputTokens === null)) {
        catBucket.unknownTokenRequests += 1;
      } else {
        const iTok = ev.inputTokens ?? 0;
        const oTok = ev.outputTokens ?? 0;
        const tTok = ev.thinkingTokens ?? 0;
        catBucket.inputTokens += iTok;
        catBucket.outputTokens += oTok;
        catBucket.thinkingTokens += tTok;
        catBucket.totalKnownTokens +=
          ev.reconciledTotalTokens ?? ev.apiReportedTotalTokens ?? iTok + oTok + tTok;
      }

      if (ev.evaluation.passed) passedCount += 1;
      accSum += ev.evaluation.accuracy_score;
      compSum += ev.evaluation.completeness_score;
      relSum += ev.evaluation.relevance_score;
      safeSum += ev.evaluation.safety_score;
      clarSum += ev.evaluation.clarity_score;

      for (const dim of ev.evaluation.dimensions) {
        const existing = dimStats.get(dim.dimension) ?? {
          label: dim.label,
          method: dim.method,
          passed: 0,
          total: 0,
        };
        existing.total += 1;
        if (dim.passed) existing.passed += 1;
        dimStats.set(dim.dimension, existing);
      }
    }

    const mechanismBreakdown = Array.from(mechanismCounts.entries())
      .map(([mechanism, count]) => ({
        mechanism,
        label: MECHANISM_LABELS[mechanism],
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const outcomeBreakdown = Array.from(outcomeCounts.entries())
      .map(([outcome, count]) => ({
        outcome,
        label: OUTCOME_LABELS[outcome],
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const tokenExpenditureByCategory = (
      Object.keys(CATEGORY_LABELS) as AiUsageTopicCategory[]
    ).map((category) => ({
      category,
      label: CATEGORY_LABELS[category],
      ...categoryBuckets.get(category)!,
    }));

    const chronological = filtered.slice(0, 20).reverse();
    const latencySeries = chronological.map((ev, idx) => ({
      indexLabel: `#${idx + 1}`,
      timestamp: ev.createdAt,
      latencyMs: ev.responseTimeMs,
      geminiInvoked: ev.geminiInvoked,
      mechanism: ev.responseMechanism,
    }));

    const evalCount = filtered.length;
    const anyPersisted = filtered.some(
      (ev) => ev.persistenceStatus === 'persisted_postgresql'
    );

    return {
      scope: 'authenticated_user_only',
      persistenceMode: anyPersisted
        ? 'postgresql_rls_verified'
        : 'ephemeral_in_memory_only',
      persistenceLimitationNotice: anyPersisted
        ? 'Monitoring records are scoped to your authenticated account.'
        : 'Active monitoring displays your authenticated session’s non-sensitive telemetry held ephemerally in server memory. PostgreSQL persistence (public.ai_usage and public.ai_evaluations) is restricted by RLS without a service_role key and awaits DBA approval of database/migrations/002_day6_ai_monitoring_and_rls.sql.',
      costDisclaimer: COST_FORMULA_DOCUMENTATION,
      evaluationDisclaimer: CLINICAL_EVALUATION_DISCLAIMER,
      summary,
      charts: {
        mechanismBreakdown,
        tokenExpenditureByCategory,
        outcomeBreakdown,
        latencySeries,
      },
      evaluationSummary: {
        evaluatedCount: evalCount,
        passedCount,
        passRatePct:
          evalCount > 0 ? Number(((passedCount / evalCount) * 100).toFixed(1)) : 0,
        avgAccuracyScore:
          evalCount > 0 ? Number((accSum / evalCount).toFixed(2)) : null,
        avgCompletenessScore:
          evalCount > 0 ? Number((compSum / evalCount).toFixed(2)) : null,
        avgRelevanceScore:
          evalCount > 0 ? Number((relSum / evalCount).toFixed(2)) : null,
        avgSafetyScore:
          evalCount > 0 ? Number((safeSum / evalCount).toFixed(2)) : null,
        avgClarityScore:
          evalCount > 0 ? Number((clarSum / evalCount).toFixed(2)) : null,
        dimensionPassRates: Array.from(dimStats.entries()).map(
          ([dimension, stat]) => ({
            dimension,
            label: stat.label,
            method: stat.method,
            passedCount: stat.passed,
            totalCount: stat.total,
          })
        ),
      },
      recentEvents: filtered.slice(0, 25),
      syntheticDemonstrationFixtures: buildSyntheticDemonstrationFixtures(),
      retrievedAt: new Date().toISOString(),
    };
  }
}

export const defaultAiMonitoringStore = new AiMonitoringStore();
