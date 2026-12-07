import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { FieldPath } from 'firebase-admin/firestore';
import {
  getFirebaseHealthSnapshot,
  getFirestoreInstance,
  getOrInitFirebaseApp,
  resetFirebaseAdminStateForTests,
  resolveFirebaseCredentialConfig,
} from '../src/server/lib/firebaseAdmin.js';
import {
  parseResourceListQuery,
  validateAndNormalizeResourceDoc,
  type FirestoreDatabaseLike,
  type FirestoreDocSnapshotLike,
} from '../src/server/lib/firestoreValidation.js';
import { createResourcesRouter } from '../src/server/routes/resources.js';
import healthRouter from '../src/server/routes/health.js';

function makeValidBaseDoc(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Digital Privacy Checklist',
    summary: 'Practical account and device security steps.',
    content: 'Review recovery emails, enable two-factor authentication, and audit location permissions.',
    category: 'digital_safety',
    source_name: 'UN Women',
    source_url: 'https://www.unwomen.org/en/what-we-do/ending-violence-against-women',
    language: 'en',
    tags: ['privacy', 'safety'],
    verification_status: 'verified',
    is_published: true,
    is_synthetic: false,
    created_at: '2026-11-20T09:00:00.000Z',
    updated_at: '2026-11-25T10:00:00.000Z',
    last_verified_at: '2026-11-26T12:00:00.000Z',
    ...overrides,
  };
}

class MockFirestoreDb implements FirestoreDatabaseLike {
  private readonly store: Record<string, Record<string, Record<string, unknown>>>;
  private readonly shouldThrow: boolean;
  public readCount = 0;

  constructor(
    store: Record<string, Record<string, Record<string, unknown>>>,
    options: { shouldThrow?: boolean } = {}
  ) {
    this.store = store;
    this.shouldThrow = Boolean(options.shouldThrow);
  }

  collection(collectionPath: string) {
    const colData = this.store[collectionPath] ?? {};
    const shouldThrow = this.shouldThrow;
    const recordRead = (n: number) => {
      this.readCount += n;
    };

    const buildQuery = (
      filters: Array<{ field: string; value: unknown }> = [],
      orders: Array<{ field: string; dir: 'asc' | 'desc' }> = [],
      afterId: string | null = null,
      limitCount: number | null = null
    ) => ({
      where(fieldPath: string, _opStr: '==', value: unknown) {
        return buildQuery(
          [...filters, { field: fieldPath, value }],
          orders,
          afterId,
          limitCount
        );
      },
      orderBy(fieldPath: string | FieldPath, directionStr: 'asc' | 'desc' = 'asc') {
        const resolvedField =
          typeof fieldPath === 'string'
            ? fieldPath
            : fieldPath.isEqual(FieldPath.documentId())
              ? '__name__'
              : String(fieldPath);
        return buildQuery(
          filters,
          [...orders, { field: resolvedField, dir: directionStr }],
          afterId,
          limitCount
        );
      },
      startAfter(snapshot: FirestoreDocSnapshotLike) {
        return buildQuery(filters, orders, snapshot.id, limitCount);
      },
      limit(limitNum: number) {
        return buildQuery(filters, orders, afterId, limitNum);
      },
      async get() {
        if (shouldThrow) {
          throw new Error('FAILED_PRECONDITION: Simulated Firestore error');
        }

        let entries = Object.entries(colData).filter(([, doc]) =>
          filters.every((f) => doc[f.field] === f.value)
        );

        if (orders.length > 0) {
          entries.sort(([aId, aDoc], [bId, bDoc]) => {
            for (const ord of orders) {
              const av = ord.field === '__name__' ? aId : String(aDoc[ord.field] ?? '');
              const bv = ord.field === '__name__' ? bId : String(bDoc[ord.field] ?? '');
              const cmp = ord.dir === 'desc' ? bv.localeCompare(av) : av.localeCompare(bv);
              if (cmp !== 0) return cmp;
            }
            return 0;
          });
        }

        if (afterId) {
          const idx = entries.findIndex(([id]) => id === afterId);
          if (idx >= 0) {
            entries = entries.slice(idx + 1);
          }
        }

        if (limitCount !== null) {
          entries = entries.slice(0, limitCount);
        }

        recordRead(entries.length);

        return {
          docs: entries.map(([id, data]) => ({
            id,
            exists: true,
            data: () => data,
          })),
        };
      },
    });

    return {
      ...buildQuery(),
      doc(documentPath: string) {
        return {
          async get(): Promise<FirestoreDocSnapshotLike> {
            recordRead(1);
            const found = colData[documentPath];
            return {
              id: documentPath,
              exists: Boolean(found),
              data: () => found,
            };
          },
        };
      },
    };
  }
}

