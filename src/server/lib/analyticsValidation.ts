import type {
  CreatePcosLogInput,
  GbvComparisonBarItem,
  GbvIndicatorMeta,
  GbvObservationRow,
  GbvSourceMeta,
  GbvTrendSeriesItem,
  PcosAnalyticsResponse,
  PcosLogRecord,
  PcosMoodCategory,
  PcosSeverityBucket,
  PcosSymptomFrequencyItem,
} from '../../types/safestride.js';

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const INDICATOR_CODE_REGEX = /^[a-zA-Z0-9._-]{2,80}$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_GBV_COUNTRIES = 12;
export const MIN_GBV_YEAR = 1990;
export const MAX_GBV_YEAR = 2100;

export const ALLOWED_PCOS_MOODS: readonly PcosMoodCategory[] = [
  'calm',
  'steady',
  'tired',
  'anxious',
  'irritable',
  'low',
];

export const PCOS_FORBIDDEN_FIELDS = [
  'id',
  'user_id',
  'is_synthetic_data',
  'created_at',
  'updated_at',
] as const;

export const PCOS_MEDICAL_DISCLAIMER =
  'Synthetic demonstration records only. SafeStride does not provide medical diagnosis, disease prediction, risk scoring, or treatment recommendations. Clinical PCOS datasets remain excluded from the application. Consult a qualified healthcare professional for medical evaluation.';

export interface ParsedGbvQueryParams {
  indicatorId: string | null;
  indicatorCode: string | null;
  countries: string[];
  yearStart: number | null;
  yearEnd: number | null;
  comparisonYear: number | null;
  page: number;
  limit: number;
}

export function isValidIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function parseOptionalYearParam(
  raw: unknown,
  label: string
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: null };
  }
  const str = Array.isArray(raw) ? raw[0] : raw;
  if (typeof str !== 'string' && typeof str !== 'number') {
    return { ok: false, error: `${label} must be a valid integer year.` };
  }
  const trimmed = String(str).trim();
  if (!/^\d{4}$/.test(trimmed)) {
    return { ok: false, error: `${label} must be a 4-digit year between ${MIN_GBV_YEAR} and ${MAX_GBV_YEAR}.` };
  }
  const year = Number(trimmed);
  if (!Number.isInteger(year) || year < MIN_GBV_YEAR || year > MAX_GBV_YEAR) {
    return { ok: false, error: `${label} must be between ${MIN_GBV_YEAR} and ${MAX_GBV_YEAR}.` };
  }
  return { ok: true, value: year };
}

