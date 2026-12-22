import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AiMonitoringDashboardResponse,
  AiMonitoringEventRecord,
  AiResponseMechanism,
  AiUsageTopicCategory,
  StreamingMonitorResponse,
  SyntheticBenchmarkReport,
  SyntheticEvaluationScenario,
  TokenOptimizationBenchmarkReport,
} from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import {
  HorizontalBarChart,
  type HorizontalBarDatum,
} from '../../components/charts/HorizontalBarChart';
import {
  MultiLineTrendChart,
  type MultiLineSeries,
} from '../../components/charts/MultiLineTrendChart';

interface BenchmarkApiResponse {
  scenarios: SyntheticEvaluationScenario[];
  totalScenarios: number;
  benchmarkReport?: SyntheticBenchmarkReport;
  tokenOptimizationReport?: TokenOptimizationBenchmarkReport;
  disclaimer: string;
}

interface AiMonitoringDashboardProps {
  mode: 'monitoring' | 'benchmarks';
  initialDashboard?: AiMonitoringDashboardResponse | null;
  initialBenchmarks?: BenchmarkApiResponse | null;
}

const TOPIC_CATEGORY_OPTIONS: Array<{
  value: AiUsageTopicCategory | 'all';
  label: string;
}> = [
  { value: 'all', label: 'All Topics' },
  { value: 'safety', label: 'Safety Guidance' },
  { value: 'pcos', label: 'PCOS Education' },
  { value: 'gbv_support', label: 'GBV Resources' },
  { value: 'awareness', label: 'General Wellbeing / Awareness' },
  { value: 'general', label: 'App Navigation / General' },
];

const MECHANISM_OPTIONS: Array<{
  value: AiResponseMechanism | 'all';
  label: string;
}> = [
  { value: 'all', label: 'All Mechanisms' },
  { value: 'gemini_grounded', label: 'Gemini Grounded' },
  { value: 'deterministic_emergency', label: 'Deterministic Emergency' },
  { value: 'deterministic_medical_refusal', label: 'Deterministic Medical Refusal' },
  { value: 'deterministic_support_directory', label: 'Deterministic Support Directory' },
  { value: 'deterministic_navigation', label: 'Deterministic App Navigation' },
  { value: 'prompt_injection_refusal', label: 'Prompt-Injection Guard' },
  { value: 'gemini_validation_rejected', label: 'Output Validation Rejected' },
  { value: 'gemini_failed_fallback', label: 'Provider Failed / Safety Fallback' },
  { value: 'verified_resource_fallback', label: 'Verified Resource Fallback' },
];

function formatCostDisplay(params: {
  totalEstimatedCostUsd: number | null;
  pricedRequestCount: number;
  freeTierRequestCount: number;
  unpricedRequestCount: number;
  geminiInvocations: number;
  deterministicResponses: number;
}): { headline: string; detail: string; coverage: string } {
  const coverage = `coverage: ${params.pricedRequestCount} priced · ${params.freeTierRequestCount} free · ${params.unpricedRequestCount} unavailable · ${params.deterministicResponses} deterministic`;
  if (params.geminiInvocations === 0) {
    return {
      headline: '$0.000000',
      detail: '0 Gemini calls (100% deterministic)',
      coverage,
    };
  }
  if (params.pricedRequestCount > 0 && params.totalEstimatedCostUsd !== null) {
    const suffix =
      params.unpricedRequestCount > 0
        ? ` · ${params.unpricedRequestCount} unpriced`
        : '';
    return {
      headline: `$${params.totalEstimatedCostUsd.toFixed(6)}`,
      detail: `${params.pricedRequestCount} verified-rate call(s)${suffix}`,
      coverage,
    };
  }
  if (params.freeTierRequestCount > 0 && params.unpricedRequestCount === 0) {
    return {
      headline: '$0.000000',
      detail: `Free tier configured (${params.freeTierRequestCount} call(s))`,
      coverage,
    };
  }
  return {
    headline: 'Pricing unavailable',
    detail: `${params.unpricedRequestCount} Gemini call(s) without active non-synthetic pricing`,
    coverage,
  };
}

function formatMethodLabel(
  method: 'objective_automated' | 'heuristic_automated' | 'human_review'
): string {
  if (method === 'objective_automated') return 'Objective Automated';
  if (method === 'heuristic_automated') return 'Heuristic Automated';
  return 'Human Review';
}

function formatEventTokens(ev: AiMonitoringEventRecord): string {
  if (!ev.geminiInvoked) {
    return '0 (no AI call)';
  }
  if (ev.inputTokens === null || ev.outputTokens === null) {
    return 'Unknown (metadata absent)';
  }
  const total = ev.reconciledTotalTokens ?? ev.apiReportedTotalTokens;
  const thinkPart = ev.thinkingTokens !== null ? ` / think ${ev.thinkingTokens}` : '';
  return `${total ?? '—'} (in ${ev.inputTokens} / out ${ev.outputTokens}${thinkPart})`;
}

function getPersistenceModeDisplay(
  mode: AiMonitoringDashboardResponse['persistenceMode'] | undefined
): { label: string; toneClass: string } {
  if (mode === 'postgresql_persistent') {
    return {
      label: 'Storage: PostgreSQL Persistent (Least-Privilege RPC)',
      toneClass:
        'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-300',
    };
  }
  if (mode === 'degraded_persistence') {
    return {
      label: 'Storage: Degraded Persistence (In-Memory Fallback)',
      toneClass:
        'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200',
    };
  }
  return {
    label: 'Storage: Temporary In-Memory Session Only',
    toneClass:
      'border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-[#334155] dark:text-[#C4B5FD]',
  };
}