async function startTestServer(app: express.Express): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to obtain test server port');
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

test('Firebase Admin resolves missing/placeholder credentials gracefully without throwing', () => {
  resetFirebaseAdminStateForTests();

  const resolvedEmpty = resolveFirebaseCredentialConfig({} as NodeJS.ProcessEnv);
  assert.equal(resolvedEmpty.source, 'none');

  const resolvedPlaceholder = resolveFirebaseCredentialConfig({
    FIREBASE_PROJECT_ID: 'YOUR_FIREBASE_PROJECT_ID',
    FIREBASE_CLIENT_EMAIL: 'YOUR_FIREBASE_CLIENT_EMAIL',
    FIREBASE_PRIVATE_KEY: 'YOUR_FIREBASE_SERVER_PRIVATE_KEY',
  } as NodeJS.ProcessEnv);
  assert.equal(resolvedPlaceholder.source, 'none');

  assert.equal(getOrInitFirebaseApp({} as NodeJS.ProcessEnv), null);
  assert.equal(getFirestoreInstance({} as NodeJS.ProcessEnv), null);

  const health = getFirebaseHealthSnapshot({} as NodeJS.ProcessEnv);
  assert.equal(health.configurationAvailable, false);
  assert.equal(health.adminInitialized, false);
  assert.equal(health.liveConnectivity, 'not_configured');
});

test('Validation excludes demo_awareness_001, synthetic, unpublished, unverified, and numeric-IP URLs', () => {
  const demoDoc = {
    title: 'Personal Safety Awareness (Demo)',
    summary: 'Sample article for testing SafeStride',
    content: 'Fictional educational content for database testing only.',
    category: 'personal_safety',
    source_name: 'SafeStride Demo',
    source_url: 'https://example.test',
    language: 'en',
    tags: ['safety', 'awareness'],
    verification_status: 'unverified',
    is_published: false,
    is_synthetic: true,
    created_at: '2026-12-03T10:00:00.000Z',
    updated_at: '2026-12-03T10:00:00.000Z',
    last_verified_at: null,
  };
  assert.equal(
    validateAndNormalizeResourceDoc('awareness_articles', 'demo_awareness_001', demoDoc).ok,
    false
  );

  // Even if flags were flipped, exclusion list + example.test check block demo_awareness_001
  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'demo_awareness_001',
      makeValidBaseDoc({ source_url: 'https://www.unwomen.org/' })
    ).ok,
    false
  );

  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'art_synthetic',
      makeValidBaseDoc({ is_synthetic: true })
    ).ok,
    false
  );
  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'art_unpublished',
      makeValidBaseDoc({ is_published: false })
    ).ok,
    false
  );
  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'art_unverified',
      makeValidBaseDoc({ verification_status: 'unverified' })
    ).ok,
    false
  );
  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'art_null_verified_at',
      makeValidBaseDoc({ last_verified_at: null })
    ).ok,
    false
  );
  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'art_js_url',
      makeValidBaseDoc({ source_url: 'javascript:alert(1)' })
    ).ok,
    false
  );
  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'art_ip_url',
      makeValidBaseDoc({ source_url: 'https://192.168.1.50/guide' })
    ).ok,
    false
  );
  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'art_future',
      makeValidBaseDoc({ last_verified_at: '2099-01-01T00:00:00.000Z' })
    ).ok,
    false
  );

  const validAwareness = validateAndNormalizeResourceDoc(
    'awareness_articles',
    'unwomen_digital_safety_en_a1b2c3d4',
    makeValidBaseDoc({ key_takeaways: ['Use MFA'], read_minutes: 5 })
  );
  assert.equal(validAwareness.ok, true);
});