export function parseGbvQueryParams(
  query: Record<string, unknown>
): { ok: true; value: ParsedGbvQueryParams } | { ok: false; error: string } {
  let indicatorId: string | null = null;
  let indicatorCode: string | null = null;

  if (query.indicatorId !== undefined && query.indicatorId !== '') {
    if (typeof query.indicatorId !== 'string') {
      return { ok: false, error: 'indicatorId must be a valid UUID string.' };
    }
    const trimmed = query.indicatorId.trim();
    if (!UUID_REGEX.test(trimmed)) {
      return { ok: false, error: 'indicatorId must be a valid UUID.' };
    }
    indicatorId = trimmed;
  }

  if (query.indicatorCode !== undefined && query.indicatorCode !== '') {
    if (typeof query.indicatorCode !== 'string') {
      return { ok: false, error: 'indicatorCode must be a string.' };
    }
    const trimmed = query.indicatorCode.trim();
    if (!INDICATOR_CODE_REGEX.test(trimmed)) {
      return { ok: false, error: 'indicatorCode contains unsupported characters or invalid length.' };
    }
    indicatorCode = trimmed;
  }

  const countries: string[] = [];
  if (query.countries !== undefined && query.countries !== '') {
    const rawList = Array.isArray(query.countries)
      ? query.countries.flatMap((entry) => String(entry).split(','))
      : typeof query.countries === 'string'
        ? query.countries.split(',')
        : null;

    if (!rawList) {
      return { ok: false, error: 'countries must be a comma-separated string or array.' };
    }

    const seen = new Set<string>();
    for (const item of rawList) {
      const normalized = item.trim().replace(/\s+/g, ' ');
      if (!normalized) continue;
      if (normalized.length < 2 || normalized.length > 120 || hasControlChars(normalized)) {
        return {
          ok: false,
          error: 'Each country filter must be 2–120 printable characters.',
        };
      }
      if (!seen.has(normalized)) {
        seen.add(normalized);
        countries.push(normalized);
      }
    }

    if (countries.length > MAX_GBV_COUNTRIES) {
      return {
        ok: false,
        error: `Select at most ${MAX_GBV_COUNTRIES} countries per query.`,
      };
    }
  }

  const singleYearCheck = parseOptionalYearParam(query.year, 'year');
  if (!singleYearCheck.ok) return singleYearCheck;

  const yearStartCheck = parseOptionalYearParam(query.yearStart, 'yearStart');
  if (!yearStartCheck.ok) return yearStartCheck;

  const yearEndCheck = parseOptionalYearParam(query.yearEnd, 'yearEnd');
  if (!yearEndCheck.ok) return yearEndCheck;

  const comparisonYearCheck = parseOptionalYearParam(
    query.comparisonYear,
    'comparisonYear'
  );
  if (!comparisonYearCheck.ok) return comparisonYearCheck;

  let yearStart = yearStartCheck.value;
  let yearEnd = yearEndCheck.value;

  if (singleYearCheck.value !== null) {
    if (
      (yearStart !== null && yearStart !== singleYearCheck.value) ||
      (yearEnd !== null && yearEnd !== singleYearCheck.value)
    ) {
      return {
        ok: false,
        error: 'Single year filter conflicts with yearStart/yearEnd range.',
      };
    }
    yearStart = singleYearCheck.value;
    yearEnd = singleYearCheck.value;
  }

  if (yearStart !== null && yearEnd !== null && yearStart > yearEnd) {
    return {
      ok: false,
      error: 'yearStart cannot be greater than yearEnd.',
    };
  }

  let page = 1;
  if (query.page !== undefined && query.page !== '') {
    const parsedPage = Number(query.page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1 || parsedPage > 1000) {
      return { ok: false, error: 'page must be an integer between 1 and 1000.' };
    }
    page = parsedPage;
  }

  let limit = 25;
  if (query.limit !== undefined && query.limit !== '') {
    const parsedLimit = Number(query.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      return { ok: false, error: 'limit must be an integer between 1 and 100.' };
    }
    limit = parsedLimit;
  }

  return {
    ok: true,
    value: {
      indicatorId,
      indicatorCode,
      countries,
      yearStart,
      yearEnd,
      comparisonYear: comparisonYearCheck.value,
      page,
      limit,
    },
  };
}

export interface RawGbvStatRecord {
  id: string;
  indicator_id: string;
  source_id: string;
  region_or_country: string;
  reporting_year: number;
  age_group: string | null;
  sex_scope: string | null;
  metric_value: number | string;
}

