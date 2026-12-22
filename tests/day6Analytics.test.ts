import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createGbvAnalyticsRouter } from '../src/server/routes/gbvAnalytics.js';
import { createPcosLogsRouter } from '../src/server/routes/pcosLogs.js';
import type { AuthenticatedRequest } from '../src/server/middleware/requireAuth.js';
import { MultiLineTrendChart } from '../src/components/charts/MultiLineTrendChart.js';
import { HorizontalBarChart } from '../src/components/charts/HorizontalBarChart.js';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext.js';
import { GbvAnalyticsPage } from '../src/features/gbv-analytics/GbvAnalyticsPage.js';
import { HealthPcosPage } from '../src/features/health/HealthPcosPage.js';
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
} from '../src/features/gbv-analytics/gbvFilterState.js';
import {
  buildPcosQuerySearchParams,
  computePreviewPcosViewData,
  validatePcosDateFilterRange,
} from '../src/features/health/pcosFilterState.js';
import type { GbvAnalyticsSummaryResponse, PcosLogRecord } from '../src/types/safestride.js';

interface RecordedQuery {
  table: string;
  op: 'select' | 'insert' | 'delete';
  filters: Array<{ method: string; args: unknown[] }>;
  payload?: unknown;
}

class MockSupabaseBuilder {
  private readonly table: string;
  private readonly store: Record<string, Record<string, unknown>[]>;
  private readonly queries: RecordedQuery[];
  private readonly shouldErrorTables: Set<string>;
  private readonly errorCode: string | null;
  private op: 'select' | 'insert' | 'delete' = 'select';
  private filters: Array<{ method: string; args: unknown[] }> = [];
  private selectOptions: { count?: string; head?: boolean } | undefined;
  private insertPayload: Record<string, unknown> | null = null;
  private rangeBounds: [number, number] | null = null;
  private orderList: Array<{ col: string; ascending: boolean }> = [];
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';

  constructor(
    table: string,
    store: Record<string, Record<string, unknown>[]>,
    queries: RecordedQuery[],
    shouldErrorTables: Set<string>,
    errorCode: string | null = null
  ) {
    this.table = table;
    this.store = store;
    this.queries = queries;
    this.shouldErrorTables = shouldErrorTables;
    this.errorCode = errorCode;
  }

  select(_cols?: string, options?: { count?: string; head?: boolean }) {
    if (this.op !== 'insert' && this.op !== 'delete') {
      this.op = 'select';
    }
    this.selectOptions = options;
    return this;
  }

  insert(payload: Record<string, unknown>) {
    this.op = 'insert';
    this.insertPayload = payload;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push({ method: 'eq', args: [col, val] });
    return this;
  }

  in(col: string, vals: unknown[]) {
    this.filters.push({ method: 'in', args: [col, vals] });
    return this;
  }

  gte(col: string, val: unknown) {
    this.filters.push({ method: 'gte', args: [col, val] });
    return this;
  }

  lte(col: string, val: unknown) {
    this.filters.push({ method: 'lte', args: [col, val] });
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderList.push({ col, ascending: opts?.ascending ?? true });
    return this;
  }

  range(from: number, to: number) {
    this.rangeBounds = [from, to];
    return this;
  }

  single() {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle() {
    this.singleMode = 'maybeSingle';
    return this;
  }

  private async execute() {
    this.queries.push({
      table: this.table,
      op: this.op,
      filters: [...this.filters],
      payload: this.insertPayload ?? undefined,
    });

    if (this.shouldErrorTables.has(this.table)) {
      return {
        data: null,
        count: null,
        error: {
          message: 'simulated postgresql error with postgres://internal-secret-must-not-leak',
          code: this.errorCode ?? 'XX000',
        },
      };
    }

    const rows = this.store[this.table] ?? [];

    if (this.op === 'insert' && this.insertPayload) {
      if (this.errorCode) {
        return {
          data: null,
          count: null,
          error: { message: 'constraint error', code: this.errorCode },
        };
      }
      const created = {
        id: `33333333-3333-4333-8333-${String(rows.length + 1).padStart(12, '0')}`,
        is_synthetic_data: true,
        created_at: '2026-12-06T10:00:00.000Z',
        updated_at: '2026-12-06T10:00:00.000Z',
        ...this.insertPayload,
      };
      rows.push(created);
      this.store[this.table] = rows;
      return { data: created, count: 1, error: null };
    }

    const matches = rows.filter((row) =>
      this.filters.every((f) => {
        const [col, val] = f.args;
        const rowVal = row[String(col)];
        if (f.method === 'eq') return rowVal === val;
        if (f.method === 'in') return Array.isArray(val) && val.includes(rowVal);
        if (f.method === 'gte') return String(rowVal) >= String(val) || Number(rowVal) >= Number(val);
        if (f.method === 'lte') return String(rowVal) <= String(val) || Number(rowVal) <= Number(val);
        return true;
      })
    );

    if (this.op === 'delete') {
      const deleted = matches[0] ?? null;
      if (deleted) {
        this.store[this.table] = rows.filter((r) => r.id !== deleted.id);
      }
      return { data: deleted, count: deleted ? 1 : 0, error: null };
    }

    const sorted = [...matches];
    if (this.orderList.length > 0) {
      sorted.sort((a, b) => {
        for (const ord of this.orderList) {
          const av = a[ord.col];
          const bv = b[ord.col];
          if (av === bv) continue;
          const cmp =
            typeof av === 'number' && typeof bv === 'number'
              ? av - bv
              : String(av ?? '').localeCompare(String(bv ?? ''));
          if (cmp !== 0) return ord.ascending ? cmp : -cmp;
        }
        return 0;
      });
    }

    const totalCount = sorted.length;
    if (this.selectOptions?.head) {
      return { data: null, count: totalCount, error: null };
    }

    const sliced = this.rangeBounds
      ? sorted.slice(this.rangeBounds[0], this.rangeBounds[1] + 1)
      : sorted;

    if (this.singleMode === 'single' || this.singleMode === 'maybeSingle') {
      return { data: sliced[0] ?? null, count: totalCount, error: null };
    }

    return { data: sliced, count: totalCount, error: null };
  }

  then<TResult1 = unknown, TResult2 = never>(
    onfulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ) {
    return this.execute().then(onfulfilled, onrejected);
  }
}

function createMockSupabase(
  store: Record<string, Record<string, unknown>[]>,
  options: { errorTables?: string[]; errorCode?: string | null } = {}
) {
  const queries: RecordedQuery[] = [];
  const errorTables = new Set(options.errorTables ?? []);
  const client = {
    from(table: string) {
      return new MockSupabaseBuilder(
        table,
        store,
        queries,
        errorTables,
        options.errorCode ?? null
      );
    },
  };
  return { client, queries };
}

function createInjectedAuthMiddleware(userId: string, supabaseClient: unknown) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.headers.authorization) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    (req as AuthenticatedRequest).auth = {
      user: { id: userId } as never,
      accessToken: 'test-jwt',
      supabase: supabaseClient as never,
    };
    next();
  };
}

