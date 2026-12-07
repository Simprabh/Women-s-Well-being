import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Activity,
  ExternalLink,
  Filter,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { HEALTH_SOURCES, SYNTHETIC_PCOS_LOGS } from '../../data/day1Placeholders';
import { useAuth } from '../../context/AuthContext';
import type {
  PcosAnalyticsResponse,
  PcosCategory,
  PcosLogRecord,
  PcosMoodCategory,
  VerifiedPcosResource,
} from '../../types/safestride';
import { SafeImage } from '../../components/common/SafeImage';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { CitationList } from '../../components/common/CitationList';
import { useVerifiedResources } from '../../hooks/useVerifiedResources';
import { MultiLineTrendChart } from '../../components/charts/MultiLineTrendChart';
import { HorizontalBarChart } from '../../components/charts/HorizontalBarChart';
import { CycleHistoryChart } from '../../components/charts/CycleHistoryChart';
import {
  buildPcosQuerySearchParams,
  computePreviewPcosViewData,
  validatePcosDateFilterRange,
} from './pcosFilterState';

const PCOS_CATEGORY_LABELS: Record<PcosCategory, string> = {
  overview: 'Overview',
  symptoms: 'Symptoms',
  diagnosis: 'Diagnosis',
  nutrition_lifestyle: 'Nutrition & Lifestyle',
  clinical_care: 'Clinical Care',
  mental_wellbeing: 'Mental Wellbeing',
};

const MOOD_OPTIONS: { value: PcosMoodCategory; label: string }[] = [
  { value: 'steady', label: 'Steady' },
  { value: 'calm', label: 'Calm' },
  { value: 'tired', label: 'Tired' },
  { value: 'anxious', label: 'Anxious' },
  { value: 'irritable', label: 'Irritable' },
  { value: 'low', label: 'Low' },
];

const EMPTY_PCOS_VIEW_DATA = computePreviewPcosViewData([], '', '');