export function buildGbvAnalyticsPayload(params: {
  indicator: GbvIndicatorMeta;
  rawRows: RawGbvStatRecord[];
  sourcesById: Map<string, GbvSourceMeta>;
  filters: ParsedGbvQueryParams;
}) {
  const { indicator, rawRows, sourcesById, filters } = params;

  const observationsAll: GbvObservationRow[] = rawRows
    .map((row) => {
      const source = sourcesById.get(row.source_id);
      const numericValue =
        typeof row.metric_value === 'number'
          ? row.metric_value
          : Number(row.metric_value);
      if (!Number.isFinite(numericValue)) return null;

      return {
        id: row.id,
        indicator_id: row.indicator_id,
        source_id: row.source_id,
        region_or_country: row.region_or_country,
        reporting_year: Number(row.reporting_year),
        age_group: row.age_group ?? null,
        sex_scope: row.sex_scope ?? null,
        metric_value: numericValue,
        indicator_code: indicator.indicator_code,
        indicator_name: indicator.indicator_name,
        measurement_unit: indicator.measurement_unit,
        organization_name: source?.organization_name ?? 'Verified Institutional Source',
        publication_title: source?.publication_title ?? 'Public Statistical Dataset',
        source_url: source?.source_url ?? '',
        last_verified_at: source?.last_verified_at ?? '',
      } satisfies GbvObservationRow;
    })
    .filter((item): item is GbvObservationRow => item !== null)
    .sort((a, b) => {
      if (b.reporting_year !== a.reporting_year) {
        return b.reporting_year - a.reporting_year;
      }
      return a.region_or_country.localeCompare(b.region_or_country);
    });

  const uniqueYearsPresent = Array.from(
    new Set(observationsAll.map((r) => r.reporting_year))
  ).sort((a, b) => a - b);

  const uniqueCountriesPresent = Array.from(
    new Set(observationsAll.map((r) => r.region_or_country))
  ).sort((a, b) => a.localeCompare(b));

  const ageGroups = Array.from(
    new Set(
      observationsAll
        .map((r) => r.age_group)
        .filter((v): v is string => Boolean(v && v.trim()))
    )
  ).sort((a, b) => a.localeCompare(b));

  const sexScopes = Array.from(
    new Set(
      observationsAll
        .map((r) => r.sex_scope)
        .filter((v): v is string => Boolean(v && v.trim()))
    )
  ).sort((a, b) => a.localeCompare(b));

  const multipleCohortsPresent = ageGroups.length > 1 || sexScopes.length > 1;

  // Determine trend year axis: honor explicit filter bounds if provided, else span observed years
  const minObservedYear = uniqueYearsPresent.length > 0 ? uniqueYearsPresent[0] : null;
  const maxObservedYear =
    uniqueYearsPresent.length > 0
      ? uniqueYearsPresent[uniqueYearsPresent.length - 1]
      : null;

  const axisStart = filters.yearStart ?? minObservedYear;
  const axisEnd = filters.yearEnd ?? maxObservedYear;

  const trendYears: number[] = [];
  if (axisStart !== null && axisEnd !== null && axisStart <= axisEnd) {
    const cappedStart = Math.max(axisStart, axisEnd - 50);
    for (let y = cappedStart; y <= axisEnd; y += 1) {
      trendYears.push(y);
    }
  }

  // Group strictly by (country, age_group, sex_scope) so distinct demographic cohorts are NEVER pooled/averaged
  const seriesBuckets = new Map<
    string,
    {
      country: string;
      age_group: string | null;
      sex_scope: string | null;
      valuesByYear: Map<number, number>;
    }
  >();

  for (const row of observationsAll) {
    const key = `${row.region_or_country}::${row.age_group ?? ''}::${row.sex_scope ?? ''}`;
    let bucket = seriesBuckets.get(key);
    if (!bucket) {
      bucket = {
        country: row.region_or_country,
        age_group: row.age_group,
        sex_scope: row.sex_scope,
        valuesByYear: new Map<number, number>(),
      };
      seriesBuckets.set(key, bucket);
    }
    // Keep exact single observation per (country, cohort, year) without summing across cohorts
    if (!bucket.valuesByYear.has(row.reporting_year)) {
      bucket.valuesByYear.set(row.reporting_year, row.metric_value);
    }
  }

  const trendSeries: GbvTrendSeriesItem[] = Array.from(seriesBuckets.entries())
    .sort(([, a], [, b]) => a.country.localeCompare(b.country))
    .map(([seriesKey, bucket]) => {
      const cohortTag = [bucket.sex_scope, bucket.age_group].filter(Boolean).join(', ');
      const label = cohortTag ? `${bucket.country} (${cohortTag})` : bucket.country;

      let availableCount = 0;
      let missingCount = 0;
      const points = trendYears.map((year) => {
        const val = bucket.valuesByYear.has(year)
          ? (bucket.valuesByYear.get(year) ?? null)
          : null;
        if (val === null) {
          missingCount += 1;
        } else {
          availableCount += 1;
        }
        return { year, value: val };
      });

      return {
        country: bucket.country,
        age_group: bucket.age_group,
        sex_scope: bucket.sex_scope,
        seriesKey,
        label,
        points,
        availableCount,
        missingCount,
      };
    });

  // Country comparison bars: evaluate at requested comparisonYear or latest year with data
  const comparisonYearUsed =
    filters.comparisonYear !== null
      ? filters.comparisonYear
      : maxObservedYear;

  const targetCountriesForComparison =
    filters.countries.length > 0 ? filters.countries : uniqueCountriesPresent;

  const comparisonBars: GbvComparisonBarItem[] = [];
  if (comparisonYearUsed !== null) {
    for (const country of targetCountriesForComparison) {
      const matchingRows = observationsAll.filter(
        (row) =>
          row.region_or_country === country &&
          row.reporting_year === comparisonYearUsed
      );
      if (matchingRows.length === 0) {
        comparisonBars.push({
          country,
          reporting_year: comparisonYearUsed,
          value: null,
          age_group: null,
          sex_scope: null,
          source_name: 'No observation reported for this year',
        });
      } else {
        for (const match of matchingRows) {
          comparisonBars.push({
            country: match.region_or_country,
            reporting_year: match.reporting_year,
            value: match.metric_value,
            age_group: match.age_group,
            sex_scope: match.sex_scope,
            source_name: match.organization_name,
          });
        }
      }
    }
  }

  // Country coverage per year across filtered observations for compatible comparison year selection
  const countriesByYear = new Map<number, Set<string>>();
  for (const row of observationsAll) {
    let set = countriesByYear.get(row.reporting_year);
    if (!set) {
      set = new Set<string>();
      countriesByYear.set(row.reporting_year, set);
    }
    set.add(row.region_or_country);
  }
  const availableComparisonYears = Array.from(countriesByYear.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, countrySet]) => ({
      year,
      countryCount: countrySet.size,
    }));

  const attributionsMap = new Map<string, GbvSourceMeta>();
  for (const row of observationsAll) {
    const src = sourcesById.get(row.source_id);
    if (src) attributionsMap.set(src.id, src);
  }

  const totalRows = observationsAll.length;
  const totalPages = totalRows === 0 ? 1 : Math.ceil(totalRows / filters.limit);
  const safePage = Math.min(filters.page, totalPages);
  const startIdx = (safePage - 1) * filters.limit;
  const paginatedRows = observationsAll.slice(startIdx, startIdx + filters.limit);

  return {
    indicator,
    summary: {
      filteredObservations: totalRows,
      filteredCountries: uniqueCountriesPresent.length,
      latestObservationYear: maxObservedYear,
      earliestObservationYear: minObservedYear,
    },
    cohortContext: {
      ageGroups,
      sexScopes,
      multipleCohortsPresent,
      selectedCohortNote: multipleCohortsPresent
        ? 'Multiple demographic cohorts (age groups or sex scopes) exist in this selection and are displayed separately rather than averaged.'
        : null,
    },
    methodologyNotes: {
      isSurveyPrevalenceWarning: true,
      nonRankingNotice:
        'Country values reflect reported survey or institutional indicator measurements and must not be interpreted as an overall ranking of women’s safety.',
      missingValuePolicy:
        'Missing observation years remain blank (null) and are never converted to 0.',
      dateDistinctionNotice:
        'Observation reporting years represent the underlying survey or statistical reference period, which is distinct from source verification dates (last_verified_at).',
      surveyCoverageLimitation:
        'Survey-based prevalence indicators measure respondent-reported experiences rather than police-recorded crime rates; cross-country differences reflect survey timing, definitions, and underreporting patterns.',
    },
    attributions: Array.from(attributionsMap.values()),
    trendYears,
    trendSeries,
    comparisonYearUsed,
    availableCountries: uniqueCountriesPresent,
    availableYears: uniqueYearsPresent,
    availableComparisonYears,
    comparisonBars,
    observations: paginatedRows,
    pagination: {
      page: safePage,
      limit: filters.limit,
      totalRows,
      totalPages,
    },
  };
}