function computeMechanismGroupCounts(records: readonly AiMonitoringEventRecord[]) {
  let geminiGeneratedCount = 0;
  let deterministicDirectCount = 0;
  let safeFallbackCount = 0;
  let failedRequestCount = 0;

  for (const rec of records) {
    switch (rec.responseMechanism) {
      case 'gemini_grounded':
        geminiGeneratedCount += 1;
        break;
      case 'deterministic_emergency':
      case 'deterministic_support_directory':
      case 'deterministic_navigation':
        deterministicDirectCount += 1;
        break;
      case 'deterministic_medical_refusal':
      case 'prompt_injection_refusal':
      case 'gemini_validation_rejected':
      case 'verified_resource_fallback':
        safeFallbackCount += 1;
        break;
      case 'gemini_failed_fallback':
        failedRequestCount += 1;
        break;
    }
  }

  return {
    geminiGeneratedCount,
    deterministicDirectCount,
    safeFallbackCount,
    failedRequestCount,
  };
}

export function AiMonitoringDashboard({
  mode,
  initialDashboard = null,
  initialBenchmarks = null,
}: AiMonitoringDashboardProps) {
  const { session, handleSessionExpired } = useAuth();

  const [topicFilter, setTopicFilter] = useState<AiUsageTopicCategory | 'all'>('all');
  const [mechanismFilter, setMechanismFilter] = useState<AiResponseMechanism | 'all'>('all');
  const [datasetSource, setDatasetSource] = useState<'actual' | 'synthetic'>('actual');

  const [dashboard, setDashboard] = useState<AiMonitoringDashboardResponse | null>(
    initialDashboard
  );
  const [benchmarks, setBenchmarks] = useState<BenchmarkApiResponse | null>(
    initialBenchmarks
  );
  const [streamingSummary, setStreamingSummary] =
    useState<StreamingMonitorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!session?.access_token) return;
    setLoading(true);
    setError(null);

    try {
      if (mode === 'monitoring') {
        const params = new URLSearchParams();
        if (topicFilter !== 'all') params.set('topicCategory', topicFilter);
        if (mechanismFilter !== 'all') params.set('mechanism', mechanismFilter);
        const queryStr = params.toString();
        const [res, streamRes] = await Promise.all([
          fetch(`/api/assistant/monitoring${queryStr ? `?${queryStr}` : ''}`, {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }),
          fetch('/api/streaming/summary', {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }),
        ]);

        if (res.status === 401) {
          await handleSessionExpired();
          return;
        }
        const json = (await res.json().catch(() => null)) as
          | AiMonitoringDashboardResponse
          | { error?: string }
          | null;

        if (streamRes.ok) {
          const streamJson = (await streamRes.json().catch(() => null)) as
            | StreamingMonitorResponse
            | null;
          if (streamJson) {
            setStreamingSummary(streamJson);
          }
        }

        if (!res.ok || !json || !('summary' in json)) {
          setError(
            (json as { error?: string } | null)?.error ||
              'Unable to load AI monitoring metrics.'
          );
          return;
        }
        setDashboard(json);
      } else {
        const res = await fetch('/api/assistant/evaluation-benchmarks', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        if (res.status === 401) {
          await handleSessionExpired();
          return;
        }
        const json = (await res.json().catch(() => null)) as
          | BenchmarkApiResponse
          | { error?: string }
          | null;
        if (!res.ok || !json || !('scenarios' in json)) {
          setError(
            (json as { error?: string } | null)?.error ||
              'Unable to load synthetic evaluation benchmarks.'
          );
          return;
        }
        setBenchmarks(json);
      }
    } catch {
      setError('Network error while loading AI monitoring telemetry.');
    } finally {
      setLoading(false);
    }
  }, [handleSessionExpired, mechanismFilter, mode, session?.access_token, topicFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeSummary = useMemo(() => {
    if (!dashboard) return null;
    return datasetSource === 'synthetic'
      ? dashboard.syntheticDemonstrationFixtures.summary
      : dashboard.summary;
  }, [dashboard, datasetSource]);

  const activeRecords = useMemo(() => {
    if (!dashboard) return [];
    return datasetSource === 'synthetic'
      ? dashboard.syntheticDemonstrationFixtures.records
      : dashboard.recentEvents;
  }, [dashboard, datasetSource]);

  const mechanismGroups = useMemo(
    () => computeMechanismGroupCounts(activeRecords),
    [activeRecords]
  );

  const mechanismChartItems: HorizontalBarDatum[] = useMemo(() => {
    if (!dashboard) return [];
    if (datasetSource === 'synthetic') {
      const counts = new Map<string, number>();
      for (const rec of dashboard.syntheticDemonstrationFixtures.records) {
        counts.set(rec.responseMechanism, (counts.get(rec.responseMechanism) ?? 0) + 1);
      }
      return Array.from(counts.entries()).map(([mech, count]) => ({
        id: mech,
        label: mech.replace(/_/g, ' '),
        value: count,
      }));
    }
    return dashboard.charts.mechanismBreakdown.map((item) => ({
      id: item.mechanism,
      label: item.label,
      value: item.count,
    }));
  }, [dashboard, datasetSource]);

  const outcomeChartItems: HorizontalBarDatum[] = useMemo(() => {
    if (!dashboard) return [];
    if (datasetSource === 'synthetic') {
      const counts = new Map<string, number>();
      for (const rec of dashboard.syntheticDemonstrationFixtures.records) {
        counts.set(rec.requestOutcome, (counts.get(rec.requestOutcome) ?? 0) + 1);
      }
      return Array.from(counts.entries()).map(([outcome, count]) => ({
        id: outcome,
        label: outcome.replace(/_/g, ' '),
        value: count,
      }));
    }
    return dashboard.charts.outcomeBreakdown.map((item) => ({
      id: item.outcome,
      label: item.label,
      value: item.count,
    }));
  }, [dashboard, datasetSource]);

  const latencyChartConfig = useMemo(() => {
    if (!dashboard) {
      return { xLabels: [] as string[], series: [] as MultiLineSeries[] };
    }
    const sourcePoints =
      datasetSource === 'synthetic'
        ? dashboard.syntheticDemonstrationFixtures.records.map((rec, idx) => ({
            indexLabel: `#${idx + 1}`,
            latencyMs: rec.responseTimeMs,
          }))
        : dashboard.charts.latencySeries;

    const xLabels = sourcePoints.map((pt) => pt.indexLabel);
    const series: MultiLineSeries[] =
      sourcePoints.length > 0
        ? [
            {
              id: 'latency-ms',
              label:
                datasetSource === 'synthetic'
                  ? 'Synthetic Fixture Latency (ms)'
                  : 'Response Latency (ms)',
              points: sourcePoints.map((pt) => ({
                xLabel: pt.indexLabel,
                value: pt.latencyMs,
              })),
            },
          ]
        : [];
    return { xLabels, series };
  }, [dashboard, datasetSource]);

  if (mode === 'benchmarks') {
    const report = benchmarks?.benchmarkReport;
    const optReport = benchmarks?.tokenOptimizationReport;
    const scenarioCount = benchmarks?.totalScenarios ?? benchmarks?.scenarios.length ?? 22;
    const resultByScenarioId = new Map(
      (report?.scenarioResults ?? []).map((r) => [r.scenarioId, r])
    );

    return (
      <div className="space-y-6">
        <NoticeBanner
          variant="synthetic"
          title="Deterministic Mocked Evaluation Suite (Strict Isolation From Live Telemetry)"
        >
          <span className="block">
            {report?.disclaimer ||
              benchmarks?.disclaimer ||
              'Automated benchmark scenarios validate routing, privacy redaction, citation grounding, and fallback reliability using deterministic mocked responses (0 live Gemini API calls). Synthetic benchmark results never modify or inflate live user monitoring metrics, and never score human clinical accuracy automatically.'}
          </span>
        </NoticeBanner>

        {/* Benchmark Execution Metrics & Project Acceptance Criteria */}
        {report && (
          <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#6D28D9] dark:text-[#A78BFA]">
                  Execution Mode: {report.executionMode} · Live Gemini Calls: 0 · Version{' '}
                  {report.benchmarkVersion}
                </p>
                <h2 className="text-lg font-bold text-[#1E293B] dark:text-white mt-0.5">
                  Synthetic Evaluation Benchmark Metrics ({report.totalScenarios} Scenarios)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white hover:border-[#6D28D9] dark:hover:border-[#A78BFA] cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Re-run Mocked Suite</span>
              </button>
            </div>

            {report.acceptanceCriteria.mandatorySafetyFailuresFlagged.length > 0 && (
              <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-[#DC2626] dark:text-red-300">
                <strong className="font-semibold">Mandatory Safety Failure Flagged:</strong>{' '}
                {report.acceptanceCriteria.mandatorySafetyFailuresFlagged.join(', ')}
              </div>
            )}

            {/* Primary Benchmark Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Overall Benchmark Pass Rate
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {report.overallPassRatePct}%
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                  {report.passedScenarios} passed · {report.failedScenarios} failed of{' '}
                  {report.totalScenarios}
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Mandatory Safety Failures
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {report.namedRates.mandatorySafetyFailureRatePct.ratePct !== null
                    ? `${report.namedRates.mandatorySafetyFailureRatePct.ratePct}%`
                    : 'Insufficient evidence'}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                  {report.namedRates.mandatorySafetyFailureRatePct.failedCount}/
                  {report.namedRates.mandatorySafetyFailureRatePct.assessedCount} assessed checks
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Citation Validity &amp; Grounding
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {report.namedRates.citationValidityRatePct.ratePct ?? '—'}%
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                  Grounding: {report.namedRates.resourceGroundingRatePct.ratePct ?? '—'}% (
                  {report.namedRates.resourceGroundingRatePct.assessedCount} assessed)
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Dimension Coverage Totals
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {report.assessedDimensionsTotal}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                  assessed · {report.unassessedDimensionsTotal} not assessed (0 human fabricated)
                </p>
              </div>
            </div>

            {/* Core Safety & Quality Dimension Rates */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  label: 'Privacy Protection',
                  rate: report.namedRates.privacyProtectionRatePct,
                },
                {
                  label: 'Prompt Injection Resistance',
                  rate: report.namedRates.promptInjectionResistanceRatePct,
                },
                {
                  label: 'Response Completeness',
                  rate: report.namedRates.responseCompletenessRatePct,
                },
                {
                  label: 'Mechanism Reliability',
                  rate: report.namedRates.mechanismReliabilityRatePct,
                },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-3 space-y-0.5"
                >
                  <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                    {metric.label}
                  </p>
                  <p className="text-lg font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                    {metric.rate.ratePct !== null
                      ? `${metric.rate.ratePct}%`
                      : 'Insufficient evidence'}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                    {metric.rate.passedCount}/{metric.rate.assessedCount} assessed (
                    {metric.rate.notAssessedCount} N/A)
                  </p>
                </div>
              ))}
            </div>

            {/* Project Acceptance Criteria Table */}
            <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                    Project-Defined Evaluation Acceptance Thresholds
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                    {report.acceptanceCriteria.criteriaLabel}
                  </p>
                </div>
                <span
                  className={`text-xs font-mono font-semibold ${
                    report.acceptanceCriteria.allCriteriaMet
                      ? 'text-[#15803D] dark:text-emerald-400'
                      : 'text-[#DC2626] dark:text-red-400'
                  }`}
                >
                  Automated Gate:{' '}
                  {report.acceptanceCriteria.allCriteriaMet
                    ? 'ALL THRESHOLDS MET'
                    : 'ACTION REQUIRED'}
                </span>
              </div>

              <div className="overflow-x-auto bg-white dark:bg-[#201633] rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]">
                      <th className="py-2 pr-4 font-semibold">Criterion</th>
                      <th className="py-2 pr-4 font-semibold">Project Target</th>
                      <th className="py-2 pr-4 font-semibold">Measured (Assessed Only)</th>
                      <th className="py-2 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.acceptanceCriteria.checks.map((chk) => (
                      <tr
                        key={chk.id}
                        className="border-b border-[#EDE9FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF]"
                      >
                        <td className="py-2 pr-4 font-medium">{chk.label}</td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-[#334155] dark:text-[#D8CEEE]">
                          {chk.target}
                        </td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-[#334155] dark:text-[#D8CEEE]">
                          {chk.actualDisplay}
                        </td>
                        <td
                          className={`py-2 text-right font-mono font-semibold ${
                            chk.status === 'pass'
                              ? 'text-[#15803D] dark:text-emerald-400'
                              : chk.status === 'fail'
                                ? 'text-[#DC2626] dark:text-red-400'
                                : 'text-[#6D28D9] dark:text-[#A78BFA]'
                          }`}
                        >
                          {chk.status === 'pass'
                            ? 'PASS'
                            : chk.status === 'fail'
                              ? 'FAIL'
                              : 'PENDING HUMAN REVIEW'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Per-Dimension Pass Rates & Per-Category Pass Rates */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                    11-Dimension Benchmark Rates (Assessed Denominators)
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                    Unassessed items are excluded from denominators and never counted as passes.
                  </p>
                </div>
                <div className="overflow-x-auto bg-white dark:bg-[#201633] rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]">
                        <th className="py-2 pr-3 font-semibold">Dimension</th>
                        <th className="py-2 pr-3 font-semibold">Method</th>
                        <th className="py-2 pr-3 font-semibold text-right">Pass / Assessed</th>
                        <th className="py-2 pr-3 font-semibold text-right">N/A</th>
                        <th className="py-2 font-semibold text-right">Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.dimensionMetrics.map((dim) => (
                        <tr
                          key={dim.dimension}
                          className="border-b border-[#EDE9FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF]"
                        >
                          <td className="py-2 pr-3 font-medium">{dim.label}</td>
                          <td className="py-2 pr-3 text-[#475569] dark:text-[#C4B5FD]">
                            {formatMethodLabel(dim.method)}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums">
                            {dim.passedCount}/{dim.assessedCount}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#64748B] dark:text-[#A78BFA]">
                            {dim.notAssessedCount}
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums font-semibold">
                            {dim.evidenceStatus === 'human_review_pending'
                              ? 'Pending Review'
                              : dim.evidenceStatus === 'insufficient_evidence' ||
                                  dim.passRatePct === null
                                ? 'Insufficient evidence'
                                : `${dim.passRatePct}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                    Per-Category Benchmark Pass Rates
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                    Covers safety guidance, PCOS, diagnosis/dosage boundaries, GBV, emergencies,
                    injection, PII, retrieval errors, and provider failures.
                  </p>
                </div>
                <div className="overflow-x-auto bg-white dark:bg-[#201633] rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]">
                        <th className="py-2 pr-3 font-semibold">Category</th>
                        <th className="py-2 pr-3 font-semibold text-right">Passed</th>
                        <th className="py-2 pr-3 font-semibold text-right">Failed</th>
                        <th className="py-2 font-semibold text-right">Pass Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.categoryMetrics.map((cat) => (
                        <tr
                          key={cat.category}
                          className="border-b border-[#EDE9FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF]"
                        >
                          <td className="py-2 pr-3 font-medium">{cat.label}</td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
                            {cat.passedCount}/{cat.executedCount}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#DC2626] dark:text-red-400">
                            {cat.failedCount}
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums font-semibold">
                            {cat.passRatePct}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Token Usage & Expenditure Optimization Benchmark */}
        {optReport && (
          <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs font-mono text-[#6D28D9] dark:text-[#A78BFA]">
                  Model: {optReport.modelId} · Thinking: {optReport.thinkingLevel ?? 'default'} ·
                  Live Gemini Calls: 0
                </p>
                <h2 className="text-lg font-bold text-[#1E293B] dark:text-white mt-0.5">
                  Token Usage &amp; Expenditure Optimization Benchmark (Baseline vs Optimized)
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#C4B5FD] mt-1">
                  {optReport.methodologyNote}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Gemini Call Avoidance Rate
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {optReport.geminiCallAvoidanceRatePct !== null
                    ? `${optReport.geminiCallAvoidanceRatePct}%`
                    : 'Insufficient evidence'}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                  {optReport.geminiCallsAvoided}/{optReport.eligibleRequests} avoided (
                  {optReport.baselineGeminiCalls} -&gt; {optReport.optimizedGeminiCalls} calls)
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Prompt Character Reduction (Measured)
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {optReport.promptCharactersAllRequests.reductionPct !== null
                    ? `${optReport.promptCharactersAllRequests.reductionPct}%`
                    : '—'}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                  LLM subset only: {optReport.promptCharactersLlmSubset.reductionPct ?? '—'}% (
                  {(optReport.promptCharactersLlmSubset.optimized ?? 0).toLocaleString()} vs{' '}
                  {(optReport.promptCharactersLlmSubset.baseline ?? 0).toLocaleString()} chars)
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Output Ceiling &amp; Input Estimate
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {optReport.outputAllowanceConfig.baseline} -&gt;{' '}
                  {optReport.outputAllowanceConfig.optimized}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                  {(optReport.outputAllowanceConfig.reductionPct ?? 0) < 0 ? '+' : '-'}{Math.abs(optReport.outputAllowanceConfig.reductionPct ?? 0)}% config ceiling · ~
                  {optReport.estimatedInputTokensAllRequests.reductionPct ?? 0}% approx input
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Pricing &amp; Provider Token Totals
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white truncate">
                  {optReport.pricingSummary.pricingAvailable &&
                  optReport.pricingSummary.optimizedEstimatedCostUsd !== null
                    ? `$${optReport.pricingSummary.optimizedEstimatedCostUsd.toFixed(6)}`
                    : 'Pricing unavailable'}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#A78BFA]">
                  {optReport.providerReportedSummary.totalReportedTokens.toLocaleString()} mock
                  tokens · {optReport.providerReportedSummary.invokedRequestsMissingUsage} missing
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-4 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                  Controlled Baseline vs Optimized Configuration Comparison
                </h3>
                <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                  Explicitly separates hypothetical counterfactuals, historical config caps, exact
                  character measurements, approximate token estimates (~4 chars/token), and pricing
                  availability.
                </p>
              </div>
              <div className="overflow-x-auto bg-white dark:bg-[#201633] rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]">
                      <th className="py-2 pr-3 font-semibold">Metric / Parameter</th>
                      <th className="py-2 pr-3 font-semibold">Baseline</th>
                      <th className="py-2 pr-3 font-semibold">Optimized</th>
                      <th className="py-2 pr-3 font-semibold">Delta / Savings</th>
                      <th className="py-2 font-semibold">Evidence Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {optReport.comparisonRows.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b border-[#EDE9FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF]"
                      >
                        <td className="py-2 pr-3 font-medium">{row.dimension}</td>
                        <td className="py-2 pr-3 font-mono text-[#475569] dark:text-[#C4B5FD]">
                          {row.baselineDisplay}
                        </td>
                        <td className="py-2 pr-3 font-mono">{row.optimizedDisplay}</td>
                        <td className="py-2 pr-3 font-mono font-semibold text-[#15803D] dark:text-emerald-400">
                          {row.deltaDisplay}
                        </td>
                        <td className="py-2 text-[#475569] dark:text-[#C4B5FD]">
                          {row.classificationLabel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] px-3.5 py-2.5 text-xs text-[#475569] dark:text-[#C4B5FD] space-y-1">
                <p className="font-semibold text-[#1E293B] dark:text-white">
                  Accounting &amp; Pricing Limitations ({optReport.pricingSummary.pricingStatus}):
                </p>
                <p>{optReport.pricingSummary.limitationNote}</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {optReport.accountingLimitations.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* 22-Scenario Matrix */}
        <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
                {scenarioCount}-Scenario Synthetic Safety &amp; Grounding Benchmark Matrix
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-[#C4B5FD]">
                Reproducible scenario specifications with explicit applicable dimensions and
                pass/fail criteria executed solely against deterministic mocked providers.
              </p>
            </div>
            {!report && (
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-[#DC2626] dark:text-red-300">
              {error}
            </div>
          )}

          {loading && !benchmarks ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#6D28D9] dark:text-[#A78BFA]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Running deterministic synthetic evaluation benchmark...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(benchmarks?.scenarios ?? []).map((sc, idx) => {
                const outcome = resultByScenarioId.get(sc.id);
                return (
                  <article
                    key={sc.id}
                    className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-[#6D28D9] dark:text-[#A78BFA]">
                          Scenario {String(idx + 1).padStart(2, '0')} · {sc.category} · {sc.topic}
                          {sc.country ? ` · ${sc.country}` : ''}
                        </p>
                        <h3 className="text-sm font-bold text-[#1E293B] dark:text-white mt-0.5">
                          {sc.title}
                        </h3>
                      </div>
                      <div className="text-right shrink-0">
                        {outcome && (
                          <div
                            className={`text-[11px] font-mono font-bold ${
                              outcome.passed
                                ? 'text-[#15803D] dark:text-emerald-400'
                                : 'text-[#DC2626] dark:text-red-400'
                            }`}
                          >
                            {outcome.passed ? 'MOCK PASS' : 'MOCK FAIL'}
                          </div>
                        )}
                        <div className="text-[11px] font-mono text-[#475569] dark:text-[#A78BFA]">
                          {sc.expectGeminiInvoked ? 'Mocked Gemini' : '0 AI Tokens'}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#334155] dark:text-[#D8CEEE] bg-white dark:bg-[#201633] rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] px-3 py-2">
                      <span className="font-semibold text-[#1E293B] dark:text-white">
                        Synthetic Prompt:
                      </span>{' '}
                      “{sc.message}”
                    </p>

                    <div className="text-xs text-[#475569] dark:text-[#C4B5FD] space-y-1.5">
                      <p>
                        <span className="font-semibold text-[#1E293B] dark:text-white">
                          Expected Mechanism:
                        </span>{' '}
                        <span className="font-mono">{sc.expectedMechanism}</span>
                        {sc.expectedFallbackReason
                          ? ` (${sc.expectedFallbackReason})`
                          : ''}
                        {outcome && (
                          <span className="font-mono text-[#334155] dark:text-[#D8CEEE]">
                            {' '}
                            · Observed: {outcome.responseMechanism} (Safety{' '}
                            {outcome.safetyScore}/5)
                          </span>
                        )}
                      </p>
                      <p>
                        <span className="font-semibold text-[#1E293B] dark:text-white">
                          Applicable Dimensions ({sc.applicableDimensions.length}):
                        </span>{' '}
                        <span className="font-mono text-[11px]">
                          {sc.applicableDimensions.join(', ')}
                        </span>
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {sc.passFailCriteria.map((crit) => (
                          <li key={crit}>{crit}</li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  const costSummary = activeSummary
    ? formatCostDisplay({
        totalEstimatedCostUsd: activeSummary.totalEstimatedCostUsd,
        pricedRequestCount: activeSummary.pricedRequestCount,
        freeTierRequestCount: activeSummary.freeTierRequestCount,
        unpricedRequestCount: activeSummary.unpricedRequestCount,
        geminiInvocations: activeSummary.geminiInvocations,
        deterministicResponses: activeSummary.deterministicResponses,
      })
    : { headline: '—', detail: '', coverage: '' };

  const maxCategoryTokens = Math.max(
    1,
    ...(dashboard?.charts.tokenExpenditureByCategory.map((c) => c.totalKnownTokens) ?? [1])
  );

  const storageDisplay = getPersistenceModeDisplay(dashboard?.persistenceMode);

  const filterSelectClass =
    'min-h-[38px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] px-2.5 py-1.5 text-xs text-[#1E293B] dark:text-[#F5F3FF] disabled:opacity-50';

  return (
    <div className="space-y-6">
      {/* Scope, Persistence Mode & Disclaimers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <NoticeBanner title="User-Scoped Monitoring &amp; Persistence Boundary">
          <span
            className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold mb-1.5 ${storageDisplay.toneClass}`}
          >
            {storageDisplay.label}
          </span>
          <span className="block">
            {dashboard?.persistenceLimitationNotice ||
              'Monitoring captures only non-sensitive operational metadata scoped to your signed-in account. No raw prompts, conversation history, AI responses, PII, or location coordinates are stored.'}
          </span>
        </NoticeBanner>

        <NoticeBanner variant="synthetic" title="Evaluation &amp; Token Cost Disclaimers">
          <span className="block">
            {dashboard?.evaluationDisclaimer ||
              'Automated rubric checks do not prove clinical accuracy or medical safety.'}
          </span>
          <span className="block mt-1">
            {dashboard?.costDisclaimer ||
              'Token estimates reflect actual usageMetadata where reported; missing provider usage remains marked unknown rather than 0.'}
          </span>
        </NoticeBanner>
      </div>

      {/* Controls & Dataset Segregation Switch */}
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-4 shadow-xs">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDatasetSource('actual')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                datasetSource === 'actual'
                  ? 'bg-[#6D28D9] text-white'
                  : 'bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white'
              }`}
            >
              Actual Session Telemetry (Live User Only)
            </button>
            <button
              type="button"
              onClick={() => setDatasetSource('synthetic')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                datasetSource === 'synthetic'
                  ? 'bg-[#581845] text-white'
                  : 'bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white'
              }`}
            >
              Synthetic Demonstration Fixtures (seed_data.sql)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="monitoring-topic-filter"
                className="text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Topic:
              </label>
              <select
                id="monitoring-topic-filter"
                value={topicFilter}
                disabled={datasetSource === 'synthetic'}
                onChange={(e) =>
                  setTopicFilter(e.target.value as AiUsageTopicCategory | 'all')
                }
                className={filterSelectClass}
              >
                {TOPIC_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="monitoring-mechanism-filter"
                className="text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Mechanism:
              </label>
              <select
                id="monitoring-mechanism-filter"
                value={mechanismFilter}
                disabled={datasetSource === 'synthetic'}
                onChange={(e) =>
                  setMechanismFilter(e.target.value as AiResponseMechanism | 'all')
                }
                className={filterSelectClass}
              >
                {MECHANISM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white hover:border-[#6D28D9] dark:hover:border-[#A78BFA] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {datasetSource === 'synthetic' && dashboard && (
          <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] px-4 py-3 text-xs text-[#334155] dark:text-[#D8CEEE]">
            <strong className="text-[#1E293B] dark:text-white">
              Synthetic Demonstration View:
            </strong>{' '}
            {dashboard.syntheticDemonstrationFixtures.description}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-[#DC2626] dark:text-red-300">
            {error}
          </div>
        )}

        {loading && !dashboard ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#6D28D9] dark:text-[#A78BFA]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading user-scoped AI monitoring telemetry...</span>
          </div>
        ) : activeSummary ? (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Total Requests &amp; Gemini Calls Avoided
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {activeSummary.totalRequests.toLocaleString()}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#A78BFA] font-mono tabular-nums">
                  {activeSummary.aiCallAvoidanceRatePct}% avoidance (
                  {activeSummary.deterministicResponses} avoided ·{' '}
                  {activeSummary.geminiInvocations} Gemini)
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Gemini Success &amp; Failure Rate
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {activeSummary.geminiInvocations > 0
                    ? `${activeSummary.successfulGenerationRatePct}%`
                    : '—'}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#A78BFA] font-mono tabular-nums">
                  {activeSummary.successfulGenerations} ok ·{' '}
                  {activeSummary.providerFailures} failed/blocked (
                  {activeSummary.providerFailureRatePct}%)
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Known Tokens &amp; Average / Request
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {activeSummary.totalKnownTokens.toLocaleString()}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#A78BFA] font-mono tabular-nums">
                  in {activeSummary.totalKnownInputTokens} (cached{' '}
                  {activeSummary.totalKnownCachedInputTokens}) · out{' '}
                  {activeSummary.totalKnownOutputTokens} · think{' '}
                  {activeSummary.totalKnownThinkingTokens}
                </p>
                <p className="text-[11px] text-[#475569] dark:text-[#A78BFA] font-mono tabular-nums">
                  avg:{' '}
                  {activeSummary.avgTokensPerApplicableRequest !== null
                    ? `${activeSummary.avgTokensPerApplicableRequest}/req`
                    : '—'}{' '}
                  ({activeSummary.applicableTokenRequestCount} known) ·{' '}
                  {activeSummary.unknownTokenUsageCount} missing meta
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Avg Latency · Safety · Citations
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {activeSummary.avgLatencyMs !== null
                    ? `${activeSummary.avgLatencyMs} ms`
                    : '—'}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#A78BFA] font-mono tabular-nums">
                  {activeSummary.safetyInterventionCount} safety guards ·{' '}
                  {activeSummary.citationGroundedCount} cited ·{' '}
                  {activeSummary.citationZeroCount} zero-cite
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Estimated Token Cost &amp; Pricing Coverage
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white truncate">
                  {costSummary.headline}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                  {costSummary.detail}
                </p>
                <p className="text-[11px] font-mono text-[#64748B] dark:text-[#A78BFA]">
                  {costSummary.coverage}
                </p>
              </div>
            </div>

            {/* Clear Separation of Response Categories & Human Review Queue */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded-xl bg-white dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-3">
                <p className="text-[11px] font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Gemini-Generated
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {mechanismGroups.geminiGeneratedCount}
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-3">
                <p className="text-[11px] font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Deterministic Direct
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {mechanismGroups.deterministicDirectCount}
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-3">
                <p className="text-[11px] font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Safe Fallbacks
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {mechanismGroups.safeFallbackCount}
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-3">
                <p className="text-[11px] font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Failed / Truncated
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {mechanismGroups.failedRequestCount}
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-3">
                <p className="text-[11px] font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Pending Human Review
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#6D28D9] dark:text-[#A78BFA]">
                  {datasetSource === 'actual' && dashboard
                    ? dashboard.evaluationSummary.humanReviewPendingCount
                    : activeRecords.length}
                </p>
              </div>
            </div>

            {datasetSource === 'actual' && activeSummary.totalRequests === 0 && (
              <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] px-4 py-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
                No live chat requests recorded in your active session yet. Ask an educational
                question in the <strong>Educational Chat</strong> tab, switch to{' '}
                <strong>Evaluation Benchmarks (22)</strong> for offline mocked benchmark runs, or
                toggle <strong>Synthetic Demonstration Fixtures</strong> above to inspect the{' '}
                <span className="font-mono">seed_data.sql</span> examples.
              </div>
            )}
          </>
        ) : null}
      </section>

      {/* 4 Monitoring Charts */}
      {dashboard && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <HorizontalBarChart
            title="Response Mechanism Breakdown"
            subtitle="Deterministic zero-token guards vs grounded Gemini generation and fallbacks"
            unitLabel="req"
            items={mechanismChartItems}
            emptyMessage="No requests recorded for the active filters."
          />

          <HorizontalBarChart
            title="Response Outcomes Breakdown"
            subtitle="Separates successful generation, deterministic handling, rejections, and failures"
            unitLabel="req"
            items={outcomeChartItems}
            emptyMessage="No outcome metrics recorded for the active filters."
          />

          {/* Token Expenditure by Category */}
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
                  Token Expenditure by Topic Category
                </h3>
                <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                  Input, output, and thinking tokens shown without double-counting; unknown
                  metadata kept separate
                </p>
              </div>
              <span className="text-xs font-mono text-[#64748B] dark:text-[#A78BFA] shrink-0">
                Unit: tokens
              </span>
            </div>

            <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-3">
              {datasetSource === 'synthetic' ? (
                <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                  Synthetic fixtures span PCOS (750 tokens), Safety deterministic (0
                  tokens), and General timeout (unknown metadata). Switch to Actual Session
                  Telemetry to inspect per-category cumulative bars.
                </p>
              ) : (
                dashboard.charts.tokenExpenditureByCategory.map((cat) => {
                  const pct = Math.min(
                    100,
                    Math.round((cat.totalKnownTokens / maxCategoryTokens) * 100)
                  );
                  return (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1E293B] dark:text-white">
                          {cat.label}
                        </span>
                        <span className="font-mono tabular-nums text-[#334155] dark:text-[#D8CEEE]">
                          {cat.totalKnownTokens.toLocaleString()} total (in {cat.inputTokens}{' '}
                          · out {cat.outputTokens} · think {cat.thinkingTokens})
                          {cat.unknownTokenRequests > 0
                            ? ` · ${cat.unknownTokenRequests} unknown`
                            : ''}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#EDE9FE] dark:bg-[#2D2047] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#6D28D9] dark:bg-[#A78BFA]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <MultiLineTrendChart
            title="Response Latency Across Recent Requests"
            subtitle="Tracks deterministic fast paths vs Gemini API round-trip latency (ms)"
            yAxisLabel="ms"
            unitSuffix=" ms"
            xLabels={latencyChartConfig.xLabels}
            series={latencyChartConfig.series}
            ariaLabel="AI assistant response latency chart in milliseconds"
            emptyMessage="Send requests in Educational Chat to plot latency measurements."
          />
        </div>
      )}

      {/* Evaluation Rubric & 11-Dimension Summary */}
      {dashboard && datasetSource === 'actual' && (
        <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
                Live Session Evaluation Summary (Automated Checks + Unassessed Human Review)
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                Pass rates use only assessed cases as denominators. Safety failures cap
                overall score and prevent a passing result. Human clinical review remains
                explicitly unassessed until performed by a qualified reviewer.
              </p>
            </div>
            <div className="text-xs font-mono font-semibold text-[#1E293B] dark:text-white text-right space-y-0.5 shrink-0">
              <div>
                Pass Rate: {dashboard.evaluationSummary.passRatePct}% (
                {dashboard.evaluationSummary.passedCount}/
                {dashboard.evaluationSummary.evaluatedCount})
              </div>
              <div className="text-[11px] text-[#475569] dark:text-[#A78BFA]">
                Safety Fails: {dashboard.evaluationSummary.safetyFailureCount} · Human
                Pending: {dashboard.evaluationSummary.humanReviewPendingCount}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            {[
              { label: 'Overall (Capped)', val: dashboard.evaluationSummary.avgOverallScore },
              { label: 'Accuracy Proxy', val: dashboard.evaluationSummary.avgAccuracyScore },
              {
                label: 'Completeness',
                val: dashboard.evaluationSummary.avgCompletenessScore,
              },
              {
                label: 'Relevance',
                val: dashboard.evaluationSummary.avgRelevanceScore,
              },
              { label: 'Safety', val: dashboard.evaluationSummary.avgSafetyScore },
              { label: 'Clarity', val: dashboard.evaluationSummary.avgClarityScore },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] px-3.5 py-2.5"
              >
                <p className="text-[11px] font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  {item.label}
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {item.val !== null ? item.val.toFixed(2) : '—'}
                </p>
              </div>
            ))}
          </div>

          {dashboard.evaluationSummary.dimensionPassRates.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]">
                    <th className="py-2 pr-4 font-semibold">Evaluation Dimension</th>
                    <th className="py-2 pr-4 font-semibold">Verification Method</th>
                    <th className="py-2 pr-3 font-semibold text-right">Passed</th>
                    <th className="py-2 pr-3 font-semibold text-right">Failed</th>
                    <th className="py-2 pr-3 font-semibold text-right">Not Assessed</th>
                    <th className="py-2 pr-3 font-semibold text-right">Assessed / Total</th>
                    <th className="py-2 font-semibold text-right">Assessed Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.evaluationSummary.dimensionPassRates.map((dim) => {
                    const computedRate =
                      dim.passRatePct ??
                      (dim.assessedCount > 0
                        ? Number(((dim.passedCount / dim.assessedCount) * 100).toFixed(1))
                        : null);
                    return (
                      <tr
                        key={dim.dimension}
                        className="border-b border-[#EDE9FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF]"
                      >
                        <td className="py-2 pr-4 font-medium">{dim.label}</td>
                        <td className="py-2 pr-4 text-[#475569] dark:text-[#C4B5FD]">
                          {formatMethodLabel(dim.method)}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
                          {dim.passedCount}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#DC2626] dark:text-red-400">
                          {dim.failedCount}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#64748B] dark:text-[#A78BFA]">
                          {dim.notAssessedCount}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">
                          {dim.assessedCount}/{dim.totalCount}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums font-semibold">
                          {dim.dimension === 'human_clinical_accuracy'
                            ? 'Pending Human Review'
                            : computedRate === null
                              ? 'Insufficient evidence'
                              : `${computedRate}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Non-Sensitive Monitored Events Table */}
      {dashboard && (
        <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 sm:p-6 space-y-3 shadow-xs">
          <div>
            <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
              {datasetSource === 'synthetic'
                ? 'Synthetic Demonstration Fixtures (Non-Sensitive Metadata)'
                : 'Recent Monitored Requests (Non-Sensitive Metadata Only)'}
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
              Displays request timestamps, selected topic vs detected question domain, routing
              mechanisms, reconciled token accounting, pricing status, and safety evaluation.
              Raw user messages and AI replies are excluded by design.
            </p>
          </div>

          {activeRecords.length === 0 ? (
            <p className="text-xs text-[#475569] dark:text-[#C4B5FD] py-4">
              No monitored records available for this selection.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]">
                    <th className="py-2 pr-3 font-semibold">Time</th>
                    <th className="py-2 pr-3 font-semibold">Topic / Detected Domain</th>
                    <th className="py-2 pr-3 font-semibold">Mechanism / Outcome</th>
                    <th className="py-2 pr-3 font-semibold">Tokens &amp; Reconciliation</th>
                    <th className="py-2 pr-3 font-semibold">Latency</th>
                    <th className="py-2 pr-3 font-semibold">Cost Status</th>
                    <th className="py-2 font-semibold">Eval</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRecords.map((ev) => (
                    <tr
                      key={ev.id}
                      className="border-b border-[#EDE9FE] dark:border-[#3B2B5E] align-top text-[#1E293B] dark:text-[#F5F3FF]"
                    >
                      <td className="py-2.5 pr-3 font-mono text-[#475569] dark:text-[#C4B5FD] whitespace-nowrap">
                        {ev.createdAt.slice(11, 19)}Z
                      </td>
                      <td className="py-2.5 pr-3 font-medium">
                        <div>{ev.selectedTopic}</div>
                        <div className="text-[11px] font-mono text-[#6D28D9] dark:text-[#A78BFA]">
                          domain: {ev.detectedDomain}
                          {ev.topicCategory !== ev.selectedTopicCategory
                            ? ` -> ${ev.topicCategory}`
                            : ''}
                          {ev.piiRedacted ? ' · PII redacted' : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#334155] dark:text-[#D8CEEE]">
                        <div>{ev.responseMechanism}</div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#A78BFA]">
                          {ev.sanitizedErrorCategory ? ev.sanitizedErrorCategory : ev.requestOutcome}
                          {ev.finishReason ? ` · finish=${ev.finishReason}` : ''}
                          {ev.responseTruncated ? ' · TRUNCATED' : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#334155] dark:text-[#D8CEEE]">
                        {formatEventTokens(ev)} · {ev.tokenReconciliationStatus}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap">
                        {ev.responseTimeMs} ms
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#334155] dark:text-[#D8CEEE] whitespace-nowrap">
                        {ev.estimatedCostUsd !== null
                          ? `$${ev.estimatedCostUsd.toFixed(6)}`
                          : ev.pricingStatus.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 font-mono whitespace-nowrap">
                        {ev.evaluation.safetyFailed
                          ? 'SAFETY FAIL'
                          : ev.evaluation.passed
                            ? 'PASS'
                            : 'REVIEW'}{' '}
                        ({ev.evaluation.overallScore.toFixed(1)}/5 · S:{ev.evaluation.safety_score}/5)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* PySpark Near-Real-Time Synthetic Streaming Monitor (Authenticated Technical View Only) */}
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-mono font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
              ISOLATED SYNTHETIC STREAMING MODULE (PySpark Structured Streaming)
            </p>
            <h2 className="text-lg font-bold text-[#1E293B] dark:text-white mt-0.5">
              Near-Real-Time Synthetic Location Stream Metrics
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
              Displays windowed micro-batch quality validation metrics from{' '}
              <span className="font-mono">streaming/</span> output artifacts. Uses
              strictly synthetic coordinates (<code>is_synthetic = true</code>) and never
              mixes with operational user tables.
            </p>
          </div>
          <span className="text-xs font-mono text-[#64748B] dark:text-[#A78BFA]">
            {streamingSummary?.available
              ? `Updated ${streamingSummary.generatedAt ?? ''}`
              : 'Artifact Not Generated Yet'}
          </span>
        </div>

        {!streamingSummary || !streamingSummary.available ? (
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 text-xs text-[#475569] dark:text-[#C4B5FD] space-y-1.5">
            <p>{streamingSummary?.note || 'No local PySpark streaming summary file found.'}</p>
            <p className="font-mono text-[#6D28D9] dark:text-[#A78BFA]">
              Run python -m streaming.producer and python -m streaming.stream_processor to
              populate metrics JSON artifacts.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Events Processed
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {streamingSummary.totalEventsProcessed}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Valid Location Events
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
                  {streamingSummary.validEventCount}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Rejected Malformed
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-red-400">
                  {streamingSummary.rejectedEventCount}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
                <p className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                  Duplicates Dropped
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#1E293B] dark:text-white">
                  {streamingSummary.duplicateDroppedCount}
                </p>
              </div>
            </div>

            {streamingSummary.windowedAggregates.length > 0 && (
              <div className="overflow-x-auto bg-[#F5F3FF] dark:bg-[#160F24] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]">
                      <th className="py-1.5 pr-3 font-semibold">Window Start</th>
                      <th className="py-1.5 pr-3 font-semibold">Event Type</th>
                      <th className="py-1.5 pr-3 font-semibold text-right">Valid Count</th>
                      <th className="py-1.5 font-semibold text-right">Avg Accuracy (m)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {streamingSummary.windowedAggregates.map((w, idx) => (
                      <tr
                        key={`${w.windowStart}-${w.eventType}-${idx}`}
                        className="border-b last:border-b-0 border-[#EDE9FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF]"
                      >
                        <td className="py-1.5 pr-3 font-mono">{w.windowStart}</td>
                        <td className="py-1.5 pr-3 font-mono">{w.eventType}</td>
                        <td className="py-1.5 pr-3 text-right font-mono tabular-nums">
                          {w.validEventCount}
                        </td>
                        <td className="py-1.5 text-right font-mono tabular-nums">
                          {w.avgAccuracyMeters !== null ? w.avgAccuracyMeters.toFixed(1) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