export function HealthPcosPage() {
  const { session, handleSessionExpired } = useAuth();

  // PostgreSQL-backed synthetic PCOS analytics state
  const [pcosData, setPcosData] = useState<PcosAnalyticsResponse | null>(null);
  const [pcosLoading, setPcosLoading] = useState(false);
  const [pcosError, setPcosError] = useState<string | null>(null);

  // Date-range filter controls
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Form inputs aligned strictly with public.pcos_logs columns (nullable metrics, no free-text notes)
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cycleDay, setCycleDay] = useState('15');
  const [painLevel, setPainLevel] = useState('2');
  const [fatigueLevel, setFatigueLevel] = useState('4');
  const [acneSeverity, setAcneSeverity] = useState('1');
  const [sleepHours, setSleepHours] = useState('7.5');
  const [moodCategory, setMoodCategory] = useState<PcosMoodCategory | ''>('steady');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formFeedback, setFormFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Local fallback preview logs used ONLY when no authenticated session exists
  const [previewLogs, setPreviewLogs] = useState<PcosLogRecord[]>(() =>
    SYNTHETIC_PCOS_LOGS.map((item) => ({
      id: item.id,
      user_id: 'synthetic-preview-user',
      log_date: item.logDate,
      cycle_day: item.cycleDay,
      pain_level: item.painLevel,
      fatigue_level: item.fatigueLevel,
      acne_severity: 1,
      sleep_hours: item.sleepHours,
      mood_category: (item.mood.toLowerCase() as PcosMoodCategory) || 'steady',
      is_synthetic_data: true,
      created_at: `${item.logDate}T09:00:00.000Z`,
      updated_at: `${item.logDate}T09:00:00.000Z`,
    }))
  );

  const requestSeqRef = useRef(0);

  const {
    status: pcosResourceStatus,
    items: verifiedPcosResources,
    hasMore,
    loadingMore,
    errorMessage,
    reload,
    loadMore,
  } = useVerifiedResources<VerifiedPcosResource>({
    endpoint: '/api/resources/pcos',
    limit: 10,
  });

  const dateValidationError = useMemo(
    () => validatePcosDateFilterRange(startDate, endDate),
    [endDate, startDate]
  );

  const loadPcosAnalytics = useCallback(async () => {
    const token = session?.access_token;
    if (!token) {
      setPcosData(null);
      setPcosLoading(false);
      return;
    }

    if (dateValidationError) {
      setPcosError(dateValidationError);
      setPcosLoading(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    setPcosLoading(true);
    setPcosError(null);

    const params = buildPcosQuerySearchParams(startDate, endDate, 120, 0);

    try {
      const response = await fetch(`/api/pcos/logs?${params.toString()}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (seq !== requestSeqRef.current) return;

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | PcosAnalyticsResponse
        | { error?: string }
        | null;

      if (!response.ok || !payload || !('logs' in payload)) {
        setPcosError(
          (payload as { error?: string } | null)?.error ||
            'Unable to load synthetic PCOS logs from PostgreSQL.'
        );
        return;
      }

      setPcosData(payload);
    } catch {
      if (seq !== requestSeqRef.current) return;
      setPcosError('Network error while connecting to PCOS analytics API.');
    } finally {
      if (seq === requestSeqRef.current) {
        setPcosLoading(false);
      }
    }
  }, [
    dateValidationError,
    endDate,
    handleSessionExpired,
    refreshNonce,
    session?.access_token,
    startDate,
  ]);

  useEffect(() => {
    void loadPcosAnalytics();
  }, [loadPcosAnalytics]);

  // Never mix Day 1 previewLogs into authenticated views
  const activeViewData = useMemo(() => {
    if (session?.access_token) {
      return pcosData ?? EMPTY_PCOS_VIEW_DATA;
    }
    return computePreviewPcosViewData(previewLogs, startDate, endDate);
  }, [endDate, pcosData, previewLogs, session?.access_token, startDate]);

  const handleResetDateFilter = () => {
    setStartDate('');
    setEndDate('');
    setPcosError(null);
    setRefreshNonce((n) => n + 1);
  };

  const handleAddSyntheticLog = async (e: FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);

    const payload = {
      log_date: logDate,
      cycle_day: cycleDay.trim() === '' ? null : Number(cycleDay),
      pain_level: painLevel.trim() === '' ? null : Number(painLevel),
      fatigue_level: fatigueLevel.trim() === '' ? null : Number(fatigueLevel),
      acne_severity: acneSeverity.trim() === '' ? null : Number(acneSeverity),
      sleep_hours: sleepHours.trim() === '' ? null : Number(sleepHours),
      mood_category: moodCategory === '' ? null : moodCategory,
    };

    if (!session?.access_token) {
      const entry: PcosLogRecord = {
        id: `syn-preview-${Date.now()}`,
        user_id: 'synthetic-preview-user',
        log_date: payload.log_date,
        cycle_day: payload.cycle_day,
        pain_level: payload.pain_level,
        fatigue_level: payload.fatigue_level,
        acne_severity: payload.acne_severity,
        sleep_hours: payload.sleep_hours,
        mood_category: payload.mood_category,
        is_synthetic_data: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setPreviewLogs((prev) => [entry, ...prev]);
      setFormFeedback({
        type: 'success',
        message: 'Added fictional entry to in-memory preview (sign in to persist to PostgreSQL).',
      });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/pcos/logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const body = (await response.json().catch(() => null)) as
        | { log?: PcosLogRecord; error?: string }
        | null;

      if (!response.ok || !body?.log) {
        setFormFeedback({
          type: 'error',
          message: body?.error || 'Unable to save synthetic PCOS log entry.',
        });
        return;
      }

      setFormFeedback({
        type: 'success',
        message: `Saved synthetic demonstration entry for ${body.log.log_date} to PostgreSQL under RLS.`,
      });
      await loadPcosAnalytics();
    } catch {
      setFormFeedback({
        type: 'error',
        message: 'Network error while saving synthetic PCOS entry.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!session?.access_token) {
      setPreviewLogs((prev) => prev.filter((l) => l.id !== id));
      return;
    }

    setDeletingId(id);
    setFormFeedback(null);
    try {
      const response = await fetch(`/api/pcos/logs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setFormFeedback({
          type: 'error',
          message: body?.error || 'Unable to remove synthetic entry.',
        });
        return;
      }
      await loadPcosAnalytics();
    } finally {
      setDeletingId(null);
    }
  };

  const symptomFrequencyBars = useMemo(
    () =>
      activeViewData.charts.symptomFrequency.map((item) => ({
        id: item.key,
        label: item.label,
        secondaryLabel:
          item.averageValue !== null
            ? `Avg ${item.averageValue}${item.unit} across ${item.recordedCount} logged`
            : `${item.recordedCount} entries logged`,
        value: item.activeSymptomCount,
        tooltipDetail: `${item.activeSymptomCount} active occurrences out of ${item.recordedCount} recorded measurements (unlogged fields omitted from averages).`,
      })),
    [activeViewData.charts.symptomFrequency]
  );

  const hasActiveDateFilter = Boolean(startDate || endDate);

  return (
    <div className="space-y-6">
      {/* Header + Editorial Image */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-[#5B4B9E]">
            Educational Health Catalog (Firestore) · Synthetic PCOS Analytics (PostgreSQL RLS)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            Women’s Health &amp; PCOS Support
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Polycystic Ovary Syndrome (PCOS) is a common hormonal condition affecting
            ovulation, metabolic health, energy, and skin. Explore evidence-based
            educational summaries and interactive symptom visualizations built exclusively
            from clearly labelled fictional test records.
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[220px] bg-[#EFEBF9]">
          <SafeImage
            src="/src/assets/images/safestride_pcos_wellness_1795993019483.jpg"
            alt="Minimalist wellness journal, herbal tea cup, and lavender sprig on stone surface"
            fallbackTitle="Women's Health & PCOS Wellness"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <NoticeBanner variant="synthetic" title="Synthetic Demonstration Data &amp; Medical Disclaimer">
        All symptom records and analytics below use{' '}
        <strong>fictional synthetic test data only</strong> (<code className="font-mono text-xs">is_synthetic_data = true</code>).
        External clinical PCOS datasets are strictly excluded. SafeStride does{' '}
        <strong>not</strong> provide medical diagnosis, disease prediction, risk scoring,
        or treatment advice. Consult a qualified clinician for health evaluation.
      </NoticeBanner>

      {/* Verified Firestore PCOS Educational Resources */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#101A33]">
                Verified PCOS Educational Guides (Firestore)
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569]">
              Fetched from <code className="font-mono text-xs">/api/resources/pcos</code>.
              Personal PCOS symptom logs are excluded from Firestore by architecture policy.
            </p>
          </div>
          {pcosResourceStatus !== 'unauthenticated' && (
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Guides
            </button>
          )}
        </div>

        {pcosResourceStatus === 'unauthenticated' && (
          <NoticeBanner title="Sign In to Query Verified PCOS Guides">
            Sign in to query verified PCOS educational documents from Firestore.
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'loading' && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            Loading verified PCOS educational guides from the backend catalog...
          </div>
        )}

        {pcosResourceStatus === 'unavailable' && (
          <NoticeBanner title="Verified PCOS Firestore Catalog Unavailable (HTTP 503)">
            {errorMessage ||
              'Server-side Firestore credentials are not configured or Firestore is temporarily unreachable.'}
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'error' && (
          <NoticeBanner title="Unable to Load Verified PCOS Guides">
            {errorMessage || 'An error occurred while loading verified PCOS guides.'}
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'empty' && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            No published, verified PCOS educational guides are currently stored in Firestore.
          </div>
        )}

        {pcosResourceStatus === 'page_excluded_has_more' && hasMore && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 space-y-3 text-sm text-[#475569]">
            <p>
              No eligible records appeared on the current page after runtime verification
              filtering, but additional records remain in Firestore.
            </p>
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#EFEBF9]/40 disabled:opacity-60 cursor-pointer"
            >
              {loadingMore ? 'Checking next page...' : 'Check next page of PCOS guides'}
            </button>
          </div>
        )}

        {pcosResourceStatus === 'ready' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {verifiedPcosResources.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#5B4B9E]">
                        {PCOS_CATEGORY_LABELS[item.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{item.language}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#101A33]">{item.title}</h3>
                    <p className="text-sm text-[#475569] leading-relaxed">{item.summary}</p>
                    {item.key_points && item.key_points.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {item.key_points.map((pt, idx) => (
                          <li key={idx} className="text-sm text-[#334155] flex items-start gap-2">
                            <span className="text-[#5B4B9E] font-bold" aria-hidden="true">
                              —
                            </span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="text-xs text-[#475569] bg-white rounded-lg px-3 py-2 border border-[#DDD5F2]">
                      <strong className="text-[#101A33]">Medical disclaimer:</strong>{' '}
                      {item.medical_disclaimer}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#DDD5F2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span>
                      Verified: {item.source_name} ·{' '}
                      {new Date(item.last_verified_at).toLocaleDateString()}
                    </span>
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#5B4B9E] hover:text-[#483A84] underline underline-offset-2"
                    >
                      Source
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>

            {hasMore && (
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
              >
                {loadingMore ? 'Loading more...' : 'Load more verified PCOS guides'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* PCOS Interactive Analytics & Symptom Tracker */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#101A33]">
                PCOS Symptom Tracker &amp; Interactive Analytics (Synthetic Only)
              </h2>
            </div>
            <p className="text-sm text-[#475569]">
              {session?.access_token
                ? 'Connected to authenticated PostgreSQL public.pcos_logs under Row-Level Security (is_synthetic_data = true enforced).'
                : 'Showing local Day 1 synthetic preview entries.'}
            </p>
          </div>
          {session?.access_token && (
            <button
              type="button"
              onClick={() => void loadPcosAnalytics()}
              disabled={pcosLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DDD5F2] text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 self-start sm:self-center cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${pcosLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh Synthetic Logs
            </button>
          )}
        </div>

        {/* Prominent Date Range Filter Bar */}
        <div className="rounded-xl bg-[#F8F6FC] border-2 border-[#DDD5F2] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#101A33]">
              <Filter className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
              <span>Filter Synthetic Symptom Records by Date Range</span>
              {pcosLoading && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5B4B9E]" aria-hidden="true" />
              )}
            </div>
            <button
              type="button"
              onClick={handleResetDateFilter}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#101A33] text-white text-xs font-semibold hover:bg-[#1A294D] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Date Filter
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label
                htmlFor="pcos-filter-start"
                className="block text-xs font-semibold text-[#101A33] mb-1"
              >
                Start Date (From)
              </label>
              <input
                id="pcos-filter-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5F2] bg-white px-3 py-2 text-xs font-mono text-[#101A33] focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="pcos-filter-end"
                className="block text-xs font-semibold text-[#101A33] mb-1"
              >
                End Date (To)
              </label>
              <input
                id="pcos-filter-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5F2] bg-white px-3 py-2 text-xs font-mono text-[#101A33] focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 text-xs text-[#475569] bg-white rounded-lg border border-[#EFEBF9] px-3 py-2">
              <p className="font-semibold text-[#101A33]">
                {hasActiveDateFilter
                  ? `Active filter: ${startDate || 'Earliest'} to ${endDate || 'Latest'}`
                  : 'Showing all recorded synthetic dates'}
              </p>
              <p>
                Summary cards and all 4 charts aggregate{' '}
                <strong>{activeViewData.summary.totalRecords}</strong> matching records
                {activeViewData.pagination.totalMatching > activeViewData.logs.length
                  ? ` (table displays ${activeViewData.logs.length} most recent entries).`
                  : '.'}
                {activeViewData.pagination.isTruncated &&
                  ` Capped at 5,000 records out of ${activeViewData.pagination.totalMatching}.`}
              </p>
            </div>
          </div>
        </div>

        {pcosError && (
          <NoticeBanner variant="synthetic" title="PCOS Date Filter or API Notice">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{pcosError}</span>
              <button
                type="button"
                onClick={handleResetDateFilter}
                className="px-3 py-1 rounded-lg bg-[#101A33] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Date Filter
              </button>
            </div>
          </NoticeBanner>
        )}

        {/* Synthetic Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5">
            <p className="text-xs text-[#64748B]">Matching Synthetic Logs</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {activeViewData.summary.totalRecords}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5">
            <p className="text-xs text-[#64748B]">Avg Pain (Synthetic)</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {activeViewData.summary.avgPainLevel !== null
                ? `${activeViewData.summary.avgPainLevel.toFixed(1)}/10`
                : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5">
            <p className="text-xs text-[#64748B]">Avg Fatigue (Synthetic)</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {activeViewData.summary.avgFatigueLevel !== null
                ? `${activeViewData.summary.avgFatigueLevel.toFixed(1)}/10`
                : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5">
            <p className="text-xs text-[#64748B]">Avg Sleep (Synthetic)</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {activeViewData.summary.avgSleepHours !== null
                ? `${activeViewData.summary.avgSleepHours.toFixed(1)}h`
                : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5 col-span-2 sm:col-span-1">
            <p className="text-xs text-[#64748B]">Latest Cycle Day</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {activeViewData.summary.latestCycleDay !== null
                ? `Day ${activeViewData.summary.latestCycleDay}`
                : 'N/A'}
            </p>
          </div>
        </div>

        {/* 4 Interactive Synthetic Analytics Charts */}
        {pcosLoading && !pcosData ? (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-6 flex items-center justify-center gap-2 text-sm text-[#475569]">
            <Loader2 className="w-4 h-4 animate-spin text-[#5B4B9E]" aria-hidden="true" />
            <span>Loading synthetic PCOS symptom analytics...</span>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* 1. Symptom Frequency Bar Chart */}
              <HorizontalBarChart
                title="Symptom Frequency (Synthetic Records)"
                subtitle="Counts recorded non-zero symptom occurrences (pain, fatigue, acne) and logged cycle/sleep/mood metrics."
                unitLabel="entries"
                items={symptomFrequencyBars}
                fixedMaxValue={Math.max(5, activeViewData.summary.totalRecords)}
                emptyMessage="No synthetic symptom entries recorded within this date range."
              />

              {/* 2. Pain & Fatigue Intensity Trend Chart */}
              <MultiLineTrendChart
                title="Pain &amp; Fatigue Intensity Trend (Synthetic Records)"
                subtitle="Chronological 0–10 intensity series. Unlogged metrics remain null rather than zero."
                yAxisLabel="Severity (0–10)"
                unitSuffix="/10"
                fixedMaxY={10}
                xLabels={activeViewData.charts.painTrend.map((p) => p.date.slice(5))}
                series={[
                  {
                    id: 'pain',
                    label: 'Pain Level (0–10)',
                    points: activeViewData.charts.painTrend.map((p) => ({
                      xLabel: p.date.slice(5),
                      value: p.pain_level,
                    })),
                  },
                  {
                    id: 'fatigue',
                    label: 'Fatigue Level (0–10)',
                    points: activeViewData.charts.painTrend.map((p) => ({
                      xLabel: p.date.slice(5),
                      value: p.fatigue_level,
                    })),
                  },
                ]}
                ariaLabel="Pain and fatigue intensity trend across synthetic PCOS logs"
                emptyMessage="No pain or fatigue measurements found in the selected date range."
              />
            </div>

            {/* 3. Menstrual Cycle History Visualization */}
            <CycleHistoryChart points={activeViewData.charts.cycleHistory} />

            {/* 4. Symptom Severity Distribution */}
            <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 sm:p-5 space-y-4">
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-[#101A33]">
                  Symptom Severity Distribution (Synthetic Records)
                </h3>
                <p className="text-xs text-[#475569]">
                  Distribution across None (0), Mild, Moderate, and Severe bands over recorded
                  non-null entries (zero is counted distinctly from unlogged metrics).
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeViewData.charts.severityDistribution.map((dist) => {
                  const totalMetric = dist.buckets.reduce((s, b) => s + b.count, 0);
                  return (
                    <div
                      key={dist.metric}
                      className="rounded-xl bg-white border border-[#EFEBF9] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-[#101A33]">
                          {dist.metricLabel}
                        </h4>
                        <span className="text-xs font-mono text-[#64748B]">
                          n={totalMetric}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {dist.buckets.map((bucket) => {
                          const pct =
                            totalMetric > 0
                              ? Math.round((bucket.count / totalMetric) * 100)
                              : 0;
                          return (
                            <div key={bucket.band} className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-[#334155] font-medium">
                                  {bucket.band}
                                </span>
                                <span className="font-mono tabular-nums text-[#101A33]">
                                  {bucket.count} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#EFEBF9] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#5B4B9E]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Synthetic Entry Creation Form (Schema-Aligned, No Notes Field) */}
        <form
          onSubmit={(e) => void handleAddSyntheticLog(e)}
          className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 sm:p-5 space-y-4"
        >
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#101A33]">
              Add Fictional Synthetic PCOS Entry
            </h3>
            <p className="text-xs text-[#475569]">
              Leave any optional metric blank to record <code className="font-mono">null</code>{' '}
              (unrecorded), distinct from an explicit <code className="font-mono">0</code>{' '}
              symptom rating. Free-text notes are omitted by schema policy.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="space-y-1 col-span-2 sm:col-span-2 lg:col-span-1">
              <label htmlFor="pcos-date" className="block text-xs font-medium text-[#101A33]">
                Log Date
              </label>
              <input
                id="pcos-date"
                type="date"
                required
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-2.5 py-2 text-xs font-mono focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="pcos-cycle" className="block text-xs font-medium text-[#101A33]">
                Cycle Day (1–180)
              </label>
              <input
                id="pcos-cycle"
                type="number"
                min={1}
                max={180}
                value={cycleDay}
                onChange={(e) => setCycleDay(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="pcos-pain" className="block text-xs font-medium text-[#101A33]">
                Pain (0–10)
              </label>
              <input
                id="pcos-pain"
                type="number"
                min={0}
                max={10}
                value={painLevel}
                onChange={(e) => setPainLevel(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="pcos-fatigue" className="block text-xs font-medium text-[#101A33]">
                Fatigue (0–10)
              </label>
              <input
                id="pcos-fatigue"
                type="number"
                min={0}
                max={10}
                value={fatigueLevel}
                onChange={(e) => setFatigueLevel(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="pcos-acne" className="block text-xs font-medium text-[#101A33]">
                Acne (0–5)
              </label>
              <input
                id="pcos-acne"
                type="number"
                min={0}
                max={5}
                value={acneSeverity}
                onChange={(e) => setAcneSeverity(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="pcos-sleep" className="block text-xs font-medium text-[#101A33]">
                Sleep (hrs)
              </label>
              <input
                id="pcos-sleep"
                type="number"
                step="0.5"
                min={0}
                max={24}
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>

            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label htmlFor="pcos-mood" className="block text-xs font-medium text-[#101A33]">
                Mood
              </label>
              <select
                id="pcos-mood"
                value={moodCategory}
                onChange={(e) => setMoodCategory(e.target.value as PcosMoodCategory | '')}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm focus:border-[#5B4B9E] focus:outline-none"
              >
                <option value="">Not recorded</option>
                {MOOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {formFeedback ? (
              <p
                className={`text-xs font-medium ${
                  formFeedback.type === 'error' ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                }`}
              >
                {formFeedback.message}
              </p>
            ) : (
              <span className="text-xs text-[#64748B]">
                Protected by <code className="font-mono">is_synthetic_data = true</code> database check constraint.
              </span>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#101A33] text-white text-sm font-semibold hover:bg-[#1A294D] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {submitting ? 'Saving Synthetic Entry...' : 'Add Synthetic Entry'}
            </button>
          </div>
        </form>

        {/* Tabular Synthetic Records */}
        <div className="overflow-x-auto border border-[#EFEBF9] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#EFEBF9] bg-[#F8F6FC] text-xs font-semibold text-[#475569]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Cycle Day</th>
                <th className="py-3 px-4 text-right">Pain</th>
                <th className="py-3 px-4 text-right">Fatigue</th>
                <th className="py-3 px-4 text-right">Acne</th>
                <th className="py-3 px-4 text-right">Sleep</th>
                <th className="py-3 px-4">Mood</th>
                <th className="py-3 px-4">Flag</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBF9]">
              {activeViewData.logs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 px-4 text-center text-sm text-[#64748B]">
                    {pcosLoading
                      ? 'Loading synthetic PCOS logs...'
                      : 'No synthetic PCOS logs exist for the selected date range yet. Add a fictional test entry above or reset the date filter.'}
                  </td>
                </tr>
              ) : (
                activeViewData.logs.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8F6FC]/60">
                    <td className="py-3 px-4 font-mono text-xs text-[#101A33] tabular-nums whitespace-nowrap">
                      {row.log_date}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.cycle_day !== null ? row.cycle_day : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.pain_level !== null ? `${row.pain_level}/10` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.fatigue_level !== null ? `${row.fatigue_level}/10` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.acne_severity !== null ? `${row.acne_severity}/5` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.sleep_hours !== null ? `${row.sleep_hours.toFixed(1)}h` : '—'}
                    </td>
                    <td className="py-3 px-4 capitalize text-[#334155]">
                      {row.mood_category ?? '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#5B4B9E]">
                      synthetic
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => void handleDeleteLog(row.id)}
                        aria-label={`Delete synthetic entry for ${row.log_date}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#475569] hover:text-[#B91C1C] hover:border-red-200 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* PCOS Key Clinical Facts (Day 1 Static Overview Cards Preserved) */}
      <section className="space-y-3">
        <p className="text-xs font-semibold text-[#64748B]">
          Day 1 Static Reference Summary (Local UI Overview — Not Live Firestore Data)
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-2">
            <h2 className="text-base font-semibold text-[#101A33]">Common Signs</h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Irregular or absent periods, elevated androgen indicators (such as acne or
              excess facial/body hair), and polycystic ovarian morphology on ultrasound.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-2">
            <h2 className="text-base font-semibold text-[#101A33]">
              Why Structured Tracking Helps
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Consistent cycle, pain, fatigue, and sleep logs help clinicians evaluate
              patterns over 3–6 months rather than relying on memory alone.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-2">
            <h2 className="text-base font-semibold text-[#101A33]">Care Pathways</h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Evidence-based management combines individualized nutrition, physical
              activity, sleep support, and targeted medical therapy guided by a clinician.
            </p>
          </div>
        </div>
      </section>

      <CitationList heading="Verified Clinical Reference Sources (PCOS)" sources={HEALTH_SOURCES} />
    </div>
  );
}