export interface ParsedPcosQuery {
  startDate: string | null;
  endDate: string | null;
  limit: number;
  offset: number;
}

export function parsePcosLogsQuery(
  query: Record<string, unknown>
): { ok: true; value: ParsedPcosQuery } | { ok: false; error: string } {
  let startDate: string | null = null;
  let endDate: string | null = null;

  if (query.startDate !== undefined && query.startDate !== '') {
    if (typeof query.startDate !== 'string' || !isValidIsoCalendarDate(query.startDate.trim())) {
      return { ok: false, error: 'startDate must be a valid calendar date in YYYY-MM-DD format.' };
    }
    startDate = query.startDate.trim();
  }

  if (query.endDate !== undefined && query.endDate !== '') {
    if (typeof query.endDate !== 'string' || !isValidIsoCalendarDate(query.endDate.trim())) {
      return { ok: false, error: 'endDate must be a valid calendar date in YYYY-MM-DD format.' };
    }
    endDate = query.endDate.trim();
  }

  if (startDate && endDate && startDate > endDate) {
    return { ok: false, error: 'startDate cannot be later than endDate.' };
  }

  let limit = 100;
  if (query.limit !== undefined && query.limit !== '') {
    const parsed = Number(query.limit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 200) {
      return { ok: false, error: 'limit must be an integer between 1 and 200.' };
    }
    limit = parsed;
  }

  let offset = 0;
  if (query.offset !== undefined && query.offset !== '') {
    const parsed = Number(query.offset);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10000) {
      return { ok: false, error: 'offset must be an integer between 0 and 10000.' };
    }
    offset = parsed;
  }

  return {
    ok: true,
    value: {
      startDate,
      endDate,
      limit,
      offset,
    },
  };
}