async function withServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>
) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const INDICATOR_A = '11111111-1111-4111-8111-111111111111';
const INDICATOR_B = '22222222-2222-4222-8222-222222222222';
const SOURCE_WB = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function makeBaseGbvStore(extraRows = 0) {
  const stats: Record<string, unknown>[] = [
    {
      id: 'stat-001',
      indicator_id: INDICATOR_A,
      source_id: SOURCE_WB,
      region_or_country: 'Germany',
      reporting_year: 2020,
      age_group: '15-49',
      sex_scope: 'female',
      metric_value: 18.5,
    },
    {
      id: 'stat-002',
      indicator_id: INDICATOR_A,
      source_id: SOURCE_WB,
      region_or_country: 'Germany',
      reporting_year: 2022,
      age_group: '15-49',
      sex_scope: 'female',
      metric_value: 17.2,
    },
    {
      id: 'stat-003',
      indicator_id: INDICATOR_A,
      source_id: SOURCE_WB,
      region_or_country: 'Kenya',
      reporting_year: 2020,
      age_group: '15-49',
      sex_scope: 'female',
      metric_value: 26.4,
    },
    // Different demographic cohort for Kenya in 2022 to verify non-pooling
    {
      id: 'stat-004',
      indicator_id: INDICATOR_A,
      source_id: SOURCE_WB,
      region_or_country: 'Kenya',
      reporting_year: 2022,
      age_group: '20-24',
      sex_scope: 'female',
      metric_value: 21.0,
    },
    // Incompatible indicator (count) must stay completely isolated from percentage indicator A
    {
      id: 'stat-005',
      indicator_id: INDICATOR_B,
      source_id: SOURCE_WB,
      region_or_country: 'Germany',
      reporting_year: 2022,
      age_group: 'all',
      sex_scope: 'female',
      metric_value: 1,
    },
  ];

  for (let i = 0; i < extraRows; i += 1) {
    stats.push({
      id: `stat-extra-${String(i).padStart(4, '0')}`,
      indicator_id: INDICATOR_B,
      source_id: SOURCE_WB,
      region_or_country: i % 2 === 0 ? 'France' : 'Brazil',
      reporting_year: 2019 + (i % 4),
      age_group: 'all',
      sex_scope: 'female',
      metric_value: 1,
    });
  }

  return {
    gbv_indicators: [
      {
        id: INDICATOR_A,
        indicator_code: 'SG.VAW.IPVR.ZS',
        indicator_name: 'Intimate partner violence prevalence (12 months)',
        indicator_definition: 'Proportion of ever-partnered women aged 15-49 subjected to physical or sexual violence.',
        measurement_unit: 'percentage',
      },
      {
        id: INDICATOR_B,
        indicator_code: 'SG.LAW.DV.INDX',
        indicator_name: 'Legislation exists on domestic violence (1=yes; 0=no)',
        indicator_definition: 'Binary legal indicator on domestic violence legislation.',
        measurement_unit: 'count',
      },
    ],
    verified_sources: [
      {
        id: SOURCE_WB,
        organization_name: 'World Bank Open Data / WHO',
        publication_title: 'World Development Indicators: Gender Statistics',
        source_url: 'https://data.worldbank.org/indicator/SG.VAW.IPVR.ZS',
        domain: 'gbv_statistics',
        verification_status: 'verified',
        last_verified_at: '2026-11-30',
      },
    ],
    gbv_statistics: stats,
  };
}

