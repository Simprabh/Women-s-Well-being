import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Database,
  ExternalLink,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  GbvAnalyticsQueryResponse,
  GbvAnalyticsSummaryResponse,
  GbvMeasurementUnit,
} from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import {
  MultiLineTrendChart,
  type MultiLineSeries,
} from '../../components/charts/MultiLineTrendChart';
import {
  HorizontalBarChart,
  type HorizontalBarDatum,
} from '../../components/charts/HorizontalBarChart';
import {
  applyIndicatorSelection,
  applySingleYearChange,
  applyYearModeChange,
  applyYearRangeChange,
  buildGbvQuerySearchParams,
  createDefaultGbvFilterState,
  getCompatibleComparisonYears,
  getIndicatorDimensions,
  validateGbvFilterState,
  type GbvFilterState,
} from './gbvFilterState';

const UNIT_LABELS: Record<GbvMeasurementUnit, string> = {
  percentage: 'Percentage (%)',
  rate_per_100k: 'Rate per 100,000',
  count: 'Count',
  index_score: 'Index Score',
};

const UNIT_SHORT: Record<GbvMeasurementUnit, string> = {
  percentage: '%',
  rate_per_100k: 'per 100k',
  count: '',
  index_score: 'pts',
};

export function GbvAnalyticsPage() {
  const { session, handleSessionExpired } = useAuth();

  const [summaryData, setSummaryData] = useState<GbvAnalyticsSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [filters, setFilters] = useState<GbvFilterState>(() =>
    createDefaultGbvFilterState(null)
  );
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [queryData, setQueryData] = useState<GbvAnalyticsQueryResponse | null>(null);
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);

  const querySeqRef = useRef(0);

  const loadSummary = useCallback(async () => {
    const token = session?.access_token;
    if (!token) {
      setSummaryLoading(false);
      setSummaryData(null);
      return;
    }

    setSummaryLoading(true);
    setSummaryError(null);

    try {
      const response = await fetch('/api/analytics/gbv/summary', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | GbvAnalyticsSummaryResponse
        | { error?: string }
        | null;

      if (!response.ok || !payload || !('summary' in payload)) {
        setSummaryError(
          (payload as { error?: string } | null)?.error ||
            'Unable to load GBV analytics catalog from PostgreSQL.'
        );
        setSummaryData(null);
        return;
      }

      setSummaryData(payload);
      setFilters((prev) => {
        if (
          prev.indicatorId &&
          payload.indicators.some((ind) => ind.id === prev.indicatorId)
        ) {
          return prev;
        }
        return createDefaultGbvFilterState(payload);
      });
    } catch {
      setSummaryError('Network error while connecting to GBV analytics summary API.');
      setSummaryData(null);
    } finally {
      setSummaryLoading(false);
    }
  }, [handleSessionExpired, session?.access_token]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const filterValidationError = useMemo(
    () => validateGbvFilterState(filters),
    [filters]
  );

  const loadAnalytics = useCallback(async () => {
    const token = session?.access_token;
    if (!token || !summaryData || !filters.indicatorId) return;

    if (filterValidationError) {
      setQueryError(filterValidationError);
      setQueryLoading(false);
      return;
    }

    const seq = ++querySeqRef.current;
    setQueryLoading(true);
    setQueryError(null);

    const params = buildGbvQuerySearchParams(filters);

    try {
      const response = await fetch(`/api/analytics/gbv?${params.toString()}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (seq !== querySeqRef.current) return;

      if (response.status === 401) {
        await handleSessionExpired();
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | GbvAnalyticsQueryResponse
        | { error?: string }
        | null;

      if (!response.ok || !payload || !('observations' in payload)) {
        setQueryError(
          (payload as { error?: string } | null)?.error ||
            'Unable to retrieve filtered GBV observations.'
        );
        return;
      }

      setQueryData(payload);
    } catch {
      if (seq !== querySeqRef.current) return;
      setQueryError('Network error while retrieving GBV statistical observations.');
    } finally {
      if (seq === querySeqRef.current) {
        setQueryLoading(false);
      }
    }
  }, [
    filterValidationError,
    filters,
    handleSessionExpired,
    refreshNonce,
    session?.access_token,
    summaryData,
  ]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const indicatorDims = useMemo(
    () => getIndicatorDimensions(summaryData, filters.indicatorId),
    [filters.indicatorId, summaryData]
  );

  const compatibleComparisonYears = useMemo(
    () => getCompatibleComparisonYears(summaryData, queryData, filters),
    [filters, queryData, summaryData]
  );

  const handleIndicatorChange = (nextId: string) => {
    setQueryError(null);
    setFilters((prev) => applyIndicatorSelection(prev, nextId, summaryData));
  };

  const handleToggleCountry = (country: string) => {
    setFilters((prev) => {
      const exists = prev.selectedCountries.includes(country);
      if (!exists && prev.selectedCountries.length >= 12) {
        return prev;
      }
      const nextCountries = exists
        ? prev.selectedCountries.filter((c) => c !== country)
        : [...prev.selectedCountries, country];

      return {
        ...prev,
        selectedCountries: nextCountries,
        // Clear comparisonYear so compatible year re-computes cleanly if country lacks previous comparisonYear
        comparisonYear: '',
        page: 1,
      };
    });
  };

  const handleResetFilters = () => {
    setQueryError(null);
    setFilters(createDefaultGbvFilterState(summaryData));
    setRefreshNonce((n) => n + 1);
  };

  const filteredCountryOptions = useMemo(() => {
    const all = indicatorDims.countries;
    const term = filters.countrySearch.trim().toLowerCase();
    if (!term) return all;
    return all.filter((c) => c.toLowerCase().includes(term));
  }, [filters.countrySearch, indicatorDims.countries]);

  const activeIndicator = useMemo(() => {
    if (queryData?.indicator && queryData.indicator.id === filters.indicatorId) {
      return queryData.indicator;
    }
    return summaryData?.indicators.find((i) => i.id === filters.indicatorId) ?? null;
  }, [filters.indicatorId, queryData?.indicator, summaryData?.indicators]);

  const trendChartSeries: MultiLineSeries[] = useMemo(() => {
    if (!queryData) return [];
    const slice =
      filters.selectedCountries.length > 0
        ? queryData.trendSeries
        : queryData.trendSeries.slice(0, 6);

    return slice.map((item) => ({
      id: item.seriesKey,
      label: item.label,
      points: item.points.map((pt) => ({
        xLabel: String(pt.year),
        value: pt.value,
      })),
    }));
  }, [filters.selectedCountries.length, queryData]);

  const hasSinglePointOnlySeries = useMemo(
    () =>
      (queryData?.trendSeries ?? []).some((s) => s.availableCount === 1),
    [queryData?.trendSeries]
  );

  const comparisonBarItems: HorizontalBarDatum[] = useMemo(() => {
    if (!queryData) return [];
    const unit = activeIndicator?.measurement_unit ?? 'percentage';
    const shortUnit = UNIT_SHORT[unit] ?? '';
    const items =
      filters.selectedCountries.length > 0
        ? queryData.comparisonBars
        : queryData.comparisonBars.filter((b) => b.value !== null).slice(0, 12);

    return items.map((bar, idx) => {
      const cohortTag = [bar.sex_scope, bar.age_group].filter(Boolean).join(', ');
      return {
        id: `${bar.country}-${bar.reporting_year}-${idx}`,
        label: bar.country,
        secondaryLabel: cohortTag ? `(${cohortTag})` : undefined,
        value: bar.value,
        tooltipDetail:
          bar.value !== null
            ? `Observation year ${bar.reporting_year}: ${bar.value}${shortUnit ? ` ${shortUnit}` : ''} · Source: ${bar.source_name}`
            : `No observation reported for ${bar.country} in ${bar.reporting_year} (remains null, never 0).`,
      };
    });
  }, [activeIndicator?.measurement_unit, filters.selectedCountries.length, queryData]);

  const unit = activeIndicator?.measurement_unit ?? 'percentage';
  const unitLabel = UNIT_LABELS[unit] ?? unit;
  const unitSuffix = UNIT_SHORT[unit] ? ` ${UNIT_SHORT[unit]}` : '';

  if (!session) {
    return (
      <NoticeBanner title="Sign In Required for PostgreSQL GBV Analytics">
        Please sign in to query authenticated GBV indicators and World Bank observations from
        PostgreSQL under Row-Level Security.
      </NoticeBanner>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5B4B9E]">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            <span>PostgreSQL Dynamic Analytics · World Bank &amp; Verified Institutional Sources</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            GBV Indicators &amp; Country Analytics
          </h1>
          <p className="text-sm sm:text-base text-[#475569] max-w-3xl">
            Explore public gender-based violence and women’s legal/health indicators queried
            dynamically from <code className="font-mono text-xs">gbv_statistics</code>,{' '}
            <code className="font-mono text-xs">gbv_indicators</code>, and{' '}
            <code className="font-mono text-xs">verified_sources</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
          <button
            type="button"
            onClick={handleResetFilters}
            disabled={summaryLoading || queryLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#101A33] text-white text-xs font-semibold hover:bg-[#1A294D] disabled:opacity-60 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSummary()}
            disabled={summaryLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DDD5F2] text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${summaryLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Catalog</span>
          </button>
        </div>
      </section>

      {summaryError && (
        <NoticeBanner variant="synthetic" title="GBV Analytics Catalog Unavailable">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>{summaryError}</span>
            <button
              type="button"
              onClick={() => void loadSummary()}
              className="px-3.5 py-1.5 rounded-lg bg-[#101A33] text-white text-xs font-semibold self-start cursor-pointer"
            >
              Retry
            </button>
          </div>
        </NoticeBanner>
      )}

      {/* Dynamic Database Summary Cards */}
      <section aria-label="Database coverage summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Database Observations</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#101A33]">
            {summaryLoading
              ? '—'
              : (summaryData?.summary.totalObservations ?? 0).toLocaleString()}
          </p>
          <p className="text-xs text-[#475569]">
            {queryData
              ? `${queryData.summary.filteredObservations.toLocaleString()} in active filter`
              : 'Computed dynamically from PostgreSQL'}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Countries / Territories</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#101A33]">
            {summaryLoading
              ? '—'
              : (summaryData?.summary.totalCountries ?? 0).toLocaleString()}
          </p>
          <p className="text-xs text-[#475569]">
            {queryData
              ? `${queryData.summary.filteredCountries} in current indicator view`
              : `${indicatorDims.countries.length} for selected indicator`}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Active Indicators</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#101A33]">
            {summaryLoading
              ? '—'
              : (summaryData?.summary.totalIndicators ?? 0).toLocaleString()}
          </p>
          <p className="text-xs text-[#475569] truncate">
            {activeIndicator ? `Unit: ${unitLabel}` : 'Analyzed individually (never pooled)'}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Latest Observation Year</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#101A33]">
            {summaryLoading
              ? '—'
              : queryData?.summary.latestObservationYear ??
                summaryData?.summary.latestObservationYear ??
                'N/A'}
          </p>
          <p className="text-xs text-[#475569]">
            {indicatorDims.years.length > 0
              ? `Indicator span: ${indicatorDims.years[0]}–${indicatorDims.years[indicatorDims.years.length - 1]}`
              : summaryData?.summary.minYear && summaryData?.summary.maxYear
                ? `Database span: ${summaryData.summary.minYear}–${summaryData.summary.maxYear}`
                : 'Survey reference period'}
          </p>
        </div>
      </section>

      {/* Prominent Indicator & Interactive Filters Panel */}
      <section className="rounded-2xl bg-white border-2 border-[#DDD5F2] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#101A33]">
              Indicator Selection &amp; Interactive Filters
            </h2>
            {queryLoading && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B4B9E] ml-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Updating...
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD5F2] bg-[#F8F6FC] text-xs font-semibold text-[#101A33] hover:bg-[#EFEBF9] self-start sm:self-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
        </div>

        {/* Dedicated Indicator Selector */}
        <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="gbv-indicator-select"
              className="block text-sm font-bold text-[#101A33]"
            >
              1. Select GBV / Women’s Indicator ({summaryData?.indicators.length ?? 0} available in PostgreSQL)
            </label>
            {activeIndicator && (
              <span className="text-xs font-mono font-semibold text-[#5B4B9E]">
                {activeIndicator.indicator_code} · {indicatorDims.observationCount.toLocaleString()} observations
              </span>
            )}
          </div>
          <select
            id="gbv-indicator-select"
            aria-label="Select GBV Indicator"
            value={filters.indicatorId}
            disabled={summaryLoading || (summaryData?.indicators.length ?? 0) === 0}
            onChange={(e) => handleIndicatorChange(e.target.value)}
            className="w-full rounded-xl border-2 border-[#5B4B9E]/40 bg-white px-3.5 py-2.5 text-sm font-medium text-[#101A33] focus:border-[#5B4B9E] focus:outline-none cursor-pointer"
          >
            {(summaryData?.indicators ?? []).map((ind) => (
              <option key={ind.id} value={ind.id}>
                {ind.indicator_name} — [{UNIT_LABELS[ind.measurement_unit] ?? ind.measurement_unit}]
              </option>
            ))}
          </select>
          {activeIndicator && (
            <div className="rounded-lg bg-white border border-[#EFEBF9] p-3 text-xs text-[#475569] space-y-1">
              <p className="font-semibold text-[#101A33]">
                Definition ({activeIndicator.indicator_code}) · Unit:{' '}
                {UNIT_LABELS[activeIndicator.measurement_unit] ?? activeIndicator.measurement_unit}
              </p>
              <p className="leading-relaxed">{activeIndicator.indicator_definition}</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Year & Year-Range Filtering */}
          <div className="lg:col-span-6 space-y-3 rounded-xl border border-[#EFEBF9] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#101A33]">
                2. Observation Year &amp; Range Filter ({indicatorDims.years.length} available years)
              </span>
              <div
                role="group"
                aria-label="Year filter mode"
                className="inline-flex rounded-lg border border-[#DDD5F2] bg-[#F8F6FC] p-0.5 text-xs"
              >
                {(
                  [
                    ['all', 'All Years'],
                    ['range', 'Year Range'],
                    ['single', 'Single Year'],
                  ] as const
                ).map(([mode, lbl]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={filters.yearMode === mode}
                    onClick={() =>
                      setFilters((prev) => applyYearModeChange(prev, mode))
                    }
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      filters.yearMode === mode
                        ? 'bg-white text-[#101A33] shadow-xs font-semibold'
                        : 'text-[#475569] hover:text-[#101A33]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {filters.yearMode === 'all' && (
              <p className="text-xs text-[#475569]">
                Showing all actual observation years for this indicator (
                {indicatorDims.years.length > 0
                  ? `${indicatorDims.years[0]}–${indicatorDims.years[indicatorDims.years.length - 1]}`
                  : 'none available'}
                ). Choose Single Year or Year Range to narrow the period.
              </p>
            )}

            {filters.yearMode === 'single' && (
              <div>
                <label htmlFor="gbv-single-year" className="block text-xs text-[#475569] mb-1">
                  Select Reporting Year (derived from actual observations)
                </label>
                <select
                  id="gbv-single-year"
                  value={filters.singleYear}
                  onChange={(e) =>
                    setFilters((prev) => applySingleYearChange(prev, e.target.value))
                  }
                  className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm font-mono focus:border-[#5B4B9E] focus:outline-none"
                >
                  <option value="">All observation years...</option>
                  {indicatorDims.years
                    .slice()
                    .reverse()
                    .map((yr) => (
                      <option key={yr} value={String(yr)}>
                        {yr}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {filters.yearMode === 'range' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="gbv-year-start" className="block text-xs text-[#475569] mb-1">
                    From Year
                  </label>
                  <select
                    id="gbv-year-start"
                    value={filters.yearStart}
                    onChange={(e) =>
                      setFilters((prev) =>
                        applyYearRangeChange(prev, 'yearStart', e.target.value)
                      )
                    }
                    className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm font-mono focus:border-[#5B4B9E] focus:outline-none"
                  >
                    <option value="">Earliest ({indicatorDims.years[0] ?? '—'})</option>
                    {indicatorDims.years.map((yr) => (
                      <option key={yr} value={String(yr)}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="gbv-year-end" className="block text-xs text-[#475569] mb-1">
                    To Year
                  </label>
                  <select
                    id="gbv-year-end"
                    value={filters.yearEnd}
                    onChange={(e) =>
                      setFilters((prev) =>
                        applyYearRangeChange(prev, 'yearEnd', e.target.value)
                      )
                    }
                    className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm font-mono focus:border-[#5B4B9E] focus:outline-none"
                  >
                    <option value="">
                      Latest ({indicatorDims.years[indicatorDims.years.length - 1] ?? '—'})
                    </option>
                    {indicatorDims.years.map((yr) => (
                      <option key={yr} value={String(yr)}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="gbv-comparison-year" className="block text-xs text-[#475569] mb-1">
                Country Bar Comparison Year (compatible with active indicator &amp; countries)
              </label>
              <select
                id="gbv-comparison-year"
                value={filters.comparisonYear}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    comparisonYear: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm font-mono focus:border-[#5B4B9E] focus:outline-none"
              >
                <option value="">
                  Auto (Latest compatible year
                  {queryData?.comparisonYearUsed ? `: ${queryData.comparisonYearUsed}` : ''})
                </option>
                {compatibleComparisonYears.map((item) => (
                  <option key={item.year} value={String(item.year)}>
                    {item.year}
                    {item.countryCount !== null
                      ? ` (${item.countryCount} ${item.countryCount === 1 ? 'country' : 'countries'})`
                      : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Multi-Country Selection */}
          <div className="lg:col-span-6 space-y-3 rounded-xl border border-[#EFEBF9] p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label htmlFor="gbv-country-search" className="block text-xs font-bold text-[#101A33]">
                  3. Country Comparison Filter ({indicatorDims.countries.length} countries with data)
                </label>
                <p className="text-xs text-[#64748B]">
                  {filters.selectedCountries.length === 0
                    ? 'All matching countries in table; top 6 in trend chart (select up to 12).'
                    : `${filters.selectedCountries.length}/12 selected: ${filters.selectedCountries.join(', ')}`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {filters.selectedCountries.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        selectedCountries: [],
                        comparisonYear: '',
                        page: 1,
                      }))
                    }
                    className="text-xs font-medium text-[#5B4B9E] hover:text-[#483A84] underline cursor-pointer"
                  >
                    Clear Countries
                  </button>
                )}
                <input
                  id="gbv-country-search"
                  type="search"
                  value={filters.countrySearch}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      countrySearch: e.target.value,
                    }))
                  }
                  placeholder="Search countries..."
                  className="w-44 rounded-lg border border-[#DDD5F2] bg-white px-3 py-1.5 text-xs focus:border-[#5B4B9E] focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-40 overflow-y-auto rounded-xl border border-[#EFEBF9] bg-[#F8F6FC] p-2.5 flex flex-wrap gap-1.5">
              {filteredCountryOptions.length === 0 ? (
                <span className="text-xs text-[#64748B] px-1">
                  No matching countries found for this indicator.
                </span>
              ) : (
                filteredCountryOptions.map((country) => {
                  const selected = filters.selectedCountries.includes(country);
                  const disabled = !selected && filters.selectedCountries.length >= 12;
                  return (
                    <button
                      key={country}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleToggleCountry(country)}
                      aria-pressed={selected}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        selected
                          ? 'bg-[#101A33] text-white border-[#101A33]'
                          : 'bg-white text-[#334155] border-[#DDD5F2] hover:border-[#5B4B9E]'
                      }`}
                    >
                      {country}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {queryError && (
        <NoticeBanner variant="synthetic" title="Query Validation or API Notice">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{queryError}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-lg border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] cursor-pointer"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => void loadAnalytics()}
                className="px-3 py-1.5 rounded-lg bg-[#101A33] text-white text-xs font-semibold cursor-pointer"
              >
                Retry Query
              </button>
            </div>
          </div>
        </NoticeBanner>
      )}

      {/* Charts */}
      <section className="space-y-5">
        {queryLoading && !queryData ? (
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-8 flex items-center justify-center gap-3 text-sm text-[#475569]">
            <Loader2 className="w-4 h-4 animate-spin text-[#5B4B9E]" aria-hidden="true" />
            <span>Querying PostgreSQL statistical observations...</span>
          </div>
        ) : (
          <>
            <MultiLineTrendChart
              title={`Historical Trend — ${activeIndicator?.indicator_name ?? 'Indicator'}`}
              subtitle={
                hasSinglePointOnlySeries
                  ? 'Countries with only one reported observation appear as individual data points (highlighted rings) rather than artificial trend lines. Missing years remain blank (null).'
                  : filters.selectedCountries.length === 0 &&
                      (queryData?.trendSeries.length ?? 0) > 6
                    ? `Displaying the first 6 country/cohort series out of ${queryData?.trendSeries.length}. Select specific countries above to customize comparisons.`
                    : 'Observations are plotted strictly per reporting year; missing years remain blank (null).'
              }
              yAxisLabel={unitLabel}
              unitSuffix={unitSuffix}
              xLabels={(queryData?.trendYears ?? []).map(String)}
              series={trendChartSeries}
              fixedMaxY={unit === 'percentage' ? 100 : undefined}
              emptyMessage="No historical observations exist in PostgreSQL for the selected indicator, countries, and year filters. Missing data is never filled with fictional figures or zero."
              ariaLabel={`Historical trend line chart for ${activeIndicator?.indicator_name ?? 'GBV indicator'}`}
            />

            <HorizontalBarChart
              title={`Country Comparison — ${
                queryData?.comparisonYearUsed
                  ? `Reporting Year ${queryData.comparisonYearUsed}`
                  : 'Selected Period'
              }`}
              subtitle={
                filters.selectedCountries.length === 0
                  ? 'Showing up to 12 countries with actual observations in the comparison year. This chart compares reported indicator values and is NOT a ranking of women’s safety.'
                  : 'Comparing selected countries for the chosen year. Missing observations remain null rather than zero.'
              }
              unitLabel={UNIT_SHORT[unit] || unitLabel}
              items={comparisonBarItems}
              fixedMaxValue={unit === 'percentage' ? 100 : undefined}
              emptyMessage="No observations exist for the selected comparison year and filter criteria. Select a compatible year above or click Reset Filters."
              footerNote={queryData?.methodologyNotes.nonRankingNotice}
            />
          </>
        )}
      </section>

      {/* Methodological Guardrails & Attribution */}
      {queryData && (
        <section className="rounded-2xl bg-white border border-[#DDD5F2] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#5B4B9E] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#101A33]">
                Methodological Context, Limitations &amp; Source Attribution
              </h2>
              <p className="text-xs text-[#475569]">
                Required statistical interpretation notes for{' '}
                <strong>{queryData.indicator?.indicator_name}</strong>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#334155]">
            <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-4 space-y-2">
              <p className="font-semibold text-[#101A33]">Population &amp; Cohort Scope</p>
              <p>
                <strong>Sex scopes:</strong>{' '}
                {queryData.cohortContext.sexScopes.length > 0
                  ? queryData.cohortContext.sexScopes.join(', ')
                  : 'Not specified'}
              </p>
              <p>
                <strong>Age groups:</strong>{' '}
                {queryData.cohortContext.ageGroups.length > 0
                  ? queryData.cohortContext.ageGroups.join(', ')
                  : 'Not specified'}
              </p>
              {queryData.cohortContext.selectedCohortNote && (
                <p className="text-[#5B4B9E] font-medium">
                  {queryData.cohortContext.selectedCohortNote}
                </p>
              )}
              <p>{queryData.methodologyNotes.dateDistinctionNotice}</p>
            </div>

            <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-4 space-y-2">
              <p className="font-semibold text-[#101A33]">
                Survey Coverage &amp; Non-Ranking Notice
              </p>
              <p>{queryData.methodologyNotes.surveyCoverageLimitation}</p>
              <p>{queryData.methodologyNotes.nonRankingNotice}</p>
              <p>{queryData.methodologyNotes.missingValuePolicy}</p>
            </div>
          </div>

          {queryData.attributions.length > 0 && (
            <div className="pt-2 space-y-2">
              <p className="text-xs font-semibold text-[#101A33]">
                World Bank &amp; Original Provider Attributions
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {queryData.attributions.map((src) => (
                  <div
                    key={src.id}
                    className="rounded-xl border border-[#EFEBF9] bg-[#F8F6FC]/60 px-4 py-3 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#101A33]">
                        {src.organization_name}
                      </p>
                      <p className="text-[#475569]">{src.publication_title}</p>
                      <p className="text-[#64748B] font-mono">
                        Source Verified: {src.last_verified_at}
                      </p>
                    </div>
                    {src.source_url && (
                      <a
                        href={src.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#5B4B9E] hover:text-[#483A84] font-medium underline shrink-0"
                      >
                        Source
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Filtered Data Table */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#101A33]">
              Underlying PostgreSQL Observations
            </h2>
          </div>
          {queryData && (
            <span className="text-xs font-mono text-[#64748B]">
              Showing {queryData.observations.length} of{' '}
              {queryData.pagination.totalRows.toLocaleString()} matching rows · Page{' '}
              {queryData.pagination.page} / {queryData.pagination.totalPages}
            </span>
          )}
        </div>

        <div className="overflow-x-auto border border-[#EFEBF9] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#EFEBF9] bg-[#F8F6FC] text-xs font-semibold text-[#475569]">
                <th className="py-3 px-4">Country / Territory</th>
                <th className="py-3 px-4 text-right">Observation Year</th>
                <th className="py-3 px-4">Sex Scope</th>
                <th className="py-3 px-4">Age Group</th>
                <th className="py-3 px-4 text-right">Value ({UNIT_SHORT[unit] || unitLabel})</th>
                <th className="py-3 px-4">Data Provider</th>
                <th className="py-3 px-4">Source Verified Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBF9]">
              {!queryData || queryData.observations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 px-4 text-center text-sm text-[#64748B]">
                    {queryLoading ? (
                      'Loading observations...'
                    ) : (
                      <div className="space-y-2">
                        <p>
                          No observations match the selected indicator, country, and year
                          filters.
                        </p>
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          Reset Filters
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                queryData.observations.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8F6FC]/60">
                    <td className="py-2.5 px-4 font-medium text-[#101A33]">
                      {row.region_or_country}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#101A33]">
                      {row.reporting_year}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#475569]">
                      {row.sex_scope ?? 'Unspecified'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#475569]">
                      {row.age_group ?? 'Unspecified'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-[#101A33]">
                      {row.metric_value.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                      {unitSuffix}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#334155]">
                      {row.organization_name}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-[#64748B] whitespace-nowrap">
                      {row.last_verified_at || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {queryData && queryData.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={queryData.pagination.page <= 1 || queryLoading}
              onClick={() =>
                setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD5F2] text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-50 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Previous
            </button>
            <span className="text-xs font-mono text-[#475569]">
              Page {queryData.pagination.page} of {queryData.pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={
                queryData.pagination.page >= queryData.pagination.totalPages || queryLoading
              }
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  page: Math.min(queryData.pagination.totalPages, prev.page + 1),
                }))
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD5F2] text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-50 cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
