import type {
  AiModelPricingRecord,
  AiPricingStatus,
  AssistantTokenUsage,
  TokenReconciliationStatus,
} from '../../types/safestride.js';

export interface ReconciledTokenMetrics {
  inputTokens: number | null;
  cachedInputTokens: number | null;
  outputTokens: number | null;
  thinkingTokens: number | null;
  apiReportedTotalTokens: number | null;
  reconciledTotalTokens: number | null;
  tokenReconciliationStatus: TokenReconciliationStatus;
  hasUnknownTokenUsage: boolean;
}

export interface CostEstimationResult {
  pricingId: string | null;
  pricingStatus: AiPricingStatus;
  estimatedCostUsd: number | null;
  formulaNote: string;
}

export const COST_FORMULA_DOCUMENTATION =
  'ROUND((((prompt_tokens - cached_prompt_tokens) * input_cost_per_1m_usd) + (cached_prompt_tokens * cached_input_cost_per_1m_usd) + (completion_tokens * output_cost_per_1m_usd) + (thinking_tokens * thinking_cost_per_1m_usd)) / 1,000,000, 6). Thinking tokens are billed separately once (never double-counted inside completion_tokens). Actual Google Cloud / Gemini billing may differ from estimates.';

/**
 * Reconciles provider-reported token counts following public.ai_usage constraints:
 * - Deterministic requests that never invoke Gemini have explicit 0 Gemini token usage.
 * - Invoked Gemini requests preserve actual usageMetadata and keep missing components NULL
 *   (never coerced to 0).
 * - reconciled_total_tokens is computed ONLY when prompt, completion, and thinking tokens
 *   are all non-null: prompt_tokens + completion_tokens + thinking_tokens (no double counting).
 */
export function reconcileTokenMetrics(params: {
  geminiInvoked: boolean;
  tokenUsage: AssistantTokenUsage;
}): ReconciledTokenMetrics {
  if (!params.geminiInvoked) {
    return {
      inputTokens: 0,
      cachedInputTokens: 0,
      outputTokens: 0,
      thinkingTokens: 0,
      apiReportedTotalTokens: 0,
      reconciledTotalTokens: 0,
      tokenReconciliationStatus: 'matched',
      hasUnknownTokenUsage: false,
    };
  }

  const inputTokens =
    typeof params.tokenUsage.inputTokens === 'number' &&
    params.tokenUsage.inputTokens >= 0
      ? params.tokenUsage.inputTokens
      : null;
  const cachedInputTokens =
    typeof params.tokenUsage.cachedInputTokens === 'number' &&
    params.tokenUsage.cachedInputTokens >= 0
      ? params.tokenUsage.cachedInputTokens
      : null;
  const outputTokens =
    typeof params.tokenUsage.outputTokens === 'number' &&
    params.tokenUsage.outputTokens >= 0
      ? params.tokenUsage.outputTokens
      : null;
  const thinkingTokens =
    typeof params.tokenUsage.thoughtsTokens === 'number' &&
    params.tokenUsage.thoughtsTokens >= 0
      ? params.tokenUsage.thoughtsTokens
      : null;
  const apiReportedTotalTokens =
    typeof params.tokenUsage.totalTokens === 'number' &&
    params.tokenUsage.totalTokens >= 0
      ? params.tokenUsage.totalTokens
      : null;

  let reconciledTotalTokens: number | null = null;
  if (
    inputTokens !== null &&
    outputTokens !== null &&
    thinkingTokens !== null
  ) {
    reconciledTotalTokens = inputTokens + outputTokens + thinkingTokens;
  }

  let tokenReconciliationStatus: TokenReconciliationStatus = 'unavailable';
  if (reconciledTotalTokens !== null && apiReportedTotalTokens !== null) {
    tokenReconciliationStatus =
      reconciledTotalTokens === apiReportedTotalTokens
        ? 'matched'
        : 'variance_noted';
  }

  const hasUnknownTokenUsage =
    inputTokens === null ||
    outputTokens === null ||
    apiReportedTotalTokens === null;

  return {
    inputTokens,
    cachedInputTokens,
    outputTokens,
    thinkingTokens,
    apiReportedTotalTokens,
    reconciledTotalTokens,
    tokenReconciliationStatus,
    hasUnknownTokenUsage,
  };
}