test('Optional fields (text_line, access_url, chat_url, read_minutes) reject malformed or unverified inputs', () => {
  // Valid helpline with safe optional text_line & chat_url
  const validHelpline = validateAndNormalizeResourceDoc(
    'helplines',
    'hl_rainn_us_en',
    makeValidBaseDoc({
      title: 'RAINN National Sexual Assault Hotline',
      category: 'sexual_assault_support',
      source_name: 'RAINN',
      source_url: 'https://www.rainn.org/',
      country_or_region: 'United States',
      phone_number: '1-800-656-4673',
      availability: '24/7',
      is_toll_free: true,
      text_line: 'Text HOPE to 64673',
      chat_url: 'https://hotline.rainn.org/online',
    })
  );
  assert.equal(validHelpline.ok, true);

  // Reject URL inside text_line
  assert.equal(
    validateAndNormalizeResourceDoc(
      'helplines',
      'hl_bad_text_url',
      makeValidBaseDoc({
        category: 'national_hotline',
        country_or_region: 'United States',
        phone_number: '988',
        availability: '24/7',
        text_line: 'https://evil.org',
      })
    ).ok,
    false
  );

  // Reject fictional 555-01xx in text_line
  assert.equal(
    validateAndNormalizeResourceDoc(
      'helplines',
      'hl_bad_text_555',
      makeValidBaseDoc({
        category: 'national_hotline',
        country_or_region: 'United States',
        phone_number: '988',
        availability: '24/7',
        text_line: '555-0142',
      })
    ).ok,
    false
  );

  // Reject insecure chat_url / access_url
  assert.equal(
    validateAndNormalizeResourceDoc(
      'helplines',
      'hl_bad_chat_url',
      makeValidBaseDoc({
        category: 'national_hotline',
        country_or_region: 'United States',
        phone_number: '988',
        availability: '24/7',
        chat_url: 'http://insecure.org/chat',
      })
    ).ok,
    false
  );

  assert.equal(
    validateAndNormalizeResourceDoc(
      'gbv_support_resources',
      'gbv_bad_access_url',
      makeValidBaseDoc({
        category: 'crisis_support',
        region: 'Global',
        support_scope: 'Crisis referral',
        access_url: 'https://example.test/help',
      })
    ).ok,
    false
  );

  // Reject out-of-range optional read_minutes
  assert.equal(
    validateAndNormalizeResourceDoc(
      'awareness_articles',
      'art_bad_minutes',
      makeValidBaseDoc({ read_minutes: 0 })
    ).ok,
    false
  );
});

test('Query parameter validation enforces bounded limit, valid category, language, and cursor', () => {
  const defaults = parseResourceListQuery({}, 'awareness_articles');
  assert.equal(defaults.ok, true);
  if (defaults.ok) {
    assert.equal(defaults.value.limit, 10);
  }

  assert.equal(parseResourceListQuery({ limit: '21' }, 'awareness_articles').ok, false);
  assert.equal(parseResourceListQuery({ limit: '0' }, 'awareness_articles').ok, false);
  assert.equal(parseResourceListQuery({ limit: 'abc' }, 'awareness_articles').ok, false);
  assert.equal(parseResourceListQuery({ category: 'hacked' }, 'helplines').ok, false);
  assert.equal(parseResourceListQuery({ language: 'INVALID!' }, 'pcos_resources').ok, false);
  assert.equal(parseResourceListQuery({ cursor: '../bad' }, 'pcos_resources').ok, false);
  assert.equal(parseResourceListQuery({ unknown: '1' }, 'pcos_resources').ok, false);
});

