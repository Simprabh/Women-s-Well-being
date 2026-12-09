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

  const [pcosData, setPcosData] = useState<PcosAnalyticsResponse | null>(null);
  const [pcosLoading, setPcosLoading] = useState(false);
  const [pcosError, setPcosError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [refreshNonce, setRefreshNonce] = useState(0);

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
            'Unable to load synthetic PCOS logs right now.'
        );
        return;
      }

      setPcosData(payload);
    } catch {
      if (seq !== requestSeqRef.current) return;
      setPcosError('Connection issue while loading PCOS wellness charts.');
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
        message: 'Added sample entry to your session preview.',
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
          message: body?.error || 'Unable to save sample PCOS entry.',
        });
        return;
      }

      setFormFeedback({
        type: 'success',
        message: `Saved sample demonstration entry for ${body.log.log_date}.`,
      });
      await loadPcosAnalytics();
    } catch {
      setFormFeedback({
        type: 'error',
        message: 'Connection error while saving sample PCOS entry.',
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
          message: body?.error || 'Unable to remove sample entry.',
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

  const inputClass =
    'w-full min-h-[42px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] px-3 py-2 text-sm text-[#1E293B] dark:text-[#F5F3FF] focus:border-[#6D28D9] dark:focus:border-[#A78BFA] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header + Editorial Image */}
      <section className="rounded-2xl bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] text-white border border-[#3B2B5E] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-md">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold tracking-wide text-[#F9A8D4]">
            Women’s Health Education &amp; Wellness Tracker
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            Women’s Health &amp; PCOS Support
          </h1>
          <p className="text-sm sm:text-base text-[#E2D9F3] leading-relaxed">
            Polycystic Ovary Syndrome (PCOS) is a common hormonal condition affecting
            ovulation, metabolic health, energy, and skin. Explore clinically reviewed
            guides and interactive symptom trends powered by clearly labelled sample test
            records.
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[220px] bg-[#201633] relative">
          <SafeImage
            src="/src/assets/images/safestride_pcos_wellness_1795993019483.jpg"
            alt="Minimalist wellness journal, herbal tea cup, and lavender sprig on stone surface"
            fallbackTitle="Women's Health & PCOS Wellness"
            className="w-full h-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F24]/45 via-transparent to-transparent" />
        </div>
      </section>

      <NoticeBanner variant="synthetic" title="Synthetic Demonstration Data &amp; Medical Disclaimer">
        All symptom records and wellness charts below use{' '}
        <strong>fictional sample data only</strong> (
        <code className="font-mono text-xs">is_synthetic_data = true</code>). Real patient
        datasets are never used. SafeStride does <strong>not</strong> provide medical
        diagnosis, disease prediction, or treatment advice. Consult a qualified clinician
        for health evaluation.
      </NoticeBanner>

      {/* Verified PCOS Educational Guides */}
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E84C88]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
                Verified PCOS Educational Guides
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#C4B5FD]">
              Clinically cited guidance from WHO, NIH, NHS, and ACOG.
            </p>
          </div>
          {pcosResourceStatus !== 'unauthenticated' && (
            <button
              type="button"
              onClick={reload}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-medium text-[#1E293B] dark:text-white hover:border-[#6D28D9] dark:hover:border-[#A78BFA] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Guides
            </button>
          )}
        </div>

        {pcosResourceStatus === 'unauthenticated' && (
          <NoticeBanner title="Sign In to View Verified PCOS Guides">
            Sign in to view the full library of verified PCOS educational guides.
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'loading' && (
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            Loading verified PCOS educational guides...
          </div>
        )}

        {pcosResourceStatus === 'unavailable' && (
          <NoticeBanner title="Verified Guides Temporarily Unavailable">
            {errorMessage ||
              'Additional guides are temporarily unavailable. Please try again shortly.'}
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'error' && (
          <NoticeBanner title="Unable to Load Verified PCOS Guides">
            {errorMessage || 'An issue occurred while loading verified PCOS guides.'}
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'empty' && (
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            No published verified PCOS guides are currently available.
          </div>
        )}

        {pcosResourceStatus === 'page_excluded_has_more' && hasMore && (
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-3 text-sm text-[#475569] dark:text-[#C4B5FD]">
            <p>Additional verified PCOS guides are available to load.</p>
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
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
                  className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                      <span className="font-semibold text-[#E84C88]">
                        {PCOS_CATEGORY_LABELS[item.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{item.language}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                      {item.summary}
                    </p>
                    {item.key_points && item.key_points.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {item.key_points.map((pt, idx) => (
                          <li
                            key={idx}
                            className="text-sm text-[#334155] dark:text-[#D8CEEE] flex items-start gap-2"
                          >
                            <span className="text-[#E84C88] font-bold" aria-hidden="true">
                              —
                            </span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="text-xs text-[#475569] dark:text-[#C4B5FD] bg-white dark:bg-[#201633] rounded-lg px-3 py-2 border border-[#DDD6FE] dark:border-[#3B2B5E]">
                      <strong className="text-[#1E293B] dark:text-white">Medical note:</strong>{' '}
                      {item.medical_disclaimer}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#DDD6FE] dark:border-[#3B2B5E] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                    <span>
                      Source: {item.source_name} ·{' '}
                      {new Date(item.last_verified_at).toLocaleDateString()}
                    </span>
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#6D28D9] dark:text-[#A78BFA] hover:underline underline-offset-2"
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
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
              >
                {loadingMore ? 'Loading more...' : 'Load more verified PCOS guides'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* PCOS Interactive Analytics & Symptom Tracker */}
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#E84C88]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
                PCOS Symptom Tracker &amp; Wellness Insights (Sample Data)
              </h2>
            </div>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
              {session?.access_token
                ? 'Reviewing your saved demonstration wellness entries (fictional sample metrics only).'
                : 'Showing local sample wellness entries.'}
            </p>
          </div>
          {session?.access_token && (
            <button
              type="button"
              onClick={() => void loadPcosAnalytics()}
              disabled={pcosLoading}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white hover:border-[#6D28D9] dark:hover:border-[#A78BFA] disabled:opacity-60 self-start sm:self-center cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${pcosLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh Entries
            </button>
          )}
        </div>

        {/* Date Range Filter Bar */}
        <div className="rounded-2xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1E293B] dark:text-white">
              <Filter className="w-4 h-4 text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
              <span>Filter Sample Entries by Date Range</span>
              {pcosLoading && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
              )}
            </div>
            <button
              type="button"
              onClick={handleResetDateFilter}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Date Filter
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label
                htmlFor="pcos-filter-start"
                className="block text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] mb-1"
              >
                Start Date (From)
              </label>
              <input
                id="pcos-filter-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="pcos-filter-end"
                className="block text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] mb-1"
              >
                End Date (To)
              </label>
              <input
                id="pcos-filter-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2 text-xs text-[#475569] dark:text-[#C4B5FD] bg-white dark:bg-[#201633] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] px-3.5 py-2.5">
              <p className="font-semibold text-[#1E293B] dark:text-white">
                {hasActiveDateFilter
                  ? `Active filter: ${startDate || 'Earliest'} to ${endDate || 'Latest'}`
                  : 'Showing all recorded sample dates'}
              </p>
              <p>
                Summary cards and charts reflect{' '}
                <strong>{activeViewData.summary.totalRecords}</strong> matching entries
                {activeViewData.pagination.totalMatching > activeViewData.logs.length
                  ? ` (displaying ${activeViewData.logs.length} most recent).`
                  : '.'}
                {activeViewData.pagination.isTruncated &&
                  ` Displaying up to 5,000 entries of ${activeViewData.pagination.totalMatching}.`}
              </p>
            </div>
          </div>
        </div>

        {pcosError && (
          <NoticeBanner variant="synthetic" title="Date Filter or Sync Notice">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{pcosError}</span>
              <button
                type="button"
                onClick={handleResetDateFilter}
                className="px-3 py-1.5 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Date Filter
              </button>
            </div>
          </NoticeBanner>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">Sample Logs</p>
            <p className="text-lg font-bold font-mono text-[#1E293B] dark:text-white tabular-nums mt-0.5">
              {activeViewData.summary.totalRecords}
            </p>
          </div>
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">Avg Pain (Sample)</p>
            <p className="text-lg font-bold font-mono text-[#1E293B] dark:text-white tabular-nums mt-0.5">
              {activeViewData.summary.avgPainLevel !== null
                ? `${activeViewData.summary.avgPainLevel.toFixed(1)}/10`
                : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">Avg Fatigue (Sample)</p>
            <p className="text-lg font-bold font-mono text-[#1E293B] dark:text-white tabular-nums mt-0.5">
              {activeViewData.summary.avgFatigueLevel !== null
                ? `${activeViewData.summary.avgFatigueLevel.toFixed(1)}/10`
                : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">Avg Sleep (Sample)</p>
            <p className="text-lg font-bold font-mono text-[#1E293B] dark:text-white tabular-nums mt-0.5">
              {activeViewData.summary.avgSleepHours !== null
                ? `${activeViewData.summary.avgSleepHours.toFixed(1)}h`
                : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5 col-span-2 sm:col-span-1">
            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">Latest Cycle Day</p>
            <p className="text-lg font-bold font-mono text-[#E84C88] tabular-nums mt-0.5">
              {activeViewData.summary.latestCycleDay !== null
                ? `Day ${activeViewData.summary.latestCycleDay}`
                : 'N/A'}
            </p>
          </div>
        </div>

        {/* 4 Interactive Analytics Charts */}
        {pcosLoading && !pcosData ? (
          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 flex items-center justify-center gap-2 text-sm text-[#475569] dark:text-[#C4B5FD]">
            <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
            <span>Loading PCOS wellness charts...</span>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <HorizontalBarChart
                title="Symptom Frequency (Sample Records)"
                subtitle="Counts recorded symptom occurrences (pain, fatigue, acne) and logged cycle, sleep, and mood entries."
                unitLabel="entries"
                items={symptomFrequencyBars}
                fixedMaxValue={Math.max(5, activeViewData.summary.totalRecords)}
                emptyMessage="No sample symptom entries recorded within this date range."
              />

              <MultiLineTrendChart
                title="Pain &amp; Fatigue Intensity Trend (Sample Records)"
                subtitle="Chronological 0–10 intensity series. Unlogged days remain blank rather than zero."
                yAxisLabel="Severity (0–10)"
                unitSuffix="/10"
                fixedMaxY={10}
                xLabels={activeViewData.charts.painTrend.map((p) => p.date.slice(5))}
                series={[
                  {
                    id: 'pain',
                    label: 'Pain Level (0–10)',
                    color: '#E84C88',
                    points: activeViewData.charts.painTrend.map((p) => ({
                      xLabel: p.date.slice(5),
                      value: p.pain_level,
                    })),
                  },
                  {
                    id: 'fatigue',
                    label: 'Fatigue Level (0–10)',
                    color: '#6D28D9',
                    points: activeViewData.charts.painTrend.map((p) => ({
                      xLabel: p.date.slice(5),
                      value: p.fatigue_level,
                    })),
                  },
                ]}
                ariaLabel="Pain and fatigue intensity trend across sample PCOS logs"
                emptyMessage="No pain or fatigue measurements found in the selected date range."
              />
            </div>

            <CycleHistoryChart points={activeViewData.charts.cycleHistory} />

            {/* Symptom Severity Distribution */}
            <div className="rounded-2xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 sm:p-5 space-y-4">
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
                  Symptom Severity Distribution (Sample Records)
                </h3>
                <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                  Distribution across None (0), Mild, Moderate, and Severe bands over recorded
                  entries.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeViewData.charts.severityDistribution.map((dist) => {
                  const totalMetric = dist.buckets.reduce((s, b) => s + b.count, 0);
                  return (
                    <div
                      key={dist.metric}
                      className="rounded-xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-[#1E293B] dark:text-white">
                          {dist.metricLabel}
                        </h4>
                        <span className="text-xs font-mono text-[#64748B] dark:text-[#A78BFA] tabular-nums">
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
                                <span className="text-[#334155] dark:text-[#D8CEEE] font-medium">
                                  {bucket.band}
                                </span>
                                <span className="font-mono tabular-nums text-[#1E293B] dark:text-white">
                                  {bucket.count} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#EDE9FE] dark:bg-[#2D2047] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#E84C88] to-[#6D28D9]"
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

        {/* Synthetic Entry Creation Form */}
        <form
          onSubmit={(e) => void handleAddSyntheticLog(e)}
          className="rounded-2xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 sm:p-5 space-y-4"
        >
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
              Add Sample PCOS Wellness Entry
            </h3>
            <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
              Leave any optional rating blank if unrecorded. Free-text personal notes are
              intentionally omitted for privacy.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="space-y-1 col-span-2 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="pcos-date"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Log Date
              </label>
              <input
                id="pcos-date"
                type="date"
                required
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pcos-cycle"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Cycle Day (1–180)
              </label>
              <input
                id="pcos-cycle"
                type="number"
                min={1}
                max={180}
                value={cycleDay}
                onChange={(e) => setCycleDay(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pcos-pain"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Pain (0–10)
              </label>
              <input
                id="pcos-pain"
                type="number"
                min={0}
                max={10}
                value={painLevel}
                onChange={(e) => setPainLevel(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pcos-fatigue"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Fatigue (0–10)
              </label>
              <input
                id="pcos-fatigue"
                type="number"
                min={0}
                max={10}
                value={fatigueLevel}
                onChange={(e) => setFatigueLevel(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pcos-acne"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Acne (0–5)
              </label>
              <input
                id="pcos-acne"
                type="number"
                min={0}
                max={5}
                value={acneSeverity}
                onChange={(e) => setAcneSeverity(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pcos-sleep"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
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
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label
                htmlFor="pcos-mood"
                className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Mood
              </label>
              <select
                id="pcos-mood"
                value={moodCategory}
                onChange={(e) => setMoodCategory(e.target.value as PcosMoodCategory | '')}
                className={inputClass}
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
                  formFeedback.type === 'error'
                    ? 'text-[#DC2626] dark:text-red-400'
                    : 'text-[#15803D] dark:text-emerald-400'
                }`}
              >
                {formFeedback.message}
              </p>
            ) : (
              <span className="text-xs text-[#64748B] dark:text-[#A78BFA]">
                Strictly flagged as synthetic demonstration data (no medical records).
              </span>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {submitting ? 'Saving Sample Entry...' : 'Add Sample Entry'}
            </button>
          </div>
        </form>

        {/* Tabular Sample Records */}
        <div className="overflow-x-auto border border-[#DDD6FE] dark:border-[#3B2B5E] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Cycle Day</th>
                <th className="py-3 px-4 text-right">Pain</th>
                <th className="py-3 px-4 text-right">Fatigue</th>
                <th className="py-3 px-4 text-right">Acne</th>
                <th className="py-3 px-4 text-right">Sleep</th>
                <th className="py-3 px-4">Mood</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9FE] dark:divide-[#3B2B5E]">
              {activeViewData.logs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 px-4 text-center text-sm text-[#64748B] dark:text-[#A78BFA]">
                    {pcosLoading
                      ? 'Loading sample PCOS logs...'
                      : 'No sample entries match the selected date range. Add a test entry above or reset the date filter.'}
                  </td>
                </tr>
              ) : (
                activeViewData.logs.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-[#F5F3FF]/60 dark:hover:bg-[#2D2047]/40 text-[#1E293B] dark:text-[#F5F3FF]"
                  >
                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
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
                    <td className="py-3 px-4 capitalize text-[#334155] dark:text-[#D8CEEE]">
                      {row.mood_category ?? '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#6D28D9] dark:text-[#A78BFA]">
                      sample
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => void handleDeleteLog(row.id)}
                        aria-label={`Delete sample entry for ${row.log_date}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] text-xs font-medium text-[#475569] dark:text-[#C4B5FD] hover:text-[#DC2626] dark:hover:text-red-300 hover:border-red-300 disabled:opacity-50 cursor-pointer"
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

      {/* PCOS Key Clinical Facts */}
      <section className="space-y-3">
        <p className="text-xs font-semibold text-[#581845] dark:text-[#E84C88]">
          Quick Clinical Overview
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-2 shadow-xs">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Common Signs
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
              Irregular or absent periods, elevated androgen indicators (such as acne or
              excess facial/body hair), and polycystic ovarian morphology on ultrasound.
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-2 shadow-xs">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Why Structured Tracking Helps
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
              Consistent cycle, pain, fatigue, and sleep logs help clinicians evaluate
              patterns over 3–6 months rather than relying on memory alone.
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-2 shadow-xs">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Care Pathways
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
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