function parseNullableIntInRange(
  raw: unknown,
  field: string,
  min: number,
  max: number
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: null };
  }
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isInteger(num) || num < min || num > max) {
    return { ok: false, error: `${field} must be an integer between ${min} and ${max}.` };
  }
  return { ok: true, value: num };
}

export function validateCreatePcosLogBody(
  rawBody: unknown
):
  | { ok: true; value: CreatePcosLogInput }
  | { ok: false; status: 400 | 403; error: string; code: string } {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid PCOS log payload.',
      code: 'INVALID_PAYLOAD',
    };
  }

  const body = rawBody as Record<string, unknown>;

  for (const field of PCOS_FORBIDDEN_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      return {
        ok: false,
        status: 403,
        error: `Field "${field}" is server-managed or policy-locked and cannot be supplied by the client.`,
        code: 'FORBIDDEN_SERVER_MANAGED_FIELD',
      };
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'notes')) {
    return {
      ok: false,
      status: 400,
      error:
        'Free-text notes are intentionally excluded from public.pcos_logs for data minimization.',
      code: 'NOTES_NOT_SUPPORTED',
    };
  }

  const rawDate =
    body.log_date === undefined || body.log_date === ''
      ? new Date().toISOString().slice(0, 10)
      : body.log_date;
  if (typeof rawDate !== 'string' || !isValidIsoCalendarDate(rawDate.trim())) {
    return {
      ok: false,
      status: 400,
      error: 'log_date must be a valid calendar date in YYYY-MM-DD format.',
      code: 'INVALID_LOG_DATE',
    };
  }
  const logDate = rawDate.trim();

  const cycleCheck = parseNullableIntInRange(body.cycle_day, 'cycle_day', 1, 180);
  if (!cycleCheck.ok) {
    return { ok: false, status: 400, error: cycleCheck.error, code: 'INVALID_CYCLE_DAY' };
  }

  const painCheck = parseNullableIntInRange(body.pain_level, 'pain_level', 0, 10);
  if (!painCheck.ok) {
    return { ok: false, status: 400, error: painCheck.error, code: 'INVALID_PAIN_LEVEL' };
  }

  const fatigueCheck = parseNullableIntInRange(
    body.fatigue_level,
    'fatigue_level',
    0,
    10
  );
  if (!fatigueCheck.ok) {
    return {
      ok: false,
      status: 400,
      error: fatigueCheck.error,
      code: 'INVALID_FATIGUE_LEVEL',
    };
  }

  const acneCheck = parseNullableIntInRange(body.acne_severity, 'acne_severity', 0, 5);
  if (!acneCheck.ok) {
    return {
      ok: false,
      status: 400,
      error: acneCheck.error,
      code: 'INVALID_ACNE_SEVERITY',
    };
  }

  let sleepHours: number | null = null;
  if (
    body.sleep_hours !== undefined &&
    body.sleep_hours !== null &&
    body.sleep_hours !== ''
  ) {
    const num =
      typeof body.sleep_hours === 'number'
        ? body.sleep_hours
        : typeof body.sleep_hours === 'string'
          ? Number(body.sleep_hours)
          : NaN;
    if (!Number.isFinite(num) || num < 0 || num > 24) {
      return {
        ok: false,
        status: 400,
        error: 'sleep_hours must be a number between 0.0 and 24.0.',
        code: 'INVALID_SLEEP_HOURS',
      };
    }
    sleepHours = Math.round(num * 10) / 10;
  }

  let moodCategory: PcosMoodCategory | null = null;
  if (
    body.mood_category !== undefined &&
    body.mood_category !== null &&
    body.mood_category !== ''
  ) {
    if (typeof body.mood_category !== 'string') {
      return {
        ok: false,
        status: 400,
        error: 'mood_category must be one of calm, steady, tired, anxious, irritable, low.',
        code: 'INVALID_MOOD_CATEGORY',
      };
    }
    const normalized = body.mood_category.trim().toLowerCase() as PcosMoodCategory;
    if (!ALLOWED_PCOS_MOODS.includes(normalized)) {
      return {
        ok: false,
        status: 400,
        error: 'mood_category must be one of calm, steady, tired, anxious, irritable, low.',
        code: 'INVALID_MOOD_CATEGORY',
      };
    }
    moodCategory = normalized;
  }

  if (
    cycleCheck.value === null &&
    painCheck.value === null &&
    fatigueCheck.value === null &&
    acneCheck.value === null &&
    sleepHours === null &&
    moodCategory === null
  ) {
    return {
      ok: false,
      status: 400,
      error: 'Provide at least one symptom or cycle measurement to record a PCOS log.',
      code: 'EMPTY_PCOS_LOG',
    };
  }

  return {
    ok: true,
    value: {
      log_date: logDate,
      cycle_day: cycleCheck.value,
      pain_level: painCheck.value,
      fatigue_level: fatigueCheck.value,
      acne_severity: acneCheck.value,
      sleep_hours: sleepHours,
      mood_category: moodCategory,
    },
  };
}