test('Prompt 20: rejects unauthenticated requests with 401 across GBV and PCOS endpoints', async () => {
  const { client } = createMockSupabase(makeBaseGbvStore());
  const app = express();
  app.use(express.json());
  app.use('/api/analytics/gbv', createGbvAnalyticsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', client) }));
  app.use('/api/pcos/logs', createPcosLogsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', client) }));

  await withServer(app, async (baseUrl) => {
    for (const [method, url] of [
      ['GET', `${baseUrl}/api/analytics/gbv/summary`],
      ['GET', `${baseUrl}/api/analytics/gbv`],
      ['GET', `${baseUrl}/api/pcos/logs`],
      ['POST', `${baseUrl}/api/pcos/logs`],
      ['DELETE', `${baseUrl}/api/pcos/logs/11111111-1111-4111-8111-111111111111`],
    ] as const) {
      const res = await fetch(url, { method });
      assert.equal(res.status, 401);
    }
  });
});

test('Prompt 20: GBV summary computes dynamic multi-batch totals (>1,000 rows) without hardcoding', async () => {
  // 1,204 total rows (5 base + 1,199 extra) spans 2 PostgREST 1,000-row batches
  const { client } = createMockSupabase(makeBaseGbvStore(1199));
  const app = express();
  app.use('/api/analytics/gbv', createGbvAnalyticsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', client) }));

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/analytics/gbv/summary`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      summary: {
        totalObservations: number;
        totalIndicators: number;
        totalCountries: number;
        latestObservationYear: number;
      };
      countries: string[];
    };
    assert.equal(body.summary.totalObservations, 1204);
    assert.equal(body.summary.totalIndicators, 2);
    assert.equal(body.summary.totalCountries, 4);
    assert.equal(body.summary.latestObservationYear, 2022);
    assert.deepEqual(body.countries, ['Brazil', 'France', 'Germany', 'Kenya']);
  });
});

test('Prompt 20: GBV validates bad filter parameters (400/404) cleanly', async () => {
  const { client } = createMockSupabase(makeBaseGbvStore());
  const app = express();
  app.use('/api/analytics/gbv', createGbvAnalyticsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', client) }));

  await withServer(app, async (baseUrl) => {
    const badUuid = await fetch(`${baseUrl}/api/analytics/gbv?indicatorId=not-a-uuid`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(badUuid.status, 400);

    const badRange = await fetch(`${baseUrl}/api/analytics/gbv?yearStart=2023&yearEnd=2020`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(badRange.status, 400);

    const outOfRangeYear = await fetch(`${baseUrl}/api/analytics/gbv?year=1850`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(outOfRangeYear.status, 400);

    const thirteenCountries = Array.from({ length: 13 }, (_, i) => `Country${i}`).join(',');
    const tooManyCountries = await fetch(
      `${baseUrl}/api/analytics/gbv?countries=${encodeURIComponent(thirteenCountries)}`,
      { headers: { Authorization: 'Bearer token' } }
    );
    assert.equal(tooManyCountries.status, 400);

    const missingIndicator = await fetch(
      `${baseUrl}/api/analytics/gbv?indicatorId=99999999-9999-4999-8999-999999999999`,
      { headers: { Authorization: 'Bearer token' } }
    );
    assert.equal(missingIndicator.status, 404);
  });
});

test('Prompt 20: GBV preserves missing observations as null (never 0), separates cohorts, and attributes sources distinctly', async () => {
  const { client, queries } = createMockSupabase(makeBaseGbvStore());
  const app = express();
  app.use('/api/analytics/gbv', createGbvAnalyticsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', client) }));

  await withServer(app, async (baseUrl) => {
    const res = await fetch(
      `${baseUrl}/api/analytics/gbv?indicatorId=${INDICATOR_A}&countries=Germany,Kenya&yearStart=2020&yearEnd=2022&comparisonYear=2021`,
      { headers: { Authorization: 'Bearer token' } }
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      indicator: { id: string; measurement_unit: string };
      trendYears: number[];
      trendSeries: Array<{
        country: string;
        age_group: string | null;
        points: Array<{ year: number; value: number | null }>;
      }>;
      comparisonBars: Array<{ country: string; value: number | null }>;
      cohortContext: { multipleCohortsPresent: boolean; ageGroups: string[] };
      methodologyNotes: {
        nonRankingNotice: string;
        missingValuePolicy: string;
        dateDistinctionNotice: string;
        surveyCoverageLimitation: string;
      };
      attributions: Array<{ organization_name: string; last_verified_at: string }>;
      observations: Array<{ reporting_year: number; last_verified_at: string }>;
    };

    // Indicator filtering pushed down to PostgreSQL
    const statQuery = queries.find((q) => q.table === 'gbv_statistics');
    assert.ok(statQuery);
    assert.ok(
      statQuery.filters.some(
        (f) => f.method === 'eq' && f.args[0] === 'indicator_id' && f.args[1] === INDICATOR_A
      )
    );
    assert.ok(
      statQuery.filters.some(
        (f) =>
          f.method === 'in' &&
          f.args[0] === 'region_or_country' &&
          Array.isArray(f.args[1]) &&
          f.args[1].includes('Germany')
      )
    );

    // 2021 has no observation -> MUST remain null, NEVER coerced to 0
    assert.deepEqual(body.trendYears, [2020, 2021, 2022]);
    const germanySeries = body.trendSeries.find((s) => s.country === 'Germany');
    assert.ok(germanySeries);
    assert.deepEqual(germanySeries.points, [
      { year: 2020, value: 18.5 },
      { year: 2021, value: null },
      { year: 2022, value: 17.2 },
    ]);

    // Kenya has two distinct age cohorts (15-49 and 20-24) -> kept separate, never averaged
    const kenyaSeriesList = body.trendSeries.filter((s) => s.country === 'Kenya');
    assert.equal(kenyaSeriesList.length, 2);
    assert.equal(body.cohortContext.multipleCohortsPresent, true);
    assert.deepEqual(body.cohortContext.ageGroups, ['15-49', '20-24']);

    // Comparison year 2021 with no observations yields value: null (never 0)
    assert.equal(body.comparisonBars.every((b) => b.value === null), true);

    // Observation reporting_year (2020/2022) stays distinct from verification date (2026-11-30)
    assert.equal(body.attributions[0]?.organization_name, 'World Bank Open Data / WHO');
    assert.equal(body.attributions[0]?.last_verified_at, '2026-11-30');
    assert.equal(body.observations[0]?.reporting_year, 2022);
    assert.equal(body.observations[0]?.last_verified_at, '2026-11-30');
    assert.match(body.methodologyNotes.nonRankingNotice, /not.*ranking/i);
    assert.match(body.methodologyNotes.surveyCoverageLimitation, /police-recorded crime/i);
  });
});

test('Prompt 20: PCOS logs enforce user isolation, synthetic-only flag, null vs 0 distinction, and schema validation', async () => {
  const user1 = 'user-1111-1111-1111-111111111111';
  const user2 = 'user-2222-2222-2222-222222222222';
  const store = {
    pcos_logs: [
      {
        id: 'pcos-u1-1',
        user_id: user1,
        log_date: '2026-11-20',
        cycle_day: 12,
        pain_level: 0, // Explicit zero must count in average & None(0)
        fatigue_level: 4,
        acne_severity: null, // Null must NOT count as 0!
        sleep_hours: 7.5,
        mood_category: 'steady',
        is_synthetic_data: true,
        created_at: '2026-11-20T09:00:00.000Z',
        updated_at: '2026-11-20T09:00:00.000Z',
      },
      {
        id: 'pcos-u1-2',
        user_id: user1,
        log_date: '2026-11-22',
        cycle_day: 14,
        pain_level: 6,
        fatigue_level: null,
        acne_severity: 2,
        sleep_hours: 6.5,
        mood_category: 'tired',
        is_synthetic_data: true,
        created_at: '2026-11-22T09:00:00.000Z',
        updated_at: '2026-11-22T09:00:00.000Z',
      },
      {
        id: 'pcos-u2-secret',
        user_id: user2,
        log_date: '2026-11-22',
        cycle_day: 20,
        pain_level: 9,
        fatigue_level: 9,
        acne_severity: 5,
        sleep_hours: 4.0,
        mood_category: 'anxious',
        is_synthetic_data: true,
        created_at: '2026-11-22T09:00:00.000Z',
        updated_at: '2026-11-22T09:00:00.000Z',
      },
    ],
  };

  const { client, queries } = createMockSupabase(store);
  const app = express();
  app.use(express.json());
  app.use('/api/pcos/logs', createPcosLogsRouter({ authMiddleware: createInjectedAuthMiddleware(user1, client) }));

  await withServer(app, async (baseUrl) => {
    // 1. GET filters strictly by user1 & is_synthetic_data = true
    const getRes = await fetch(`${baseUrl}/api/pcos/logs?startDate=2026-11-01&endDate=2026-11-30`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(getRes.status, 200);
    const body = (await getRes.json()) as {
      logs: Array<{ id: string; user_id: string }>;
      summary: { totalRecords: number; avgPainLevel: number; avgAcneSeverity: number };
      charts: {
        severityDistribution: Array<{ metric: string; buckets: Array<{ band: string; count: number }> }>;
      };
      policy: { isSyntheticOnly: boolean; clinicalDatasetsExcluded: boolean };
    };
    assert.equal(body.logs.length, 2);
    assert.ok(body.logs.every((l) => l.user_id === user1));
    assert.equal(body.summary.totalRecords, 2);
    // Pain: (0 + 6) / 2 = 3.0; Acne: only one recorded (2), null ignored -> 2.0
    assert.equal(body.summary.avgPainLevel, 3.0);
    assert.equal(body.summary.avgAcneSeverity, 2.0);
    assert.equal(body.policy.isSyntheticOnly, true);
    assert.equal(body.policy.clinicalDatasetsExcluded, true);

    const painDist = body.charts.severityDistribution.find((d) => d.metric === 'pain');
    assert.equal(painDist?.buckets.find((b) => b.band === 'None (0)')?.count, 1);
    assert.equal(painDist?.buckets.find((b) => b.band === 'Moderate')?.count, 1);

    const selectQuery = queries.find((q) => q.table === 'pcos_logs' && q.op === 'select');
    assert.ok(selectQuery?.filters.some((f) => f.method === 'eq' && f.args[0] === 'user_id' && f.args[1] === user1));
    assert.ok(selectQuery?.filters.some((f) => f.method === 'eq' && f.args[0] === 'is_synthetic_data' && f.args[1] === true));

    // 2. Reject forbidden client-supplied fields (403) and omitted notes field (400)
    const forbiddenSynthetic = await fetch(`${baseUrl}/api/pcos/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: JSON.stringify({ log_date: '2026-11-25', pain_level: 3, is_synthetic_data: false }),
    });
    assert.equal(forbiddenSynthetic.status, 403);

    const notesRejected = await fetch(`${baseUrl}/api/pcos/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: JSON.stringify({ log_date: '2026-11-25', pain_level: 3, notes: 'not allowed' }),
    });
    assert.equal(notesRejected.status, 400);

    const emptyMetrics = await fetch(`${baseUrl}/api/pcos/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: JSON.stringify({ log_date: '2026-11-25' }),
    });
    assert.equal(emptyMetrics.status, 400);

    // 3. Valid POST omits is_synthetic_data in insert payload (relying on DB DEFAULT true) and binds auth user_id
    const validPost = await fetch(`${baseUrl}/api/pcos/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: JSON.stringify({ log_date: '2026-11-25', pain_level: 4, cycle_day: 17 }),
    });
    assert.equal(validPost.status, 201);
    const insertQ = queries.find((q) => q.table === 'pcos_logs' && q.op === 'insert');
    assert.ok(insertQ?.payload && (insertQ.payload as Record<string, unknown>).user_id === user1);
    assert.equal(
      Object.prototype.hasOwnProperty.call(insertQ?.payload, 'is_synthetic_data'),
      false
    );
  });
});

test('Prompt 20: handles empty datasets cleanly and masks DB error details', async () => {
  const emptyStore = {
    gbv_indicators: [],
    verified_sources: [],
    gbv_statistics: [],
    pcos_logs: [],
  };
  const { client: emptyClient } = createMockSupabase(emptyStore);
  const appEmpty = express();
  appEmpty.use('/api/analytics/gbv', createGbvAnalyticsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', emptyClient) }));
  appEmpty.use('/api/pcos/logs', createPcosLogsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', emptyClient) }));

  await withServer(appEmpty, async (baseUrl) => {
    const gbvEmpty = await fetch(`${baseUrl}/api/analytics/gbv`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(gbvEmpty.status, 200);
    const gbvBody = (await gbvEmpty.json()) as { observations: unknown[]; summary: { filteredObservations: number } };
    assert.equal(gbvBody.observations.length, 0);
    assert.equal(gbvBody.summary.filteredObservations, 0);

    const pcosEmpty = await fetch(`${baseUrl}/api/pcos/logs`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(pcosEmpty.status, 200);
    const pcosBody = (await pcosEmpty.json()) as { logs: unknown[]; summary: { totalRecords: number; avgPainLevel: number | null } };
    assert.equal(pcosBody.logs.length, 0);
    assert.equal(pcosBody.summary.totalRecords, 0);
    assert.equal(pcosBody.summary.avgPainLevel, null);
  });

  // Database error handling without leaking internal error strings
  const { client: errClient } = createMockSupabase(makeBaseGbvStore(), {
    errorTables: ['gbv_statistics', 'pcos_logs'],
  });
  const appErr = express();
  appErr.use('/api/analytics/gbv', createGbvAnalyticsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', errClient) }));
  appErr.use('/api/pcos/logs', createPcosLogsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', errClient) }));

  await withServer(appErr, async (baseUrl) => {
    const gbvErr = await fetch(`${baseUrl}/api/analytics/gbv?indicatorId=${INDICATOR_A}`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(gbvErr.status, 500);
    const gbvText = await gbvErr.text();
    assert.equal(gbvText.includes('internal-secret-must-not-leak'), false);

    const pcosErr = await fetch(`${baseUrl}/api/pcos/logs`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(pcosErr.status, 500);
    const pcosText = await pcosErr.text();
    assert.equal(pcosText.includes('internal-secret-must-not-leak'), false);
  });
});

test('Prompt 20 Part B: GBV summary exposes per-indicator dimensions and preserves verified_sources across non-gbv domains', async () => {
  const SOURCE_LEGAL = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const store = makeBaseGbvStore();
  store.verified_sources.push({
    id: SOURCE_LEGAL,
    organization_name: 'World Bank Women, Business and the Law',
    publication_title: 'Domestic Violence Legislation Dataset',
    source_url: 'https://wbl.worldbank.org/',
    domain: 'legal',
    verification_status: 'verified',
    last_verified_at: '2026-11-30',
  });
  // Point INDICATOR_B observation at the verified legal-domain source
  const statB = store.gbv_statistics.find((row) => row.indicator_id === INDICATOR_B);
  assert.ok(statB);
  statB.source_id = SOURCE_LEGAL;

  const { client } = createMockSupabase(store);
  const app = express();
  app.use('/api/analytics/gbv', createGbvAnalyticsRouter({ authMiddleware: createInjectedAuthMiddleware('u1', client) }));

  await withServer(app, async (baseUrl) => {
    const summaryRes = await fetch(`${baseUrl}/api/analytics/gbv/summary`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(summaryRes.status, 200);
    const summaryBody = (await summaryRes.json()) as GbvAnalyticsSummaryResponse;

    assert.deepEqual(summaryBody.indicatorDimensions[INDICATOR_A]?.countries, ['Germany', 'Kenya']);
    assert.deepEqual(summaryBody.indicatorDimensions[INDICATOR_A]?.years, [2020, 2022]);
    assert.equal(summaryBody.indicatorDimensions[INDICATOR_A]?.observationCount, 4);

    assert.deepEqual(summaryBody.indicatorDimensions[INDICATOR_B]?.countries, ['Germany']);
    assert.deepEqual(summaryBody.indicatorDimensions[INDICATOR_B]?.years, [2022]);
    assert.equal(summaryBody.indicatorDimensions[INDICATOR_B]?.observationCount, 1);

    const queryRes = await fetch(`${baseUrl}/api/analytics/gbv?indicatorId=${INDICATOR_B}`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(queryRes.status, 200);
    const queryBody = (await queryRes.json()) as {
      observations: Array<{ organization_name: string; publication_title: string }>;
      attributions: Array<{ organization_name: string; domain?: string }>;
      availableCountries: string[];
      availableYears: number[];
      availableComparisonYears: Array<{ year: number; countryCount: number }>;
    };
    assert.equal(queryBody.observations.length, 1);
    assert.equal(queryBody.observations[0]?.organization_name, 'World Bank Women, Business and the Law');
    assert.equal(queryBody.observations[0]?.publication_title, 'Domestic Violence Legislation Dataset');
    assert.equal(queryBody.attributions[0]?.organization_name, 'World Bank Women, Business and the Law');
    assert.deepEqual(queryBody.availableCountries, ['Germany']);
    assert.deepEqual(queryBody.availableYears, [2022]);
    assert.deepEqual(queryBody.availableComparisonYears, [{ year: 2022, countryCount: 1 }]);
  });
});

test('Prompt 20 Part B: PCOS summary and all 4 charts aggregate across ALL matching records even when table limit is smaller', async () => {
  const user1 = 'user-1111-1111-1111-111111111111';
  const records: Record<string, unknown>[] = [
    {
      id: 'pcos-1',
      user_id: user1,
      log_date: '2026-11-01',
      cycle_day: 1,
      pain_level: 2,
      fatigue_level: 2,
      acne_severity: 1,
      sleep_hours: 8,
      mood_category: 'calm',
      is_synthetic_data: true,
      created_at: '2026-11-01T09:00:00.000Z',
      updated_at: '2026-11-01T09:00:00.000Z',
    },
    {
      id: 'pcos-2',
      user_id: user1,
      log_date: '2026-11-05',
      cycle_day: 5,
      pain_level: 4,
      fatigue_level: 4,
      acne_severity: 2,
      sleep_hours: 7,
      mood_category: 'steady',
      is_synthetic_data: true,
      created_at: '2026-11-05T09:00:00.000Z',
      updated_at: '2026-11-05T09:00:00.000Z',
    },
    {
      id: 'pcos-3',
      user_id: user1,
      log_date: '2026-11-10',
      cycle_day: 10,
      pain_level: 6,
      fatigue_level: 6,
      acne_severity: 3,
      sleep_hours: 6,
      mood_category: 'tired',
      is_synthetic_data: true,
      created_at: '2026-11-10T09:00:00.000Z',
      updated_at: '2026-11-10T09:00:00.000Z',
    },
    {
      id: 'pcos-4',
      user_id: user1,
      log_date: '2026-11-15',
      cycle_day: 15,
      pain_level: 8,
      fatigue_level: 8,
      acne_severity: 4,
      sleep_hours: 5,
      mood_category: 'anxious',
      is_synthetic_data: true,
      created_at: '2026-11-15T09:00:00.000Z',
      updated_at: '2026-11-15T09:00:00.000Z',
    },
    // Outside narrow date range
    {
      id: 'pcos-outside',
      user_id: user1,
      log_date: '2026-12-01',
      cycle_day: 3,
      pain_level: 10,
      fatigue_level: 10,
      acne_severity: 5,
      sleep_hours: 4,
      mood_category: 'low',
      is_synthetic_data: true,
      created_at: '2026-12-01T09:00:00.000Z',
      updated_at: '2026-12-01T09:00:00.000Z',
    },
  ];

  const { client } = createMockSupabase({ pcos_logs: records });
  const app = express();
  app.use('/api/pcos/logs', createPcosLogsRouter({ authMiddleware: createInjectedAuthMiddleware(user1, client) }));

  await withServer(app, async (baseUrl) => {
    // Request only limit=2 rows for table, across date range containing 4 matching records
    const res = await fetch(`${baseUrl}/api/pcos/logs?startDate=2026-11-01&endDate=2026-11-30&limit=2&offset=0`, {
      headers: { Authorization: 'Bearer token' },
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      logs: Array<{ id: string }>;
      summary: { totalRecords: number; avgPainLevel: number; dateRangeStart: string; dateRangeEnd: string };
      charts: { painTrend: Array<{ date: string }>; cycleHistory: Array<{ date: string }> };
      pagination: { totalMatching: number; returnedCount: number; limit: number; offset: number; isTruncated: boolean };
    };

    assert.equal(body.logs.length, 2);
    assert.equal(body.summary.totalRecords, 4);
    assert.equal(body.summary.avgPainLevel, 5); // (2 + 4 + 6 + 8) / 4 = 5.0 over ALL matching records, not just limit=2
    assert.equal(body.summary.dateRangeStart, '2026-11-01');
    assert.equal(body.summary.dateRangeEnd, '2026-11-15');
    assert.equal(body.charts.painTrend.length, 4);
    assert.equal(body.charts.cycleHistory.length, 4);
    assert.equal(body.pagination.totalMatching, 4);
    assert.equal(body.pagination.returnedCount, 2);
    assert.equal(body.pagination.isTruncated, false);
  });
});

test('Prompt 20 Part B Frontend: GBV filter state transitions prune incompatible filters, support year modes, and reset cleanly', () => {
  const summary: GbvAnalyticsSummaryResponse = {
    summary: {
      totalObservations: 10,
      totalIndicators: 2,
      totalCountries: 3,
      latestObservationYear: 2023,
      minYear: 2018,
      maxYear: 2023,
    },
    indicators: [
      {
        id: INDICATOR_A,
        indicator_code: 'SG.VAW.IPVR.ZS',
        indicator_name: 'Intimate partner violence',
        indicator_definition: 'Definition A',
        measurement_unit: 'percentage',
      },
      {
        id: INDICATOR_B,
        indicator_code: 'SG.LAW.DV.INDX',
        indicator_name: 'Domestic violence legislation',
        indicator_definition: 'Definition B',
        measurement_unit: 'count',
      },
    ],
    countries: ['Brazil', 'Germany', 'Kenya'],
    years: [2018, 2020, 2022, 2023],
    indicatorDimensions: {
      [INDICATOR_A]: { countries: ['Germany', 'Kenya'], years: [2018, 2020], observationCount: 4 },
      [INDICATOR_B]: { countries: ['Brazil', 'Germany'], years: [2022, 2023], observationCount: 6 },
    },
    sources: [],
    retrievedAt: '2026-12-07T00:00:00.000Z',
  };

  let state = createDefaultGbvFilterState(summary);
  assert.equal(state.indicatorId, INDICATOR_A);
  assert.deepEqual(getIndicatorDimensions(summary, INDICATOR_A).years, [2018, 2020]);

  // Select Germany & Kenya plus year 2020 in single mode
  state = {
    ...applySingleYearChange(state, '2020'),
    selectedCountries: ['Germany', 'Kenya'],
  };
  assert.equal(buildGbvQuerySearchParams(state).get('year'), '2020');
  assert.equal(buildGbvQuerySearchParams(state).get('comparisonYear'), '2020');

  // Switch to Indicator B: Kenya and 2020 are invalid for Indicator B -> pruned cleanly & comparisonYear cleared
  state = applyIndicatorSelection(state, INDICATOR_B, summary);
  assert.equal(state.indicatorId, INDICATOR_B);
  assert.deepEqual(state.selectedCountries, ['Germany']);
  assert.equal(state.yearMode, 'all');
  assert.equal(state.singleYear, '');
  assert.equal(state.comparisonYear, '');

  // Range validation catches inverted range
  state = applyYearModeChange(state, 'range');
  state = applyYearRangeChange(state, 'yearStart', '2023');
  state = applyYearRangeChange(state, 'yearEnd', '2022');
  assert.match(validateGbvFilterState(state) ?? '', /cannot be later/i);

  // Compatible comparison years respect active range
  state = applyYearRangeChange(state, 'yearStart', '2022');
  state = applyYearRangeChange(state, 'yearEnd', '2023');
  assert.equal(validateGbvFilterState(state), null);
  assert.deepEqual(
    getCompatibleComparisonYears(summary, null, state).map((y) => y.year),
    [2023, 2022]
  );

  // Reset restores defaults and page 1
  const reset = createDefaultGbvFilterState(summary);
  assert.equal(reset.indicatorId, INDICATOR_A);
  assert.deepEqual(reset.selectedCountries, []);
  assert.equal(reset.yearMode, 'all');
  assert.equal(reset.page, 1);
});

test('Prompt 20 Part B Frontend: PCOS date-range state helpers validate ranges, build query params, and update all 4 charts', () => {
  assert.match(validatePcosDateFilterRange('2026-12-10', '2026-12-01') ?? '', /cannot be later/i);
  assert.equal(validatePcosDateFilterRange('2026-11-01', '2026-11-30'), null);

  const params = buildPcosQuerySearchParams('2026-11-01', '2026-11-15', 120, 0);
  assert.equal(params.get('startDate'), '2026-11-01');
  assert.equal(params.get('endDate'), '2026-11-15');

  const sampleLogs: PcosLogRecord[] = [
    {
      id: 'l1',
      user_id: 'u1',
      log_date: '2026-11-02',
      cycle_day: 4,
      pain_level: 2,
      fatigue_level: 3,
      acne_severity: 1,
      sleep_hours: 8,
      mood_category: 'calm',
      is_synthetic_data: true,
      created_at: '2026-11-02T09:00:00.000Z',
      updated_at: '2026-11-02T09:00:00.000Z',
    },
    {
      id: 'l2',
      user_id: 'u1',
      log_date: '2026-11-20',
      cycle_day: 22,
      pain_level: 8,
      fatigue_level: 7,
      acne_severity: 4,
      sleep_hours: 5,
      mood_category: 'anxious',
      is_synthetic_data: true,
      created_at: '2026-11-20T09:00:00.000Z',
      updated_at: '2026-11-20T09:00:00.000Z',
    },
  ];

  const narrow = computePreviewPcosViewData(sampleLogs, '2026-11-15', '2026-11-30');
  assert.equal(narrow.summary.totalRecords, 1);
  assert.equal(narrow.summary.avgPainLevel, 8);
  assert.equal(narrow.charts.painTrend.length, 1);
  assert.equal(narrow.charts.cycleHistory.length, 1);
});

test('Prompt 20 Part B Frontend UI: renders single-observation markers with halo, null labels, and visible GBV/PCOS filter controls', () => {
  // 1. Single observation in MultiLineTrendChart renders halo + point circle and NO artificial connecting <path>
  const singlePointHtml = renderToStaticMarkup(
    React.createElement(MultiLineTrendChart, {
      title: 'Single Point GBV Trend',
      yAxisLabel: 'Percentage (%)',
      unitSuffix: ' %',
      ariaLabel: 'Single observation test chart',
      xLabels: ['2020', '2021', '2022'],
      series: [
        {
          id: 'Germany',
          label: 'Germany (female, 15-49)',
          points: [
            { xLabel: '2020', value: null },
            { xLabel: '2021', value: 19.4 },
            { xLabel: '2022', value: null },
          ],
        },
      ],
    })
  );
  assert.match(singlePointHtml, /<circle/);
  assert.match(singlePointHtml, /fill-opacity="0\.18"/);
  assert.equal(singlePointHtml.includes('<path'), false);

  // 2. Empty trend chart renders meaningful message rather than broken blank box
  const emptyTrendHtml = renderToStaticMarkup(
    React.createElement(MultiLineTrendChart, {
      title: 'Empty Trend',
      yAxisLabel: 'Percentage (%)',
      ariaLabel: 'Empty trend',
      xLabels: [],
      series: [],
      emptyMessage: 'No reported GBV observations exist for this filter.',
    })
  );
  assert.match(emptyTrendHtml, /No reported GBV observations exist for this filter\./);

  // 3. HorizontalBarChart preserves null observations cleanly as Unavailable (null)
  const barHtml = renderToStaticMarkup(
    React.createElement(HorizontalBarChart, {
      title: 'Comparison',
      unitLabel: '%',
      items: [
        { id: 'de', label: 'Germany', value: 18.5 },
        { id: 'ke', label: 'Kenya', value: null },
      ],
    })
  );
  assert.match(barHtml, /18\.5 %/);
  assert.match(barHtml, /Unavailable \(null\)/);

  // 4. Authenticated GbvAnalyticsPage and HealthPcosPage render visible indicator selector, reset controls, and date inputs
  const mockAuthValue: AuthContextValue = {
    isConfigured: true,
    configMessage: null,
    session: { access_token: 'mock-jwt', user: { id: 'user-1111' } } as never,
    user: { id: 'user-1111' } as never,
    profile: null,
    authLoading: false,
    profileLoading: false,
    profileError: null,
    sessionExpiredMessage: null,
    passwordRecoveryMode: false,
    clearSessionExpiredMessage: () => {},
    clearPasswordRecoveryMode: () => {},
    signUpWithEmail: async () => ({ ok: true, message: '' }),
    signInWithEmail: async () => ({ ok: true, message: '' }),
    resendConfirmationEmail: async () => ({ ok: true, message: '' }),
    requestPasswordReset: async () => ({ ok: true, message: '' }),
    completePasswordReset: async () => ({ ok: true, message: '' }),
    refreshProfile: async () => {},
    updateProfile: async () => ({ ok: true, message: '' }),
    handleSessionExpired: async () => {},
    signOut: async () => {},
  };

  const gbvPageHtml = renderToStaticMarkup(
    React.createElement(
      AuthContext.Provider,
      { value: mockAuthValue },
      React.createElement(GbvAnalyticsPage)
    )
  );
  assert.match(gbvPageHtml, /id="gbv-indicator-select"/);
  assert.match(gbvPageHtml, /Reset Filters/);
  assert.match(gbvPageHtml, /id="gbv-country-search"/);

  const pcosPageHtml = renderToStaticMarkup(
    React.createElement(
      AuthContext.Provider,
      { value: mockAuthValue },
      React.createElement(HealthPcosPage)
    )
  );
  assert.match(pcosPageHtml, /id="pcos-filter-start"/);
  assert.match(pcosPageHtml, /id="pcos-filter-end"/);
  assert.match(pcosPageHtml, /Reset Date Filter/);
  assert.match(pcosPageHtml, /Your private wellness journal/);
});

