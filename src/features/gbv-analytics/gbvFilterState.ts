import type {
  GbvAnalyticsQueryResponse,
  GbvAnalyticsSummaryResponse,
} from '../../types/safestride';

export type YearFilterMode = 'all' | 'range' | 'single';

export interface GbvFilterState {
  indicatorId: string;
  selectedCountries: string[];
  countrySearch: string;
  yearMode: YearFilterMode;
  singleYear: string;
  yearStart: string;
  yearEnd: string;
  comparisonYear: string;
  page: number;
}

export function createDefaultGbvFilterState(
  summary: GbvAnalyticsSummaryResponse | null
): GbvFilterState {
  return {
    indicatorId: summary?.indicators[0]?.id ?? '',
    selectedCountries: [],
    countrySearch: '',
    yearMode: 'all',
    singleYear: '',
    yearStart: '',
    yearEnd: '',
    comparisonYear: '',
    page: 1,
  };
}

export function getIndicatorDimensions(
  summary: GbvAnalyticsSummaryResponse | null,
  indicatorId: string
): { countries: string[]; years: number[]; observationCount: number } {
  if (!summary || !indicatorId) {
    return { countries: [], years: [], observationCount: 0 };
  }
  const dims = summary.indicatorDimensions?.[indicatorId];
  if (dims) return dims;
  return {
    countries: summary.countries ?? [],
    years: summary.years ?? [],
    observationCount: summary.summary?.totalObservations ?? 0,
  };
}

export function applyIndicatorSelection(
  state: GbvFilterState,
  nextIndicatorId: string,
  summary: GbvAnalyticsSummaryResponse | null
): GbvFilterState {
  const dims = getIndicatorDimensions(summary, nextIndicatorId);
  const validCountriesSet = new Set(dims.countries);
  const validYearsSet = new Set(dims.years.map(String));

  const prunedCountries = state.selectedCountries.filter((c) =>
    validCountriesSet.has(c)
  );

  const nextSingleYear =
    state.singleYear && validYearsSet.has(state.singleYear) ? state.singleYear : '';
  const nextYearStart =
    state.yearStart && validYearsSet.has(state.yearStart) ? state.yearStart : '';
  const nextYearEnd =
    state.yearEnd && validYearsSet.has(state.yearEnd) ? state.yearEnd : '';

  let nextYearMode = state.yearMode;
  if (nextYearMode === 'single' && !nextSingleYear) {
    nextYearMode = 'all';
  }
  if (nextYearMode === 'range' && !nextYearStart && !nextYearEnd) {
    nextYearMode = 'all';
  }

  return {
    ...state,
    indicatorId: nextIndicatorId,
    selectedCountries: prunedCountries,
    yearMode: nextYearMode,
    singleYear: nextSingleYear,
    yearStart: nextYearStart,
    yearEnd: nextYearEnd,
    // Always clear comparisonYear on indicator switch so the new indicator selects a compatible year automatically
    comparisonYear: '',
    page: 1,
  };
}

export function applyYearModeChange(
  state: GbvFilterState,
  nextMode: YearFilterMode
): GbvFilterState {
  return {
    ...state,
    yearMode: nextMode,
    comparisonYear: nextMode === 'single' && state.singleYear ? state.singleYear : '',
    page: 1,
  };
}

export function applySingleYearChange(
  state: GbvFilterState,
  nextYear: string
): GbvFilterState {
  return {
    ...state,
    yearMode: 'single',
    singleYear: nextYear,
    comparisonYear: nextYear || '',
    page: 1,
  };
}

export function applyYearRangeChange(
  state: GbvFilterState,
  field: 'yearStart' | 'yearEnd',
  value: string
): GbvFilterState {
  const next: GbvFilterState = {
    ...state,
    yearMode: 'range',
    [field]: value,
    page: 1,
  };

  if (next.comparisonYear) {
    const compNum = Number(next.comparisonYear);
    if (
      (next.yearStart && compNum < Number(next.yearStart)) ||
      (next.yearEnd && compNum > Number(next.yearEnd))
    ) {
      next.comparisonYear = '';
    }
  }

  return next;
}

export function validateGbvFilterState(state: GbvFilterState): string | null {
  if (
    state.yearMode === 'range' &&
    state.yearStart &&
    state.yearEnd &&
    Number(state.yearStart) > Number(state.yearEnd)
  ) {
    return 'Invalid year range: "From Year" cannot be later than "To Year".';
  }
  return null;
}

export function buildGbvQuerySearchParams(state: GbvFilterState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.indicatorId) {
    params.set('indicatorId', state.indicatorId);
  }
  params.set('page', String(state.page));
  params.set('limit', '20');

  if (state.selectedCountries.length > 0) {
    params.set('countries', state.selectedCountries.join(','));
  }

  if (state.yearMode === 'single' && state.singleYear) {
    params.set('year', state.singleYear);
  } else if (state.yearMode === 'range') {
    if (state.yearStart) params.set('yearStart', state.yearStart);
    if (state.yearEnd) params.set('yearEnd', state.yearEnd);
  }

  if (state.comparisonYear) {
    params.set('comparisonYear', state.comparisonYear);
  }

  return params;
}

export function getCompatibleComparisonYears(
  summary: GbvAnalyticsSummaryResponse | null,
  queryData: GbvAnalyticsQueryResponse | null,
  state: GbvFilterState
): { year: number; countryCount: number | null }[] {
  if (queryData?.availableComparisonYears && queryData.availableComparisonYears.length > 0) {
    return queryData.availableComparisonYears;
  }
  const dims = getIndicatorDimensions(summary, state.indicatorId);
  let years = [...dims.years];
  if (state.yearMode === 'single' && state.singleYear) {
    years = years.filter((y) => String(y) === state.singleYear);
  } else if (state.yearMode === 'range') {
    if (state.yearStart) years = years.filter((y) => y >= Number(state.yearStart));
    if (state.yearEnd) years = years.filter((y) => y <= Number(state.yearEnd));
  }
  return years
    .slice()
    .sort((a, b) => b - a)
    .map((year) => ({ year, countryCount: null }));
}