function avgOverNonNull(values: Array<number | null>): number | null {
  const present = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (present.length === 0) return null;
  const total = present.reduce((sum, v) => sum + v, 0);
  return Math.round((total / present.length) * 10) / 10;
}

export function computePcosAnalytics(
  rawLogs: PcosLogRecord[],
  filters: ParsedPcosQuery,
  options: { totalMatchingCount?: number; isTruncated?: boolean; personal?: boolean } = {}
): Omit<PcosAnalyticsResponse, 'retrievedAt'> {
  // Never mix historical synthetic records and personal self-reported records.
  const syntheticOnly = !options.personal;
  const allMatchingLogs = rawLogs
    .filter((row) => row.is_synthetic_data === syntheticOnly)
    .map((row) => ({
      ...row,
      sleep_hours:
        row.sleep_hours === null || row.sleep_hours === undefined
          ? null
          : Number(row.sleep_hours),
      is_synthetic_data: syntheticOnly,
    }))
    .sort((a, b) => b.log_date.localeCompare(a.log_date));

  // Paginated subset for table display while summaries & charts reflect ALL matching records
  const paginatedLogs = allMatchingLogs.slice(
    filters.offset,
    filters.offset + filters.limit
  );

  const chronological = [...allMatchingLogs].sort((a, b) =>
    a.log_date.localeCompare(b.log_date)
  );

  const painValues = allMatchingLogs.map((l) => l.pain_level);
  const fatigueValues = allMatchingLogs.map((l) => l.fatigue_level);
  const acneValues = allMatchingLogs.map((l) => l.acne_severity);
  const sleepValues = allMatchingLogs.map((l) => l.sleep_hours);
  const cycleValues = allMatchingLogs.map((l) => l.cycle_day);
  const moodValues = allMatchingLogs.map((l) => l.mood_category);

  const symptomFrequency: PcosSymptomFrequencyItem[] = [
    {
      key: 'pain',
      label: 'Pelvic/Body Pain',
      recordedCount: painValues.filter((v) => v !== null).length,
      activeSymptomCount: painValues.filter((v) => v !== null && v > 0).length,
      averageValue: avgOverNonNull(painValues),
      unit: '/10',
    },
    {
      key: 'fatigue',
      label: 'Fatigue Level',
      recordedCount: fatigueValues.filter((v) => v !== null).length,
      activeSymptomCount: fatigueValues.filter((v) => v !== null && v > 0).length,
      averageValue: avgOverNonNull(fatigueValues),
      unit: '/10',
    },
    {
      key: 'acne',
      label: 'Acne Severity',
      recordedCount: acneValues.filter((v) => v !== null).length,
      activeSymptomCount: acneValues.filter((v) => v !== null && v > 0).length,
      averageValue: avgOverNonNull(acneValues),
      unit: '/5',
    },
    {
      key: 'cycle_day',
      label: 'Cycle Day Logged',
      recordedCount: cycleValues.filter((v) => v !== null).length,
      activeSymptomCount: cycleValues.filter((v) => v !== null).length,
      averageValue: avgOverNonNull(cycleValues),
      unit: 'day',
    },
    {
      key: 'sleep',
      label: 'Sleep Duration',
      recordedCount: sleepValues.filter((v) => v !== null).length,
      activeSymptomCount: sleepValues.filter((v) => v !== null).length,
      averageValue: avgOverNonNull(sleepValues),
      unit: 'hrs',
    },
    {
      key: 'mood',
      label: 'Mood Category',
      recordedCount: moodValues.filter((v) => v !== null).length,
      activeSymptomCount: moodValues.filter(
        (v) => v !== null && v !== 'calm' && v !== 'steady'
      ).length,
      averageValue: null,
      unit: 'entries',
    },
  ];

  const classifyScale10 = (val: number) => {
    if (val === 0) return 'None (0)' as const;
    if (val <= 3) return 'Mild' as const;
    if (val <= 6) return 'Moderate' as const;
    return 'Severe' as const;
  };

  const classifyScale5 = (val: number) => {
    if (val === 0) return 'None (0)' as const;
    if (val <= 2) return 'Mild' as const;
    if (val === 3) return 'Moderate' as const;
    return 'Severe' as const;
  };

  const buildBuckets = (
    values: Array<number | null>,
    classifier: (v: number) => 'None (0)' | 'Mild' | 'Moderate' | 'Severe'
  ) => {
    const counts = {
      'None (0)': 0,
      Mild: 0,
      Moderate: 0,
      Severe: 0,
    };
    for (const val of values) {
      if (val === null) continue;
      counts[classifier(val)] += 1;
    }
    return (['None (0)', 'Mild', 'Moderate', 'Severe'] as const).map((band) => ({
      band,
      count: counts[band],
    }));
  };

  const severityDistribution: PcosSeverityBucket[] = [
    {
      metric: 'pain',
      metricLabel: 'Pain Intensity (0–10)',
      buckets: buildBuckets(painValues, classifyScale10),
    },
    {
      metric: 'fatigue',
      metricLabel: 'Fatigue Intensity (0–10)',
      buckets: buildBuckets(fatigueValues, classifyScale10),
    },
    {
      metric: 'acne',
      metricLabel: 'Acne Severity (0–5)',
      buckets: buildBuckets(acneValues, classifyScale5),
    },
  ];

  const latestWithCycle = allMatchingLogs.find((l) => l.cycle_day !== null);
  const totalMatching = options.totalMatchingCount ?? allMatchingLogs.length;

  return {
    logs: paginatedLogs,
    filters,
    summary: {
      totalRecords: allMatchingLogs.length,
      dateRangeStart: chronological[0]?.log_date ?? null,
      dateRangeEnd: chronological[chronological.length - 1]?.log_date ?? null,
      avgPainLevel: avgOverNonNull(painValues),
      avgFatigueLevel: avgOverNonNull(fatigueValues),
      avgAcneSeverity: avgOverNonNull(acneValues),
      avgSleepHours: avgOverNonNull(sleepValues),
      latestCycleDay: latestWithCycle?.cycle_day ?? null,
    },
    charts: {
      symptomFrequency,
      painTrend: chronological.map((row) => ({
        date: row.log_date,
        pain_level: row.pain_level,
        fatigue_level: row.fatigue_level,
      })),
      cycleHistory: chronological.map((row) => ({
        date: row.log_date,
        cycle_day: row.cycle_day,
        pain_level: row.pain_level,
        mood_category: row.mood_category,
      })),
      severityDistribution,
    },
    pagination: {
      totalMatching,
      returnedCount: paginatedLogs.length,
      limit: filters.limit,
      offset: filters.offset,
      isTruncated: Boolean(options.isTruncated || totalMatching > allMatchingLogs.length),
    },
    policy: {
      isSyntheticOnly: syntheticOnly,
      clinicalDatasetsExcluded: true,
      medicalDisclaimer: syntheticOnly ? PCOS_MEDICAL_DISCLAIMER : 'Private self-reported wellness observations only. Not a diagnosis, clinical assessment, prediction, or treatment recommendation.',
    },
  };
}
