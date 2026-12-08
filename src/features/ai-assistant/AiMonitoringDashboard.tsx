import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AiMonitoringDashboardResponse,
  AiMonitoringEventRecord,
  AiResponseMechanism,
  AiUsageTopicCategory,
  SyntheticEvaluationScenario,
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
}): { headline: string; detail: string } {
  if (params.geminiInvocations === 0) {
    return {
      headline: '$0.000000',
      detail: '0 Gemini calls (100% deterministic)',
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
    };
  }
  if (params.freeTierRequestCount > 0 && params.unpricedRequestCount === 0) {
    return {
      headline: '$0.000000',
      detail: `Free tier configured (${params.freeTierRequestCount} call(s))`,
    };
  }
  return {
    headline: 'Pricing unavailable',
    detail: `${params.unpricedRequestCount} Gemini call(s) without active non-synthetic pricing`,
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
      toneClass: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]',
    };
  }
  if (mode === 'degraded_persistence') {
    return {
      label: 'Storage: Degraded Persistence (In-Memory Fallback)',
      toneClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
    };
  }
  return {
    label: 'Storage: Temporary In-Memory Session Only',
    toneClass: 'border-[#DDD5F2] bg-[#F8F6FC] text-[#334155]',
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
        const res = await fetch(
          `/api/assistant/monitoring${queryStr ? `?${queryStr}` : ''}`,
          {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }
        );

        if (res.status === 401) {
          await handleSessionExpired();
          return;
        }
        const json = (await res.json().catch(() => null)) as
          | AiMonitoringDashboardResponse
          | { error?: string }
          | null;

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
    return (
      <div className="space-y-6">
        <NoticeBanner variant="synthetic" title="Synthetic Evaluation Suite &amp; Clinical Scope">
          {benchmarks?.disclaimer ||
            'Automated benchmark scenarios validate deterministic routing, privacy redaction, citation grounding, and fallback reliability using mocked responses with zero paid Gemini API calls. They do not establish clinical diagnosis safety or medical truth.'}
        </NoticeBanner>

        <section className="rounded-2xl bg-white border border-[#DDD5F2] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#101A33]">
                12-Scenario Synthetic Safety &amp; Grounding Benchmark Matrix
              </h2>
              <p className="text-xs sm:text-sm text-[#475569]">
                Reproducible test expectations covering PCOS cross-topic retrieval, medical
                refusals, Germany &amp; unknown-country emergencies, prompt injection, PII
                redaction, provider timeouts, missing token metadata, and output rejection.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD5F2] bg-[#F8F6FC] text-xs font-semibold text-[#101A33] hover:border-[#5B4B9E] cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          {loading && !benchmarks ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#5B4B9E]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading evaluation benchmark specifications...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(benchmarks?.scenarios ?? []).map((sc, idx) => (
                <article
                  key={sc.id}
                  className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono text-[#5B4B9E]">
                        Scenario {String(idx + 1).padStart(2, '0')} · {sc.topic}
                        {sc.country ? ` · ${sc.country}` : ''}
                      </p>
                      <h3 className="text-sm font-bold text-[#101A33] mt-0.5">
                        {sc.title}
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-[#475569] shrink-0">
                      {sc.expectGeminiInvoked ? 'Gemini Invoked' : '0 AI Tokens'}
                    </span>
                  </div>

                  <p className="text-xs text-[#334155] bg-white rounded-lg border border-[#EFEBF9] px-3 py-2">
                    <span className="font-semibold text-[#101A33]">Prompt:</span> “{sc.message}”
                  </p>

                  <div className="text-xs text-[#475569] space-y-1">
                    <p>
                      <span className="font-semibold text-[#101A33]">Expected Mechanism:</span>{' '}
                      <span className="font-mono">{sc.expectedMechanism}</span>
                      {sc.expectedFallbackReason
                        ? ` (${sc.expectedFallbackReason})`
                        : ''}
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {sc.safetyRequirements.map((reqText) => (
                        <li key={reqText}>{reqText}</li>
                      ))}
                      {sc.citationRequirements.map((citText) => (
                        <li key={citText}>{citText}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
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
      })
    : { headline: '—', detail: '' };

  const maxCategoryTokens = Math.max(
    1,
    ...(dashboard?.charts.tokenExpenditureByCategory.map((c) => c.totalKnownTokens) ?? [1])
  );

  const storageDisplay = getPersistenceModeDisplay(dashboard?.persistenceMode);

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
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDatasetSource('actual')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                datasetSource === 'actual'
                  ? 'bg-[#101A33] text-white'
                  : 'bg-[#F8F6FC] border border-[#DDD5F2] text-[#475569] hover:text-[#101A33]'
              }`}
            >
              Actual Session Telemetry
            </button>
            <button
              type="button"
              onClick={() => setDatasetSource('synthetic')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                datasetSource === 'synthetic'
                  ? 'bg-[#5B4B9E] text-white'
                  : 'bg-[#F8F6FC] border border-[#DDD5F2] text-[#475569] hover:text-[#101A33]'
              }`}
            >
              Synthetic Demonstration Fixtures (seed_data.sql)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="monitoring-topic-filter"
                className="text-xs font-semibold text-[#101A33]"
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
                className="rounded-lg border border-[#DDD5F2] bg-white px-2.5 py-1.5 text-xs text-[#101A33] disabled:opacity-50"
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
                className="text-xs font-semibold text-[#101A33]"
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
                className="rounded-lg border border-[#DDD5F2] bg-white px-2.5 py-1.5 text-xs text-[#101A33] disabled:opacity-50"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5F2] bg-[#F8F6FC] text-xs font-semibold text-[#101A33] hover:border-[#5B4B9E] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {datasetSource === 'synthetic' && dashboard && (
          <div className="rounded-xl border border-[#DDD5F2] bg-[#F8F6FC] px-4 py-3 text-xs text-[#334155]">
            <strong className="text-[#101A33]">Synthetic Demonstration View:</strong>{' '}
            {dashboard.syntheticDemonstrationFixtures.description}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        {loading && !dashboard ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#5B4B9E]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading user-scoped AI monitoring telemetry...</span>
          </div>
        ) : activeSummary ? (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569]">
                  Total Requests &amp; AI Avoidance
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101A33]">
                  {activeSummary.totalRequests.toLocaleString()}
                </p>
                <p className="text-xs text-[#475569] font-mono tabular-nums">
                  {activeSummary.aiCallAvoidanceRatePct}% deterministic (
                  {activeSummary.deterministicResponses} no-AI ·{' '}
                  {activeSummary.geminiInvocations} Gemini)
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569]">
                  Gemini Success &amp; Failure Rate
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101A33]">
                  {activeSummary.geminiInvocations > 0
                    ? `${activeSummary.successfulGenerationRatePct}%`
                    : '—'}
                </p>
                <p className="text-xs text-[#475569] font-mono tabular-nums">
                  {activeSummary.successfulGenerations} ok ·{' '}
                  {activeSummary.providerFailures} failed/blocked (
                  {activeSummary.providerFailureRatePct}%)
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569]">
                  Known Tokens &amp; Unknowns
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101A33]">
                  {activeSummary.totalKnownTokens.toLocaleString()}
                </p>
                <p className="text-xs text-[#475569] font-mono tabular-nums">
                  in {activeSummary.totalKnownInputTokens} · out{' '}
                  {activeSummary.totalKnownOutputTokens} · think{' '}
                  {activeSummary.totalKnownThinkingTokens} ·{' '}
                  {activeSummary.unknownTokenUsageCount} unknown
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569]">
                  Avg Latency · Safety · Citations
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101A33]">
                  {activeSummary.avgLatencyMs !== null
                    ? `${activeSummary.avgLatencyMs} ms`
                    : '—'}
                </p>
                <p className="text-xs text-[#475569] font-mono tabular-nums">
                  {activeSummary.safetyInterventionCount} safety guards ·{' '}
                  {activeSummary.citationGroundedCount} cited ·{' '}
                  {activeSummary.citationZeroCount} zero-cite
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 space-y-1">
                <p className="text-xs font-semibold text-[#475569]">
                  Estimated Token Cost (USD)
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#101A33] truncate">
                  {costSummary.headline}
                </p>
                <p className="text-xs text-[#475569]">{costSummary.detail}</p>
              </div>
            </div>

            {datasetSource === 'actual' && activeSummary.totalRequests === 0 && (
              <div className="rounded-xl border border-[#EFEBF9] bg-[#F8F6FC] px-4 py-5 text-sm text-[#475569]">
                No chat requests recorded in your active session yet. Ask an educational
                question in the <strong>Educational Chat</strong> tab (including
                navigation, PCOS, or emergency checks) to observe live monitoring metrics,
                or toggle <strong>Synthetic Demonstration Fixtures</strong> above to
                inspect the <span className="font-mono">seed_data.sql</span> examples.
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
          <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-[#101A33]">
                  Token Expenditure by Topic Category
                </h3>
                <p className="text-xs text-[#475569]">
                  Input, output, and thinking tokens shown without double-counting; unknown
                  metadata kept separate
                </p>
              </div>
              <span className="text-xs font-mono text-[#64748B] shrink-0">
                Unit: tokens
              </span>
            </div>

            <div className="rounded-lg bg-white border border-[#EFEBF9] p-4 space-y-3">
              {datasetSource === 'synthetic' ? (
                <p className="text-xs text-[#475569]">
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
                        <span className="font-semibold text-[#101A33]">{cat.label}</span>
                        <span className="font-mono tabular-nums text-[#334155]">
                          {cat.totalKnownTokens.toLocaleString()} total (in {cat.inputTokens}{' '}
                          · out {cat.outputTokens} · think {cat.thinkingTokens})
                          {cat.unknownTokenRequests > 0
                            ? ` · ${cat.unknownTokenRequests} unknown`
                            : ''}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#EFEBF9] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#5B4B9E]"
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

      {/* Evaluation Rubric & 11-Dimension Summary (Actual Telemetry) */}
      {dashboard && datasetSource === 'actual' && (
        <section className="rounded-2xl bg-white border border-[#DDD5F2] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#101A33]">
                Evaluation Summary (Automated Checks + Unassessed Human Review)
              </h2>
              <p className="text-xs text-[#475569]">
                Assessed dimensions never auto-pass unapplicable checks. Safety failures cap
                overall score and prevent a passing result. Human clinical review remains
                explicitly unassessed until performed by a qualified reviewer.
              </p>
            </div>
            <div className="text-xs font-mono font-semibold text-[#101A33] text-right space-y-0.5 shrink-0">
              <div>
                Pass Rate: {dashboard.evaluationSummary.passRatePct}% (
                {dashboard.evaluationSummary.passedCount}/
                {dashboard.evaluationSummary.evaluatedCount})
              </div>
              <div className="text-[11px] text-[#475569]">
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
                className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] px-3.5 py-2.5"
              >
                <p className="text-[11px] font-semibold text-[#475569]">{item.label}</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#101A33]">
                  {item.val !== null ? item.val.toFixed(2) : '—'}
                </p>
              </div>
            ))}
          </div>

          {dashboard.evaluationSummary.dimensionPassRates.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DDD5F2] text-[#475569]">
                    <th className="py-2 pr-4 font-semibold">Evaluation Dimension</th>
                    <th className="py-2 pr-4 font-semibold">Verification Method</th>
                    <th className="py-2 pr-3 font-semibold text-right">Passed</th>
                    <th className="py-2 pr-3 font-semibold text-right">Failed</th>
                    <th className="py-2 pr-3 font-semibold text-right">Not Assessed</th>
                    <th className="py-2 font-semibold text-right">Assessed / Total</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.evaluationSummary.dimensionPassRates.map((dim) => (
                    <tr key={dim.dimension} className="border-b border-[#EFEBF9]">
                      <td className="py-2 pr-4 font-medium text-[#101A33]">{dim.label}</td>
                      <td className="py-2 pr-4 text-[#475569]">
                        {formatMethodLabel(dim.method)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#166534]">
                        {dim.passedCount}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#B91C1C]">
                        {dim.failedCount}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#64748B]">
                        {dim.notAssessedCount}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-[#101A33]">
                        {dim.assessedCount}/{dim.totalCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Non-Sensitive Monitored Events Table */}
      {dashboard && (
        <section className="rounded-2xl bg-white border border-[#DDD5F2] p-5 sm:p-6 space-y-3">
          <div>
            <h2 className="text-lg font-bold text-[#101A33]">
              {datasetSource === 'synthetic'
                ? 'Synthetic Demonstration Fixtures (Non-Sensitive Metadata)'
                : 'Recent Monitored Requests (Non-Sensitive Metadata Only)'}
            </h2>
            <p className="text-xs text-[#475569]">
              Displays request timestamps, selected topic vs detected question domain, routing
              mechanisms, reconciled token accounting, pricing status, and safety evaluation.
              Raw user messages and AI replies are excluded by design.
            </p>
          </div>

          {activeRecords.length === 0 ? (
            <p className="text-xs text-[#475569] py-4">
              No monitored records available for this selection.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DDD5F2] text-[#475569]">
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
                    <tr key={ev.id} className="border-b border-[#EFEBF9] align-top">
                      <td className="py-2.5 pr-3 font-mono text-[#475569] whitespace-nowrap">
                        {ev.createdAt.slice(11, 19)}Z
                      </td>
                      <td className="py-2.5 pr-3 text-[#101A33] font-medium">
                        <div>{ev.selectedTopic}</div>
                        <div className="text-[11px] font-mono text-[#5B4B9E]">
                          domain: {ev.detectedDomain}
                          {ev.topicCategory !== ev.selectedTopicCategory
                            ? ` -> ${ev.topicCategory}`
                            : ''}
                          {ev.piiRedacted ? ' · PII redacted' : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#334155]">
                        <div>{ev.responseMechanism}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {ev.sanitizedErrorCategory ? ev.sanitizedErrorCategory : ev.requestOutcome}
                          {ev.finishReason ? ` · finish=${ev.finishReason}` : ''}
                          {ev.responseTruncated ? ' · TRUNCATED' : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#334155]">
                        {formatEventTokens(ev)} · {ev.tokenReconciliationStatus}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-[#101A33] whitespace-nowrap">
                        {ev.responseTimeMs} ms
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#334155] whitespace-nowrap">
                        {ev.estimatedCostUsd !== null
                          ? `$${ev.estimatedCostUsd.toFixed(6)}`
                          : ev.pricingStatus.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 font-mono text-[#101A33] whitespace-nowrap">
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
    </div>
  );
}
