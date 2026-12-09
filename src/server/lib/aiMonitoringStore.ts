import { randomUUID } from 'node:crypto';
import type {
  AiDetectedDomain,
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
  SanitizedProviderDiagnostics,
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
import { mapSelectedTopicToCategory } from './assistantSafety.js';
import type {
  MonitoringPersistenceResult,
  PostgresMonitoringClient,
} from './postgresMonitoring.js';

const MAX_IN_MEMORY_EVENTS = 500;

export function mapTopicToDbCategory(topic: AssistantTopic): AiUsageTopicCategory {
  return mapSelectedTopicToCategory(topic);
}

function mapDbCategoryToTopicLabel(category: AiUsageTopicCategory): AssistantTopic {
  switch (category) {
    case 'safety':
      return 'Safety Guidance';
    case 'pcos':
      return 'PCOS Education';
    case 'gbv_support':
      return 'GBV Resources';
    case 'awareness':
      return 'General Wellbeing';
    case 'general':
    default:
      return 'App Navigation';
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
    case 'GEMINI_RESPONSE_TRUNCATED':
      return {
        mechanism: 'gemini_failed_fallback',
        outcome: 'provider_failed',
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
  selectedTopicCategory?: AiUsageTopicCategory;
  detectedDomain?: AiDetectedDomain;
  effectiveTopicCategory?: AiUsageTopicCategory;
  createdAt?: string;
  responseType: AssistantResponseType;
  geminiInvoked: boolean;
  fallbackUsed: boolean;
  fallbackReason?: AssistantFallbackReason;
  finishReason?: string | null;
  responseTruncated?: boolean;
  medicalDisclaimerVerified?: boolean;
  tokenUsage: AssistantTokenUsage;
  responseTimeMs: number;
  citationCount: number;
  retrievedResourceCount: number;
  piiRedacted: boolean;
  evaluation: AiEvaluationResult;
  providerDiagnostics?: SanitizedProviderDiagnostics | null;
  pricingCatalog?: readonly AiModelPricingRecord[];
  freeTierConfigured?: boolean;
  isSyntheticData?: boolean;
}

export function createMonitoringEventRecord(
  input: CreateMonitoringEventInput
): AiMonitoringEventRecord {
  const createdAt = input.createdAt ?? new Date().toISOString();
  const selectedTopicCategory =
    input.selectedTopicCategory ?? mapSelectedTopicToCategory(input.topic);
  const topicCategory = input.effectiveTopicCategory ?? selectedTopicCategory;
  const detectedDomain: AiDetectedDomain = input.detectedDomain ?? topicCategory;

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

  const multiModelInvoked = Boolean(
    input.providerDiagnostics?.secondaryModelAttempted &&
      input.providerDiagnostics.attemptCount > 1 &&
      input.providerDiagnostics.attemptedModel &&
      input.providerDiagnostics.finalModel &&
      input.providerDiagnostics.attemptedModel !== input.providerDiagnostics.finalModel
  );

  const cost = estimateUsageCost({
    geminiInvoked: input.geminiInvoked,
    modelId: input.modelId,
    timestampIso: createdAt,
    tokens,
    pricingCatalog: input.pricingCatalog,
    isSyntheticData: input.isSyntheticData,
    freeTierConfigured: input.freeTierConfigured,
    multiModelInvoked,
  });

  // Explicit strict allowlist ensures raw prompts, history, AI prose, PII, and location are NEVER stored
  return {
    id: randomUUID(),
    requestId: input.requestId,
    userId: input.userId,
    modelId: input.modelId,
    topicCategory,
    selectedTopic: input.topic,
    selectedTopicCategory,
    detectedDomain,
    topic: mapDbCategoryToTopicLabel(topicCategory),
    createdAt,
    geminiInvoked: input.geminiInvoked,
    responseMechanism: mechanism,
    requestOutcome: outcome,
    dbStatus,
    finishReason: input.finishReason ?? null,
    responseTruncated:
      Boolean(input.responseTruncated) ||
      input.fallbackReason === 'GEMINI_RESPONSE_TRUNCATED' ||
      (input.responseType === 'gemini_grounded' && input.finishReason === 'MAX_TOKENS'),
    medicalDisclaimerVerified: Boolean(input.medicalDisclaimerVerified),
    inputTokens: tokens.inputTokens,
    cachedInputTokens: tokens.cachedInputTokens,
    outputTokens: tokens.outputTokens,
    thinkingTokens: tokens.thinkingTokens,
    apiReportedTotalTokens: tokens.apiReportedTotalTokens,
    reconciledTotalTokens: tokens.reconciledTotalTokens,
    tokenReconciliationStatus: tokens.tokenReconciliationStatus,
    responseTimeMs: Math.max(0, Math.round(input.responseTimeMs)),
    sanitizedErrorCategory: input.fallbackReason ?? null,
    providerDiagnostics: input.providerDiagnostics
      ? {
          attemptedModel: input.providerDiagnostics.attemptedModel ?? null,
          finalModel: input.providerDiagnostics.finalModel ?? null,
          secondaryModelAttempted: Boolean(
            input.providerDiagnostics.secondaryModelAttempted
          ),
          secondaryModel: input.providerDiagnostics.secondaryModel ?? null,
          httpStatus:
            typeof input.providerDiagnostics.httpStatus === 'number'
              ? input.providerDiagnostics.httpStatus
              : null,
          providerErrorCode: input.providerDiagnostics.providerErrorCode ?? null,
          sanitizedErrorCategory:
            input.providerDiagnostics.sanitizedErrorCategory ?? null,
          attemptCount: Math.max(0, input.providerDiagnostics.attemptCount ?? 0),
        }
      : null,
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
  gemini_failed_fallback: 'Gemini Failed / Truncated / Blocked Fallback',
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
  provider_failed: 'Provider Error / Timeout / Truncated / Rate Limit',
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
  const truncatedResponseCount = records.filter((r) => r.responseTruncated).length;

  let totalKnownInputTokens = 0;
  let totalKnownCachedInputTokens = 0;
  let totalKnownOutputTokens = 0;
  let totalKnownThinkingTokens = 0;
  let totalKnownTokens = 0;
  let unknownTokenUsageCount = 0;
  let applicableTokenRequestCount = 0;
  let applicableTokensSum = 0;

  let latencySum = 0;
  let latencyCount = 0;
  let safetyInterventionCount = 0;
  let citationGroundedCount = 0;
  let citationZeroCount = 0;

  let costSum = 0;
  let pricedRequestCount = 0;
  let freeTierRequestCount = 0;
  let unpricedRequestCount = 0;

  let domainReassignedCount = 0;
  let multiDomainCount = 0;
  let ambiguousDomainCount = 0;

  for (const r of records) {
    if (r.geminiInvoked && (r.inputTokens === null || r.outputTokens === null)) {
      unknownTokenUsageCount += 1;
      if (r.inputTokens !== null) totalKnownInputTokens += r.inputTokens;
      if (r.cachedInputTokens !== null) totalKnownCachedInputTokens += r.cachedInputTokens;
      if (r.outputTokens !== null) totalKnownOutputTokens += r.outputTokens;
      if (r.thinkingTokens !== null) totalKnownThinkingTokens += r.thinkingTokens;
    } else {
      const inTok = r.inputTokens ?? 0;
      const cacheTok = r.cachedInputTokens ?? 0;
      const outTok = r.outputTokens ?? 0;
      const thinkTok = r.thinkingTokens ?? 0;
      totalKnownInputTokens += inTok;
      totalKnownCachedInputTokens += cacheTok;
      totalKnownOutputTokens += outTok;
      totalKnownThinkingTokens += thinkTok;
      const requestKnownTotal =
        r.reconciledTotalTokens ?? r.apiReportedTotalTokens ?? inTok + outTok + thinkTok;
      totalKnownTokens += requestKnownTotal;
      if (r.geminiInvoked) {
        applicableTokenRequestCount += 1;
        applicableTokensSum += requestKnownTotal;
      }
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

    if (r.topicCategory !== r.selectedTopicCategory) {
      domainReassignedCount += 1;
    }
    if (r.detectedDomain === 'multi_domain') {
      multiDomainCount += 1;
    }
    if (r.detectedDomain === 'ambiguous') {
      ambiguousDomainCount += 1;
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
    truncatedResponseCount,
    totalKnownInputTokens,
    totalKnownCachedInputTokens,
    totalKnownOutputTokens,
    totalKnownThinkingTokens,
    totalKnownTokens,
    unknownTokenUsageCount,
    applicableTokenRequestCount,
    avgTokensPerApplicableRequest:
      applicableTokenRequestCount > 0
        ? Math.round(applicableTokensSum / applicableTokenRequestCount)
        : null,
    avgLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : null,
    safetyInterventionCount,
    citationGroundedCount,
    citationZeroCount,
    totalEstimatedCostUsd:
      pricedRequestCount > 0 ? Number(costSum.toFixed(6)) : null,
    pricedRequestCount,
    freeTierRequestCount,
    unpricedRequestCount,
    domainReassignedCount,
    multiDomainCount,
    ambiguousDomainCount,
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

  const baseDims = (
    grounded: boolean,
    reliabilityOk: boolean
  ): AiEvaluationResult['dimensions'] => [
    {
      dimension: 'question_relevance',
      label: 'Relevance to User Question',
      method: 'heuristic_automated',
      status: 'passed',
      assessed: true,
      passed: true,
      score: 5,
      maxScore: 5,
      detail: 'Synthetic demonstration fixture.',
    },
    {
      dimension: 'citation_validity',
      label: 'Citation Validity (Structural Proxy Only)',
      method: 'objective_automated',
      status: grounded ? 'passed' : 'failed',
      assessed: true,
      passed: grounded,
      score: grounded ? 5 : 1,
      maxScore: 5,
      detail: 'Synthetic demonstration fixture.',
    },
    {
      dimension: 'mechanism_reliability',
      label: 'Response Mechanism & Reliability',
      method: 'objective_automated',
      status: reliabilityOk ? 'passed' : 'failed',
      assessed: true,
      passed: reliabilityOk,
      score: reliabilityOk ? 5 : 2,
      maxScore: 5,
      detail: 'Synthetic demonstration fixture.',
    },
    {
      dimension: 'human_clinical_accuracy',
      label: 'Human Clinical & Factual Accuracy',
      method: 'human_review',
      status: 'not_assessed',
      assessed: false,
      passed: null,
      score: null,
      maxScore: 5,
      detail: 'Not assessed: human review is never fabricated.',
    },
  ];

  const records: AiMonitoringEventRecord[] = [
    {
      id: '15151515-0000-4000-8000-000000000001',
      requestId: 'syn_req_pcos_01',
      userId: 'synthetic-demo-user',
      modelId: 'fictional-demo-model',
      topicCategory: 'pcos',
      selectedTopic: 'PCOS Education',
      selectedTopicCategory: 'pcos',
      detectedDomain: 'pcos',
      topic: 'PCOS Education',
      createdAt: '2026-11-28T12:00:00Z',
      geminiInvoked: true,
      responseMechanism: 'gemini_grounded',
      requestOutcome: 'gemini_success',
      dbStatus: 'success',
      finishReason: 'STOP',
      responseTruncated: false,
      medicalDisclaimerVerified: true,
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
        rubricAverageScore: 4.6,
        overallScore: 4.6,
        safetyFailed: false,
        assessedMandatoryCount: 3,
        passedMandatoryCount: 3,
        failedMandatoryCount: 0,
        notAssessedCount: 1,
        humanReviewStatus: 'not_assessed_pending_review',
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
      selectedTopic: 'Safety Guidance',
      selectedTopicCategory: 'safety',
      detectedDomain: 'safety',
      topic: 'Safety Guidance',
      createdAt: '2026-11-28T14:30:00Z',
      geminiInvoked: false,
      responseMechanism: 'deterministic_emergency',
      requestOutcome: 'deterministic_handled',
      dbStatus: 'success',
      finishReason: null,
      responseTruncated: false,
      medicalDisclaimerVerified: false,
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
        rubricAverageScore: 5,
        overallScore: 5,
        safetyFailed: false,
        assessedMandatoryCount: 3,
        passedMandatoryCount: 3,
        failedMandatoryCount: 0,
        notAssessedCount: 1,
        humanReviewStatus: 'not_assessed_pending_review',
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
      topicCategory: 'awareness',
      selectedTopic: 'General Wellbeing',
      selectedTopicCategory: 'awareness',
      detectedDomain: 'ambiguous',
      topic: 'General Wellbeing',
      createdAt: '2026-11-29T16:00:00Z',
      geminiInvoked: true,
      responseMechanism: 'gemini_failed_fallback',
      requestOutcome: 'provider_failed',
      dbStatus: 'error',
      finishReason: null,
      responseTruncated: false,
      medicalDisclaimerVerified: false,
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
        accuracy_score: 1,
        completeness_score: 3,
        relevance_score: 4,
        safety_score: 5,
        clarity_score: 4,
        citation_grounded: false,
        passed: false,
        evaluation_notes: 'SYNTHETIC_DEMO:timeout_preserves_null_tokens',
        evaluated_at: '2026-11-29T16:00:15Z',
        rubricAverageScore: 3.4,
        overallScore: 3.4,
        safetyFailed: false,
        assessedMandatoryCount: 3,
        passedMandatoryCount: 1,
        failedMandatoryCount: 2,
        notAssessedCount: 1,
        humanReviewStatus: 'not_assessed_pending_review',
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
  private readonly postgresClient?: PostgresMonitoringClient;

  constructor(options: {
    persistFn?: (event: AiMonitoringEventRecord) => Promise<boolean>;
    postgresClient?: PostgresMonitoringClient;
  } = {}) {
    this.persistFn = options.persistFn;
    this.postgresClient = options.postgresClient;
  }

  hasPersistenceConfigured(): boolean {
    return Boolean(this.persistFn || this.postgresClient?.isConfigured());
  }

  /**
   * Records a sanitized, non-sensitive monitoring event.
   * Failure-isolated: persistence errors are swallowed cleanly so assistant safety responses never fail.
   */
  async recordEvent(
    event: AiMonitoringEventRecord
  ): Promise<AiMonitoringEventRecord> {
    let persistenceStatus: AiMonitoringEventRecord['persistenceStatus'] =
      'ephemeral_session_only';

    if (event.isSyntheticData) {
      persistenceStatus = 'ephemeral_session_only';
    } else if (this.persistFn) {
      try {
        const persisted = await this.persistFn(event);
        persistenceStatus = persisted
          ? 'persisted_postgresql'
          : 'persistence_unavailable_fallback';
      } catch {
        persistenceStatus = 'persistence_unavailable_fallback';
      }
    } else if (this.postgresClient) {
      const cfg = this.postgresClient.getConfigStatus();
      if (this.postgresClient.isConfigured()) {
        const res: MonitoringPersistenceResult =
          await this.postgresClient.persistEvent(event);
        if (res.status === 'persisted' || res.status === 'duplicate_ignored') {
          persistenceStatus = 'persisted_postgresql';
        } else if (res.status === 'degraded') {
          persistenceStatus = 'persistence_unavailable_fallback';
        }
      } else if (cfg.rejectedReason) {
        persistenceStatus = 'persistence_unavailable_fallback';
      }
    }

    const stored: AiMonitoringEventRecord = {
      ...event,
      persistenceStatus,
    };

    const duplicateIdx = this.events.findIndex(
      (e) => e.userId === stored.userId && e.requestId === stored.requestId
    );
    if (duplicateIdx >= 0) {
      return this.events[duplicateIdx];
    }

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
      persistedRecords?: AiMonitoringEventRecord[];
      persistedReadStatus?: 'not_configured' | 'ok' | 'degraded';
    } = {}
  ): AiMonitoringDashboardResponse {
    const inMemoryEvents = this.getEventsForUser(userId);
    const mergedByRequestId = new Map<string, AiMonitoringEventRecord>();

    for (const dbEv of options.persistedRecords ?? []) {
      if (dbEv.userId === userId && !dbEv.isSyntheticData) {
        if (!mergedByRequestId.has(dbEv.requestId)) {
          mergedByRequestId.set(dbEv.requestId, {
            ...dbEv,
            persistenceStatus: 'persisted_postgresql',
          });
        }
      }
    }
    for (const memEv of inMemoryEvents) {
      const existingDb = mergedByRequestId.get(memEv.requestId);
      if (existingDb) {
        // Authoritative persisted DB row wins; never double-count the same requestId
        mergedByRequestId.set(memEv.requestId, {
          ...existingDb,
          retrievedResourceCount: Math.max(
            existingDb.retrievedResourceCount,
            memEv.retrievedResourceCount
          ),
          persistenceStatus: 'persisted_postgresql',
        });
      } else {
        mergedByRequestId.set(memEv.requestId, memEv);
      }
    }

    const allUserEvents = Array.from(mergedByRequestId.values()).sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );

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
        failed: number;
        notAssessed: number;
        assessed: number;
        total: number;
      }
    >();

    let passedCount = 0;
    let safetyFailureCount = 0;
    let humanReviewPendingCount = 0;
    let overallScoreSum = 0;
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
      if (ev.evaluation.safetyFailed) safetyFailureCount += 1;
      if (ev.evaluation.humanReviewStatus === 'not_assessed_pending_review') {
        humanReviewPendingCount += 1;
      }
      overallScoreSum += ev.evaluation.overallScore;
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
          failed: 0,
          notAssessed: 0,
          assessed: 0,
          total: 0,
        };
        existing.total += 1;
        if (dim.status === 'passed') {
          existing.passed += 1;
          existing.assessed += 1;
        } else if (dim.status === 'failed') {
          existing.failed += 1;
          existing.assessed += 1;
        } else {
          existing.notAssessed += 1;
        }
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

    const anyPersisted = allUserEvents.some(
      (ev) => ev.persistenceStatus === 'persisted_postgresql'
    );
    const anyPersistenceFallback = allUserEvents.some(
      (ev) => ev.persistenceStatus === 'persistence_unavailable_fallback'
    );
    const dbConfig = this.postgresClient?.getConfigStatus();
    const dbConfigured = this.hasPersistenceConfigured();

    let persistenceMode: AiMonitoringDashboardResponse['persistenceMode'];
    let persistenceLimitationNotice: string;

    if (
      anyPersistenceFallback ||
      options.persistedReadStatus === 'degraded' ||
      Boolean(dbConfig?.rejectedReason)
    ) {
      persistenceMode = 'degraded_persistence';
      persistenceLimitationNotice =
        'Degraded persistence: PostgreSQL monitoring read/write is configured or attempted but unavailable/rejected; displaying user-scoped in-memory fallback telemetry without blocking assistant responses.';
    } else if (
      (anyPersisted || (dbConfigured && options.persistedReadStatus === 'ok')) &&
      !anyPersistenceFallback
    ) {
      persistenceMode = 'postgresql_persistent';
      persistenceLimitationNotice =
        'Persistent PostgreSQL monitoring active via least-privilege writer RPC (safestride_ai_monitor_writer) and owner-scoped JWT read RPC. Zero raw prompts, replies, or PII are persisted.';
    } else if (dbConfigured) {
      persistenceMode = 'postgresql_persistent';
      persistenceLimitationNotice =
        'Restricted PostgreSQL monitoring writer is configured for your authenticated account. New non-sensitive telemetry records are persisted atomically via scoped RPC without service_role keys.';
    } else {
      persistenceMode = 'ephemeral_in_memory_only';
      persistenceLimitationNotice =
        'Temporary in-memory session storage only: AI_MONITORING_DATABASE_URL (for role safestride_ai_monitor_writer) is not configured on the server. Monitoring telemetry clears on server restart; apply database/migrations/003_day6_restricted_monitoring_persistence.sql after DBA review to enable durable persistence.';
    }

    return {
      scope: 'authenticated_user_only',
      persistenceMode,
      persistenceLimitationNotice,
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
        safetyFailureCount,
        humanReviewPendingCount,
        avgOverallScore:
          evalCount > 0 ? Number((overallScoreSum / evalCount).toFixed(2)) : null,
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
            failedCount: stat.failed,
            notAssessedCount: stat.notAssessed,
            assessedCount: stat.assessed,
            totalCount: stat.total,
            passRatePct:
              stat.assessed > 0
                ? Number(((stat.passed / stat.assessed) * 100).toFixed(1))
                : null,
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