test('Unauthenticated requests to all 5 /api/resources/* routes fail with HTTP 401', async () => {
  const app = express();
  app.use('/api/resources', createResourcesRouter());
  app.use('/api/health', healthRouter);

  const { baseUrl, close } = await startTestServer(app);
  try {
    const endpoints = [
      '/api/resources/awareness',
      '/api/resources/self-defence',
      '/api/resources/pcos',
      '/api/resources/gbv-support',
      '/api/resources/helplines',
    ];

    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep}`);
      assert.equal(res.status, 401, `Expected 401 for ${ep}`);
      const body = (await res.json()) as { code?: string };
      assert.equal(body.code, 'MISSING_BEARER_TOKEN');
    }

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as {
      integrations: { firebaseFirestore: string };
      runtimeHealthChecks: {
        firebaseConfigurationAvailable: boolean;
        firestoreLiveConnectivity: string;
      };
    };
    assert.equal(healthBody.runtimeHealthChecks.firebaseConfigurationAvailable, false);
    assert.equal(healthBody.runtimeHealthChecks.firestoreLiveConnectivity, 'not_configured');
    assert.equal(
      healthBody.integrations.firebaseFirestore,
      'backend_integrated_credentials_not_configured'
    );
  } finally {
    await close();
  }
});

test('Resource endpoints return HTTP 503 when Firestore is unconfigured or errors', async () => {
  const passAuth = (_req: Request, _res: Response, next: NextFunction) => next();

  const appUnconfigured = express();
  appUnconfigured.use(
    '/api/resources',
    createResourcesRouter({
      authMiddleware: passAuth,
      getDb: () => null,
    })
  );

  const srv1 = await startTestServer(appUnconfigured);
  try {
    const res = await fetch(`${srv1.baseUrl}/api/resources/awareness`);
    assert.equal(res.status, 503);
    const body = (await res.json()) as { code: string };
    assert.equal(body.code, 'FIRESTORE_NOT_CONFIGURED');
  } finally {
    await srv1.close();
  }

  let failureMarked = false;
  const failingDb = new MockFirestoreDb({}, { shouldThrow: true });
  const appFailing = express();
  appFailing.use(
    '/api/resources',
    createResourcesRouter({
      authMiddleware: passAuth,
      getDb: () => failingDb,
      onFirestoreFailure: () => {
        failureMarked = true;
      },
    })
  );

  const srv2 = await startTestServer(appFailing);
  try {
    const res = await fetch(`${srv2.baseUrl}/api/resources/helplines`);
    assert.equal(res.status, 503);
    const body = (await res.json()) as { code: string };
    assert.equal(body.code, 'FIRESTORE_UNAVAILABLE');
    assert.equal(failureMarked, true);
  } finally {
    await srv2.close();
  }
});

test('Pagination advances cleanly when an entire fetched page contains invalid documents, and preserves deterministic tie-breaking', async () => {
  const passAuth = (_req: Request, _res: Response, next: NextFunction) => next();

  const mockDb = new MockFirestoreDb({
    awareness_articles: {
      // Page 1 (newest timestamps) has 2 docs that pass Firestore predicate but fail runtime URL validation
      art_invalid_url_1: makeValidBaseDoc({
        title: 'Invalid URL 1',
        source_url: 'https://example.test/1',
        last_verified_at: '2026-12-05T12:00:00.000Z',
      }),
      art_invalid_url_2: makeValidBaseDoc({
        title: 'Invalid URL 2',
        source_url: 'https://example.test/2',
        last_verified_at: '2026-12-04T12:00:00.000Z',
      }),
      // Page 2+ share exact identical timestamp -> deterministic ID descending tie-break (tie_c, tie_b, tie_a)
      tie_a: makeValidBaseDoc({
        title: 'Tie A',
        last_verified_at: '2026-12-01T10:00:00.000Z',
      }),
      tie_b: makeValidBaseDoc({
        title: 'Tie B',
        last_verified_at: '2026-12-01T10:00:00.000Z',
      }),
      tie_c: makeValidBaseDoc({
        title: 'Tie C',
        last_verified_at: '2026-12-01T10:00:00.000Z',
      }),
    },
  });

  const app = express();
  app.use(
    '/api/resources',
    createResourcesRouter({
      authMiddleware: passAuth,
      getDb: () => mockDb,
    })
  );

  const { baseUrl, close } = await startTestServer(app);
  try {
    // Page 1 with limit=2: both docs invalid -> items=[], yet hasMore=true & nextCursor='art_invalid_url_2'
    const p1Res = await fetch(`${baseUrl}/api/resources/awareness?limit=2`);
    assert.equal(p1Res.status, 200);
    const p1 = (await p1Res.json()) as {
      items: Array<{ id: string }>;
      excludedInvalidCount: number;
      pagination: { hasMore: boolean; nextCursor: string | null };
    };
    assert.equal(p1.items.length, 0);
    assert.equal(p1.excludedInvalidCount, 2);
    assert.equal(p1.pagination.hasMore, true);
    assert.equal(p1.pagination.nextCursor, 'art_invalid_url_2');

    // Page 2 with limit=2 & cursor from invalid-only page advances to tie_c, tie_b deterministically
    const p2Res = await fetch(
      `${baseUrl}/api/resources/awareness?limit=2&cursor=${p1.pagination.nextCursor}`
    );
    assert.equal(p2Res.status, 200);
    const p2 = (await p2Res.json()) as {
      items: Array<{ id: string }>;
      pagination: { hasMore: boolean; nextCursor: string | null };
    };
    assert.deepEqual(
      p2.items.map((i) => i.id),
      ['tie_c', 'tie_b']
    );
    assert.equal(p2.pagination.hasMore, true);
    assert.equal(p2.pagination.nextCursor, 'tie_b');

    // Page 3 reaches tie_a cleanly with zero skipped docs
    const p3Res = await fetch(
      `${baseUrl}/api/resources/awareness?limit=2&cursor=${p2.pagination.nextCursor}`
    );
    assert.equal(p3Res.status, 200);
    const p3 = (await p3Res.json()) as {
      items: Array<{ id: string }>;
      pagination: { hasMore: boolean; nextCursor: string | null };
    };
    assert.deepEqual(
      p3.items.map((i) => i.id),
      ['tie_a']
    );
    assert.equal(p3.pagination.hasMore, false);
    assert.equal(p3.pagination.nextCursor, null);

    // Bounded reads: never scanned whole collection unbounded
    assert.ok(mockDb.readCount <= 12);
  } finally {
    await close();
  }
});

test('Cursor validation rejects missing cursors, demo_awareness_001, cross-collection IDs, and out-of-filter cursors', async () => {
  const passAuth = (_req: Request, _res: Response, next: NextFunction) => next();

  const mockDb = new MockFirestoreDb({
    awareness_articles: {
      demo_awareness_001: {
        title: 'Personal Safety Awareness (Demo)',
        summary: 'Sample',
        content: 'Sample',
        category: 'personal_safety',
        source_name: 'SafeStride Demo',
        source_url: 'https://example.test',
        language: 'en',
        tags: ['safety'],
        verification_status: 'unverified',
        is_published: false,
        is_synthetic: true,
        created_at: '2026-12-03T10:00:00.000Z',
        updated_at: '2026-12-03T10:00:00.000Z',
        last_verified_at: null,
      },
      art_legal_en: makeValidBaseDoc({
        category: 'legal_rights',
        language: 'en',
      }),
      art_unverified: makeValidBaseDoc({
        verification_status: 'unverified',
      }),
    },
    pcos_resources: {
      pcos_doc_1: makeValidBaseDoc({
        category: 'overview',
        medical_disclaimer: 'Educational only.',
      }),
    },
  });

  const app = express();
  app.use(
    '/api/resources',
    createResourcesRouter({
      authMiddleware: passAuth,
      getDb: () => mockDb,
    })
  );

  const { baseUrl, close } = await startTestServer(app);
  try {
    // Missing cursor
    const missingRes = await fetch(
      `${baseUrl}/api/resources/awareness?cursor=does_not_exist`
    );
    assert.equal(missingRes.status, 400);
    assert.equal(((await missingRes.json()) as { code: string }).code, 'INVALID_CURSOR');

    // demo_awareness_001 cursor
    const demoRes = await fetch(
      `${baseUrl}/api/resources/awareness?cursor=demo_awareness_001`
    );
    assert.equal(demoRes.status, 400);
    assert.equal(((await demoRes.json()) as { code: string }).code, 'INVALID_CURSOR');

    // Cross-collection cursor (pcos_doc_1 requested against /awareness)
    const crossColRes = await fetch(
      `${baseUrl}/api/resources/awareness?cursor=pcos_doc_1`
    );
    assert.equal(crossColRes.status, 400);
    assert.equal(((await crossColRes.json()) as { code: string }).code, 'INVALID_CURSOR');

    // Unverified document cursor
    const unverifiedRes = await fetch(
      `${baseUrl}/api/resources/awareness?cursor=art_unverified`
    );
    assert.equal(unverifiedRes.status, 400);
    assert.equal(((await unverifiedRes.json()) as { code: string }).code, 'INVALID_CURSOR');

    // Out-of-filter category cursor (art_legal_en requested with category=digital_safety)
    const wrongCategoryRes = await fetch(
      `${baseUrl}/api/resources/awareness?category=digital_safety&cursor=art_legal_en`
    );
    assert.equal(wrongCategoryRes.status, 400);
    assert.equal(
      ((await wrongCategoryRes.json()) as { code: string }).code,
      'INVALID_CURSOR'
    );

    // Out-of-filter language cursor (art_legal_en requested with language=sw)
    const wrongLangRes = await fetch(
      `${baseUrl}/api/resources/awareness?language=sw&cursor=art_legal_en`
    );
    assert.equal(wrongLangRes.status, 400);
    assert.equal(((await wrongLangRes.json()) as { code: string }).code, 'INVALID_CURSOR');
  } finally {
    await close();
  }
});

test('Proposed firestore.indexes.json defines 20 valid collection-scoped composite indexes', () => {
  const indexPath = path.resolve(process.cwd(), 'firestore.indexes.json');
  const raw = fs.readFileSync(indexPath, 'utf-8');
  const parsed = JSON.parse(raw) as {
    indexes: Array<{
      collectionGroup: string;
      queryScope: string;
      fields: Array<{ fieldPath: string; order: string }>;
    }>;
    fieldOverrides: unknown[];
  };

  assert.equal(parsed.indexes.length, 20);
  assert.deepEqual(parsed.fieldOverrides, []);

  for (const idx of parsed.indexes) {
    assert.equal(idx.queryScope, 'COLLECTION');
    assert.equal(idx.fields[0].fieldPath, 'is_published');
    assert.equal(idx.fields[1].fieldPath, 'is_synthetic');
    assert.equal(idx.fields[2].fieldPath, 'verification_status');
    const lastField = idx.fields[idx.fields.length - 1];
    assert.equal(lastField.fieldPath, 'last_verified_at');
    assert.equal(lastField.order, 'DESCENDING');
    assert.equal(
      idx.fields.some((f) => f.fieldPath === '__name__'),
      false
    );
  }
});

test('Prompt 19 JSON resources remain blocked until human approval and match TS schema validation once approved', () => {
  const collections = [
    'awareness_articles',
    'self_defence_resources',
    'pcos_resources',
    'gbv_support_resources',
    'helplines',
  ] as const;

  for (const col of collections) {
    const filePath = path.resolve(process.cwd(), 'etl', 'resources', `${col}.json`);
    assert.equal(fs.existsSync(filePath), true, `Missing ${filePath}`);
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Array<Record<string, unknown>>;
    assert.equal(parsed.length, 1, `Expected 1 candidate resource in ${col}.json`);

    const candidate = parsed[0];
    assert.equal(candidate.verification_status, 'unverified');
    assert.equal(candidate.is_published, false);
    assert.equal(candidate.is_synthetic, false);
    assert.equal(candidate.human_verified, false);
    assert.equal(candidate.last_verified_at, null);

    // Must be rejected prior to human verification/publication approval
    const preApproval = validateAndNormalizeResourceDoc(col, `${col}_candidate_id`, candidate);
    assert.equal(preApproval.ok, false);

    // Simulated post-approval copy must satisfy TypeScript runtime validation completely
    const approvedCopy = {
      ...candidate,
      verification_status: 'verified',
      is_published: true,
      last_verified_at: '2026-12-07T14:35:00.000Z',
    };
    const postApproval = validateAndNormalizeResourceDoc(col, `${col}_candidate_id`, approvedCopy);
    assert.equal(postApproval.ok, true, `Failed TS validation for ${col}`);
  }
});