export function findApplicablePricingRecord(params: {
  modelId: string | null;
  timestampIso: string;
  isSyntheticData: boolean;
  pricingCatalog: readonly AiModelPricingRecord[];
}): AiModelPricingRecord | null {
  if (!params.modelId) return null;
  const ts = Date.parse(params.timestampIso);
  if (!Number.isFinite(ts)) return null;

  const matches = params.pricingCatalog.filter((row) => {
    if (row.model_id !== params.modelId) return false;
    // Real usage must NEVER use synthetic placeholder pricing
    if (!params.isSyntheticData && row.is_synthetic_placeholder) return false;

    const fromTs = Date.parse(row.effective_from);
    const untilTs = row.effective_until ? Date.parse(row.effective_until) : Infinity;
    if (!Number.isFinite(fromTs)) return false;
    return ts >= fromTs && ts < untilTs;
  });

  if (matches.length === 0) return null;
  matches.sort(
    (a, b) => Date.parse(b.effective_from) - Date.parse(a.effective_from)
  );
  return matches[0];
}

export function estimateUsageCost(params: {
  geminiInvoked: boolean;
  modelId: string | null;
  timestampIso: string;
  tokens: ReconciledTokenMetrics;
  pricingCatalog?: readonly AiModelPricingRecord[];
  isSyntheticData?: boolean;
  freeTierConfigured?: boolean;
  multiModelInvoked?: boolean;
}): CostEstimationResult {
  if (!params.geminiInvoked) {
    return {
      pricingId: null,
      pricingStatus: 'not_applicable_deterministic',
      estimatedCostUsd: 0,
      formulaNote: 'Deterministic handling invoked 0 Gemini calls ($0.00 Gemini expenditure).',
    };
  }

  if (params.multiModelInvoked) {
    return {
      pricingId: null,
      pricingStatus: 'pricing_unavailable',
      estimatedCostUsd: null,
      formulaNote:
        'Multiple models were invoked across attempts in this request; combined tokens cannot be reliably attributed solely to final model pricing.',
    };
  }

  const catalog = params.pricingCatalog ?? [];
  const isSynthetic = Boolean(params.isSyntheticData);
  const pricing = findApplicablePricingRecord({
    modelId: params.modelId,
    timestampIso: params.timestampIso,
    isSyntheticData: isSynthetic,
    pricingCatalog: catalog,
  });

  if (!pricing) {
    return {
      pricingId: null,
      pricingStatus: 'pricing_unavailable',
      estimatedCostUsd: null,
      formulaNote:
        'Verified model pricing is unavailable in ai_model_pricing; estimated cost remains NULL rather than hardcoded.',
    };
  }

  const { inputTokens, cachedInputTokens, outputTokens, thinkingTokens } =
    params.tokens;

  // Enforce public.ai_usage trigger rule: all 4 billable categories must be known, and cached <= prompt
  if (
    inputTokens === null ||
    cachedInputTokens === null ||
    outputTokens === null ||
    thinkingTokens === null ||
    cachedInputTokens > inputTokens
  ) {
    return {
      pricingId: pricing.id,
      pricingStatus: 'pricing_unavailable',
      estimatedCostUsd: null,
      formulaNote:
        'One or more provider token categories (input, cached input, output, or thinking) are unknown (NULL); cost cannot be reliably computed.',
    };
  }

  const uncachedInput = inputTokens - cachedInputTokens;
  const rawUsd =
    (uncachedInput * pricing.input_cost_per_1m_usd +
      cachedInputTokens * pricing.cached_input_cost_per_1m_usd +
      outputTokens * pricing.output_cost_per_1m_usd +
      thinkingTokens * pricing.thinking_cost_per_1m_usd) /
    1_000_000;

  const roundedUsd = Number(rawUsd.toFixed(6));

  const isZeroRate =
    pricing.input_cost_per_1m_usd === 0 &&
    pricing.cached_input_cost_per_1m_usd === 0 &&
    pricing.output_cost_per_1m_usd === 0 &&
    pricing.thinking_cost_per_1m_usd === 0;

  return {
    pricingId: pricing.id,
    pricingStatus: isZeroRate ? 'free_tier' : 'verified_pricing',
    estimatedCostUsd: roundedUsd,
    formulaNote: COST_FORMULA_DOCUMENTATION,
  };
}
