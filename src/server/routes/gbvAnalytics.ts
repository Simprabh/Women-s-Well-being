import { Router, type RequestHandler } from 'express';
import {
  buildGbvAnalyticsPayload,
  parseGbvQueryParams,
  type RawGbvStatRecord,
} from '../lib/analyticsValidation.js';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import type { GbvIndicatorMeta, GbvSourceMeta } from '../../types/safestride.js';

const INDICATOR_SELECT_COLUMNS =
  'id, indicator_code, indicator_name, indicator_definition, measurement_unit';
const SOURCE_SELECT_COLUMNS =
  'id, organization_name, publication_title, source_url, domain, verification_status, last_verified_at';
// Intentionally excludes etl_log_id and is_synthetic_data which are omitted from authenticated column grants
const GBV_STAT_SELECT_COLUMNS =
  'id, indicator_id, source_id, region_or_country, reporting_year, age_group, sex_scope, metric_value';
const GBV_SUMMARY_META_COLUMNS = 'id, indicator_id, region_or_country, reporting_year';

const POSTGREST_BATCH_SIZE = 1000;
const MAX_SUMMARY_SCAN_ROWS = 15000;
const MAX_QUERY_SCAN_ROWS = 5000;

export interface GbvAnalyticsRouterOptions {
  authMiddleware?: RequestHandler;
}

export function createGbvAnalyticsRouter(options: GbvAnalyticsRouterOptions = {}) {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;

  router.use(authMiddleware);

  /**
   * GET /api/analytics/gbv/summary
   * Computes dynamic totals, indicator catalog, countries, years, and verified sources from PostgreSQL.
   */
  router.get('/summary', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    try {
      const [indicatorsRes, sourcesRes, countRes] = await Promise.all([
        auth.supabase
          .from('gbv_indicators')
          .select(INDICATOR_SELECT_COLUMNS)
          .order('indicator_name', { ascending: true }),
        auth.supabase
          .from('verified_sources')
          .select(SOURCE_SELECT_COLUMNS)
          .eq('verification_status', 'verified')
          .order('organization_name', { ascending: true }),
        auth.supabase
          .from('gbv_statistics')
          .select('id', { count: 'exact', head: true }),
      ]);

      if (indicatorsRes.error || sourcesRes.error || countRes.error) {
        res.status(500).json({
          error: 'Unable to load GBV analytics metadata from PostgreSQL.',
          code: 'GBV_METADATA_QUERY_FAILED',
        });
        return;
      }

      const indicators = (indicatorsRes.data ?? []) as GbvIndicatorMeta[];
      const sources = (sourcesRes.data ?? []) as GbvSourceMeta[];
      const exactTotalObservations = countRes.count ?? 0;

      const countrySet = new Set<string>();
      const yearSet = new Set<number>();
      const dimensionsAcc = new Map<
        string,
        { countries: Set<string>; years: Set<number>; count: number }
      >();
      let offset = 0;
      let scanned = 0;

      while (scanned < MAX_SUMMARY_SCAN_ROWS) {
        const { data: batch, error: batchErr } = await auth.supabase
          .from('gbv_statistics')
          .select(GBV_SUMMARY_META_COLUMNS)
          .order('id', { ascending: true })
          .range(offset, offset + POSTGREST_BATCH_SIZE - 1);

        if (batchErr) {
          res.status(500).json({
            error: 'Unable to aggregate GBV summary dimensions from PostgreSQL.',
            code: 'GBV_SUMMARY_SCAN_FAILED',
          });
          return;
        }

        const rows = (batch ?? []) as Array<{
          id: string;
          indicator_id: string;
          region_or_country: string;
          reporting_year: number;
        }>;

        for (const row of rows) {
          if (row.region_or_country) countrySet.add(row.region_or_country);
          const yr = Number(row.reporting_year);
          if (Number.isInteger(yr)) {
            yearSet.add(yr);
          }

          if (row.indicator_id) {
            let entry = dimensionsAcc.get(row.indicator_id);
            if (!entry) {
              entry = {
                countries: new Set<string>(),
                years: new Set<number>(),
                count: 0,
              };
              dimensionsAcc.set(row.indicator_id, entry);
            }
            entry.count += 1;
            if (row.region_or_country) entry.countries.add(row.region_or_country);
            if (Number.isInteger(yr)) entry.years.add(yr);
          }
        }

        scanned += rows.length;
        if (rows.length < POSTGREST_BATCH_SIZE) break;
        offset += POSTGREST_BATCH_SIZE;
      }

      const years = Array.from(yearSet).sort((a, b) => a - b);
      const countries = Array.from(countrySet).sort((a, b) => a.localeCompare(b));
      const indicatorDimensions: Record<
        string,
        { countries: string[]; years: number[]; observationCount: number }
      > = {};

      for (const ind of indicators) {
        const acc = dimensionsAcc.get(ind.id);
        indicatorDimensions[ind.id] = {
          countries: acc
            ? Array.from(acc.countries).sort((a, b) => a.localeCompare(b))
            : [],
          years: acc ? Array.from(acc.years).sort((a, b) => a - b) : [],
          observationCount: acc ? acc.count : 0,
        };
      }

      res.json({
        summary: {
          totalObservations: exactTotalObservations || scanned,
          totalIndicators: indicators.length,
          totalCountries: countries.length,
          minYear: years.length > 0 ? years[0] : null,
          maxYear: years.length > 0 ? years[years.length - 1] : null,
          latestObservationYear: years.length > 0 ? years[years.length - 1] : null,
        },
        indicators,
        countries,
        years,
        indicatorDimensions,
        sources,
        retrievedAt: new Date().toISOString(),
      });
    } catch {
      res.status(500).json({
        error: 'Unexpected error while loading GBV analytics summary.',
        code: 'GBV_SUMMARY_UNEXPECTED_ERROR',
      });
    }
  });

  /**
   * GET /api/analytics/gbv
   * Queries filtered GBV statistics for a single indicator, keeping missing years null and cohorts separated.
   */
  router.get('/', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const parsed = parseGbvQueryParams(req.query as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({
        error: parsed.error,
        code: 'INVALID_GBV_FILTER_PARAMS',
      });
      return;
    }

    const filters = parsed.value;

    try {
      const [indicatorsRes, sourcesRes] = await Promise.all([
        auth.supabase
          .from('gbv_indicators')
          .select(INDICATOR_SELECT_COLUMNS)
          .order('indicator_name', { ascending: true }),
        auth.supabase
          .from('verified_sources')
          .select(SOURCE_SELECT_COLUMNS)
          .eq('verification_status', 'verified'),
      ]);

      if (indicatorsRes.error || sourcesRes.error) {
        res.status(500).json({
          error: 'Unable to retrieve indicator or source metadata from PostgreSQL.',
          code: 'GBV_QUERY_METADATA_FAILED',
        });
        return;
      }

      const indicators = (indicatorsRes.data ?? []) as GbvIndicatorMeta[];
      const sources = (sourcesRes.data ?? []) as GbvSourceMeta[];
      const sourcesById = new Map<string, GbvSourceMeta>(sources.map((s) => [s.id, s]));

      let selectedIndicator: GbvIndicatorMeta | null = null;
      if (filters.indicatorId) {
        selectedIndicator =
          indicators.find((item) => item.id === filters.indicatorId) ?? null;
        if (!selectedIndicator) {
          res.status(404).json({
            error: 'Selected GBV indicator was not found.',
            code: 'INDICATOR_NOT_FOUND',
          });
          return;
        }
      } else if (filters.indicatorCode) {
        selectedIndicator =
          indicators.find((item) => item.indicator_code === filters.indicatorCode) ?? null;
        if (!selectedIndicator) {
          res.status(404).json({
            error: 'Selected GBV indicator code was not found.',
            code: 'INDICATOR_NOT_FOUND',
          });
          return;
        }
      } else {
        selectedIndicator = indicators[0] ?? null;
      }

      if (!selectedIndicator) {
        res.json({
          indicator: null,
          filters: {
            ...filters,
            indicatorId: null,
          },
          summary: {
            filteredObservations: 0,
            filteredCountries: 0,
            latestObservationYear: null,
            earliestObservationYear: null,
          },
          cohortContext: {
            ageGroups: [],
            sexScopes: [],
            multipleCohortsPresent: false,
            selectedCohortNote: null,
          },
          methodologyNotes: {
            isSurveyPrevalenceWarning: true,
            nonRankingNotice:
              'Country values reflect reported survey or institutional indicator measurements and must not be interpreted as an overall ranking of women’s safety.',
            missingValuePolicy:
              'Missing observation years remain blank (null) and are never converted to 0.',
            dateDistinctionNotice:
              'Observation reporting years represent the underlying statistical reference period, distinct from verification dates (last_verified_at).',
            surveyCoverageLimitation:
              'Survey-based prevalence indicators measure respondent-reported experiences rather than police-recorded crime rates.',
          },
          attributions: [],
          trendYears: [],
          trendSeries: [],
          comparisonYearUsed: null,
          availableCountries: [],
          availableYears: [],
          availableComparisonYears: [],
          comparisonBars: [],
          observations: [],
          pagination: {
            page: 1,
            limit: filters.limit,
            totalRows: 0,
            totalPages: 1,
          },
          retrievedAt: new Date().toISOString(),
        });
        return;
      }

      const rawRows: RawGbvStatRecord[] = [];
      let offset = 0;

      while (rawRows.length < MAX_QUERY_SCAN_ROWS) {
        let queryBuilder = auth.supabase
          .from('gbv_statistics')
          .select(GBV_STAT_SELECT_COLUMNS)
          .eq('indicator_id', selectedIndicator.id);

        if (filters.countries.length > 0) {
          queryBuilder = queryBuilder.in('region_or_country', filters.countries);
        }
        if (filters.yearStart !== null) {
          queryBuilder = queryBuilder.gte('reporting_year', filters.yearStart);
        }
        if (filters.yearEnd !== null) {
          queryBuilder = queryBuilder.lte('reporting_year', filters.yearEnd);
        }

        const { data: batch, error: statsError } = await queryBuilder
          .order('reporting_year', { ascending: false })
          .order('region_or_country', { ascending: true })
          .order('id', { ascending: true })
          .range(offset, offset + POSTGREST_BATCH_SIZE - 1);

        if (statsError) {
          res.status(500).json({
            error: 'Unable to query filtered GBV observations from PostgreSQL.',
            code: 'GBV_OBSERVATIONS_QUERY_FAILED',
          });
          return;
        }

        const typedBatch = (batch ?? []) as RawGbvStatRecord[];
        rawRows.push(...typedBatch);

        if (typedBatch.length < POSTGREST_BATCH_SIZE) break;
        offset += POSTGREST_BATCH_SIZE;
      }

      const built = buildGbvAnalyticsPayload({
        indicator: selectedIndicator,
        rawRows,
        sourcesById,
        filters,
      });

      res.json({
        ...built,
        filters: {
          ...filters,
          indicatorId: selectedIndicator.id,
        },
        retrievedAt: new Date().toISOString(),
      });
    } catch {
      res.status(500).json({
        error: 'Unexpected error while loading GBV analytics.',
        code: 'GBV_QUERY_UNEXPECTED_ERROR',
      });
    }
  });

  return router;
}

export default createGbvAnalyticsRouter();
