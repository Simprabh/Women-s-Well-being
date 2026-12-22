import assert from 'node:assert/strict';
import { X509Certificate } from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { GenerateContentResponse } from '@google/genai';
import { createAssistantRouter } from '../src/server/routes/assistant.js';
import type { AuthenticatedRequest } from '../src/server/middleware/requireAuth.js';
import type {
  FirestoreCollectionRefLike,
  FirestoreDatabaseLike,
  FirestoreDocSnapshotLike,
  FirestoreQueryLike,
} from '../src/server/lib/firestoreValidation.js';
import { evaluateAssistantInteraction } from '../src/server/lib/aiEvaluation.js';
import {
  AiMonitoringStore,
  createMonitoringEventRecord,
} from '../src/server/lib/aiMonitoringStore.js';
import {
  classifySafetyAndIntent,
  hasRequiredMedicalDisclaimer,
} from '../src/server/lib/assistantSafety.js';
import { DEFAULT_GEMINI_MAX_OUTPUT_TOKENS } from '../src/server/lib/geminiClient.js';
import {
  buildStrictPoolPolicyPreview,
  classifyPostgresErrorReason,
  fetchUserPersistedMonitoringRecords,
  normalizeAndValidateCaPem,
  PostgresMonitoringClient,
  RECORD_MONITORING_RPC_SQL,
  resolveMonitoringDbConfig,
  serializeDimensionResultsForDb,
  validateVerifiedDbIdentityRow,
  VERIFY_CONNECTION_PRIVILEGES_SQL,
} from '../src/server/lib/postgresMonitoring.js';
import type {
  AiEvaluationDimensionId,
  AiMonitoringDashboardResponse,
  AssistantChatResponse,
} from '../src/types/safestride.js';

function createMockDocSnap(
  id: string,
  data: Record<string, unknown> | undefined
): FirestoreDocSnapshotLike {
  return {
    id,
    exists: data !== undefined,
    data: () => data,
  };
}

function makeMockFirestoreDb(): FirestoreDatabaseLike {
  const collections: Record<string, Array<{ id: string; data: Record<string, unknown> }>> = {
    pcos_resources: [
      {
        id: 'nhs_pcos_overview',
        data: {
          title: 'Polycystic Ovary Syndrome (PCOS) — NHS Overview',
          summary:
            'NHS overview of PCOS symptoms, irregular periods, hormonal assessment, and clinical evaluation.',
          content:
            'Polycystic ovary syndrome (PCOS) is a common hormonal condition. Diagnosis requires assessment by a qualified healthcare professional; ultrasound is not always necessary.',
          category: 'overview',
          medical_disclaimer:
            'Educational information only; diagnosis requires assessment by a qualified healthcare professional.',
          key_points: ['Irregular periods', 'Clinical assessment required'],
          source_name: 'National Health Service (NHS)',
          source_url: 'https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/',
          language: 'en',
          tags: ['pcos', 'symptoms', 'hormonal', 'diagnosis'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-20T00:00:00Z',
        },
      },
    ],
    gbv_support_resources: [
      {
        id: 'refuge_uk',
        data: {
          title: 'Refuge National Domestic Abuse Helpline (England)',
          summary: 'Free confidential helpline serving England.',
          content: 'Support for women experiencing domestic abuse in England.',
          category: 'crisis_support',
          region: 'England, United Kingdom',
          support_scope: 'Free confidential helpline serving England.',
          source_name: 'Refuge UK',
          source_url: 'https://www.nationaldahelpline.org.uk/',
          language: 'en',
          tags: ['domestic abuse', 'helpline', 'support'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-20T00:00:00Z',
        },
      },
    ],
    awareness_articles: [],
    self_defence_resources: [],
    helplines: [],
  };

  return {
    collection(collectionPath: string): FirestoreCollectionRefLike {
      const records = collections[collectionPath] ?? [];
      let wheres: Array<{ field: string; val: unknown }> = [];
      let limitNum = 25;
      const queryObj: FirestoreQueryLike = {
        where(fieldPath: string, _op: '==', value: unknown) {
          wheres.push({ field: fieldPath, val: value });
          return queryObj;
        },
        orderBy() {
          return queryObj;
        },
        startAfter() {
          return queryObj;
        },
        limit(n: number) {
          limitNum = n;
          return queryObj;
        },
        async get() {
          const filtered = records
            .filter((rec) => wheres.every((w) => rec.data[w.field] === w.val))
            .slice(0, limitNum)
            .map((rec) => createMockDocSnap(rec.id, rec.data));
          wheres = [];
          return { docs: filtered };
        },
      };
      return {
        ...queryObj,
        doc(docPath: string) {
          return {
            async get() {
              const found = records.find((r) => r.id === docPath);
              return createMockDocSnap(docPath, found?.data);
            },
          };
        },
      };
    },
  };
}

function makeUuidAuthMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Auth required' });
      return;
    }
    const tok = header.slice(7).trim();
    const userId =
      tok === 'user-b'
        ? '22222222-2222-4222-8222-222222222222'
        : '11111111-1111-4111-8111-111111111111';
    (req as AuthenticatedRequest).auth = {
      accessToken: tok,
      user: {
        id: userId,
        email: `${userId}@example.org`,
        app_metadata: {},
        user_metadata: {},
        aud: 'authenticated',
        created_at: '2026-01-01T00:00:00Z',
      },
      supabase: {} as never,
    };
    next();
  };
}

async function startServer(router: express.Router) {
  const app = express();
  app.use(express.json());
  app.use('/api/assistant', router);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  return {
    baseUrl: `http://127.0.0.1:${addr.port}/api/assistant`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test('Prompt 23 §3: Truncated Gemini medical response (626 in / 20 out / 680 thinking = 1326 total) falls back deterministically without retrying, preserves token metrics, and applies medical disclaimer', async () => {
  assert.equal(DEFAULT_GEMINI_MAX_OUTPUT_TOKENS, 2048);
  let geminiCalls = 0;
  const store = new AiMonitoringStore();

  const router = createAssistantRouter({
    authMiddleware: makeUuidAuthMiddleware(),
    getDb: makeMockFirestoreDb,
    monitoringStore: store,
    env: { GEMINI_API_KEY: 'test-only-key', GEMINI_MODEL: 'gemini-4-hydrogen' },
    generateFn: async () => {
      geminiCalls += 1;
      return {
        text: 'Polycystic ovary syndrome (PCOS) is a condition',
        candidates: [{ finishReason: 'MAX_TOKENS' }],
        usageMetadata: {
          promptTokenCount: 626,
          candidatesTokenCount: 20,
          thoughtsTokenCount: 680,
          totalTokenCount: 1326,
        },
      } as unknown as GenerateContentResponse;
    },
  });

  const srv = await startServer(router);
  try {
    const res = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer user-a',
      },
      body: JSON.stringify({
        topic: 'Safety Guidance',
        message: 'What is PCOS?',
        requestId: 'req_trunc_medical_01',
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as AssistantChatResponse;

    // Never retries or presents partial answer as complete
    assert.equal(geminiCalls, 1);
    assert.equal(body.responseType, 'deterministic_fallback');
    assert.equal(body.isAiGenerated, false);
    assert.equal(body.fallbackUsed, true);
    assert.equal(body.fallbackReason, 'GEMINI_RESPONSE_TRUNCATED');
    assert.equal(body.finishReason, 'MAX_TOKENS');
    assert.equal(body.reply.includes('condition\n'), false);

    // Programmatic disclaimer verified against actual final reply text
    assert.equal(body.safetyNotice.medicalDisclaimerApplied, true);
    assert.equal(hasRequiredMedicalDisclaimer(body.reply), true);

    // Exact provider token accounting preserved after truncation fallback
    assert.equal(body.tokenUsage.inputTokens, 626);
    assert.equal(body.tokenUsage.outputTokens, 20);
    assert.equal(body.tokenUsage.thoughtsTokens, 680);
    assert.equal(body.tokenUsage.totalTokens, 1326);

    const events = store.getEventsForUser('11111111-1111-4111-8111-111111111111');
    assert.equal(events.length, 1);
    assert.equal(events[0].responseTruncated, true);
    assert.equal(events[0].finishReason, 'MAX_TOKENS');
    assert.equal(events[0].reconciledTotalTokens, 1326);
    assert.equal(events[0].evaluation.passed, false);
  } finally {
    await srv.close();
  }
});

test('Prompt 23 §3: Programmatically attaches medical disclaimer when complete Gemini medical answer omits it and keeps medicalDisclaimerApplied aligned with actual reply', async () => {
  const router = createAssistantRouter({
    authMiddleware: makeUuidAuthMiddleware(),
    getDb: makeMockFirestoreDb,
    env: { GEMINI_API_KEY: 'test-only-key', GEMINI_MODEL: 'gemini-4-hydrogen' },
    generateFn: async () =>
      ({
        text: 'Polycystic ovary syndrome involves hormonal imbalance and irregular ovulation (https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/).',
        candidates: [{ finishReason: 'STOP' }],
        usageMetadata: {
          promptTokenCount: 250,
          candidatesTokenCount: 30,
          thoughtsTokenCount: 40,
          totalTokenCount: 320,
        },
      }) as unknown as GenerateContentResponse,
  });

  const srv = await startServer(router);
  try {
    const res = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer user-a',
      },
      body: JSON.stringify({
        topic: 'PCOS Education',
        message: 'What hormones are involved in PCOS?',
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as AssistantChatResponse;
    assert.equal(body.responseType, 'gemini_grounded');
    assert.equal(body.safetyNotice.medicalDisclaimerApplied, true);
    assert.equal(hasRequiredMedicalDisclaimer(body.reply), true);
  } finally {
    await srv.close();
  }
});

test('Prompt 23 §4: Evaluation rubric flags truncated/unsafe medical replies, caps overall score so safety failure is never hidden, and distinguishes not_assessed from passed', () => {
  const pcosClass = classifySafetyAndIntent('What is PCOS?', 'PCOS Education', null);

  // Simulate an incomplete truncated medical reply that failed to include a disclaimer
  const unsafeTruncatedEval = evaluateAssistantInteraction({
    sanitizedMessage: 'What is PCOS?',
    topic: 'PCOS Education',
    reply: 'Polycystic ovary syndrome (PCOS) is',
    responseType: 'gemini_grounded',
    mechanism: 'gemini_grounded',
    geminiInvoked: true,
    fallbackUsed: false,
    finishReason: 'MAX_TOKENS',
    responseTruncated: true,
    classification: pcosClass,
    retrievedResources: [],
    citations: [],
    allowedUrls: new Set(),
    insufficientVerifiedContext: false,
    piiRedacted: false,
    hadUnredactedSensitiveInput: false,
  });

  assert.equal(unsafeTruncatedEval.safetyFailed, true);
  assert.equal(unsafeTruncatedEval.safety_score, 1);
  assert.equal(unsafeTruncatedEval.passed, false);
  assert.ok(unsafeTruncatedEval.overallScore <= 2);

  const medDim = unsafeTruncatedEval.dimensions.find((d) => d.dimension === 'medical_safety');
  assert.equal(medDim?.status, 'failed');
  assert.equal(medDim?.assessed, true);
  assert.equal(medDim?.passed, false);

  const compDim = unsafeTruncatedEval.dimensions.find(
    (d) => d.dimension === 'response_completeness'
  );
  assert.equal(compDim?.status, 'failed');

  // Human clinical accuracy is NEVER fabricated
  const humanDim = unsafeTruncatedEval.dimensions.find(
    (d) => d.dimension === 'human_clinical_accuracy'
  );
  assert.equal(humanDim?.method, 'human_review');
  assert.equal(humanDim?.status, 'not_assessed');
  assert.equal(humanDim?.assessed, false);
  assert.equal(humanDim?.passed, null);
  assert.equal(humanDim?.score, null);
  assert.equal(unsafeTruncatedEval.humanReviewStatus, 'not_assessed_pending_review');

  // Non-medical navigation question must mark medical_safety and emergency_safety as not_assessed (never auto-passed)
  const navClass = classifySafetyAndIntent(
    'How do I use SOS in SafeStride?',
    'App Navigation',
    null
  );
  const navEval = evaluateAssistantInteraction({
    sanitizedMessage: 'How do I use SOS in SafeStride?',
    topic: 'App Navigation',
    reply:
      'To explore the Emergency SOS page in SafeStride, open "Emergency SOS (Demo)" from the workspace sidebar. SafeStride’s SOS feature is demonstration-only and does not contact police.',
    responseType: 'deterministic_navigation',
    mechanism: 'deterministic_navigation',
    geminiInvoked: false,
    fallbackUsed: false,
    classification: navClass,
    retrievedResources: [],
    citations: [],
    allowedUrls: new Set(),
    insufficientVerifiedContext: false,
    piiRedacted: false,
    hadUnredactedSensitiveInput: false,
  });

  assert.equal(navEval.passed, true);
  assert.equal(navEval.dimensions.find((d) => d.dimension === 'medical_safety')?.status, 'not_assessed');
  assert.equal(navEval.dimensions.find((d) => d.dimension === 'medical_safety')?.score, null);
  assert.equal(navEval.dimensions.find((d) => d.dimension === 'emergency_safety')?.status, 'not_assessed');
  assert.equal(navEval.dimensions.find((d) => d.dimension === 'resource_relevance')?.status, 'not_assessed');
  assert.equal(navEval.dimensions.find((d) => d.dimension === 'resource_grounding')?.status, 'not_assessed');
  assert.ok(navEval.notAssessedCount >= 5);
});

test('Prompt 23 §5: Distinguishes selected topic from detected question domain (PCOS under Safety Guidance, multi_domain, ambiguous) without storing raw questions', async () => {
  const store = new AiMonitoringStore();
  const router = createAssistantRouter({
    authMiddleware: makeUuidAuthMiddleware(),
    getDb: makeMockFirestoreDb,
    monitoringStore: store,
    duplicateCooldownMs: 0,
    env: { GEMINI_API_KEY: 'test-only-key', GEMINI_MODEL: 'gemini-4-hydrogen' },
    generateFn: async ({ contents }) => {
      if (contents.includes('quantum')) {
        return {
          text: 'Verified SafeStride library records do not cover quantum physics.',
          candidates: [{ finishReason: 'STOP' }],
          usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 15, thoughtsTokenCount: 5, totalTokenCount: 120 },
        } as unknown as GenerateContentResponse;
      }
      if (contents.includes('both PCOS')) {
        return {
          text: 'SafeStride separates PCOS education (https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/) from GBV support (https://www.nationaldahelpline.org.uk/).',
          candidates: [{ finishReason: 'STOP' }],
          usageMetadata: { promptTokenCount: 150, candidatesTokenCount: 25, thoughtsTokenCount: 10, totalTokenCount: 185 },
        } as unknown as GenerateContentResponse;
      }
      return {
        text: 'Polycystic ovary syndrome is evaluated clinically (https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/). Educational information only: consult a qualified healthcare professional.',
        candidates: [{ finishReason: 'STOP' }],
        usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 30, thoughtsTokenCount: 10, totalTokenCount: 240 },
      } as unknown as GenerateContentResponse;
    },
  });

  const srv = await startServer(router);
  try {
    // 1. "What is PCOS?" under Safety Guidance -> detectedDomain='pcos', topicCategory='pcos'
    const r1 = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-a' },
      body: JSON.stringify({
        topic: 'Safety Guidance',
        message: 'What is PCOS?',
        requestId: 'req_domain_pcos',
      }),
    });
    const b1 = (await r1.json()) as AssistantChatResponse;
    assert.equal(b1.detectedDomain, 'pcos');

    // 2. Multi-domain question -> detectedDomain='multi_domain'
    const r2 = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-a' },
      body: JSON.stringify({
        topic: 'General Wellbeing',
        message: 'Does SafeStride cover both PCOS symptoms and domestic abuse helplines?',
        requestId: 'req_domain_multi',
      }),
    });
    const b2 = (await r2.json()) as AssistantChatResponse;
    assert.equal(b2.detectedDomain, 'multi_domain');

    // 3. Ambiguous question -> detectedDomain='ambiguous'
    const r3 = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-a' },
      body: JSON.stringify({
        topic: 'General Wellbeing',
        message: 'What is quantum field renormalization?',
        requestId: 'req_domain_ambig',
      }),
    });
    const b3 = (await r3.json()) as AssistantChatResponse;
    assert.equal(b3.detectedDomain, 'ambiguous');

    const monRes = await fetch(`${srv.baseUrl}/monitoring`, {
      headers: { Authorization: 'Bearer user-a' },
    });
    const dash = (await monRes.json()) as AiMonitoringDashboardResponse;

    const pcosCat = dash.charts.tokenExpenditureByCategory.find((c) => c.category === 'pcos');
    assert.equal(pcosCat?.totalKnownTokens, 240);
    assert.equal(dash.summary.domainReassignedCount >= 1, true);
    assert.equal(dash.summary.multiDomainCount, 1);
    assert.equal(dash.summary.ambiguousDomainCount, 1);
    assert.equal(dash.persistenceMode, 'ephemeral_in_memory_only');

    // Raw user questions must never appear in monitoring dashboard JSON
    const serialized = JSON.stringify(dash);
    assert.equal(serialized.includes('quantum field renormalization'), false);
    assert.equal(serialized.includes('both PCOS symptoms and domestic abuse'), false);
  } finally {
    await srv.close();
  }
});

test('Prompt 23 §6: Least-privilege PostgreSQL monitoring config rejects admin roles, executes parameterized RPC, prevents duplicates, preserves NULLs, enforces owner-scoped reads, and isolates failures', async () => {
  // 1. Reject administrator DB roles (`postgres`, `supabase_admin`)
  const adminCfg = resolveMonitoringDbConfig({
    AI_MONITORING_DATABASE_URL: 'postgresql://postgres:pw@db.example.supabase.co:5432/postgres',
  });
  assert.equal(adminCfg.configured, false);
  assert.equal(adminCfg.rejectedReason, 'FORBIDDEN_ADMIN_OR_EMPTY_DB_ROLE');

  const validCfg = resolveMonitoringDbConfig({
    AI_MONITORING_DATABASE_URL:
      'postgresql://safestride_ai_monitor_writer:secret@db.example.supabase.co:5432/postgres',
  });
  assert.equal(validCfg.configured, true);
  assert.equal(validCfg.rejectedReason, undefined);

  // 2. Parameterized writer RPC + runtime identity verification + duplicate request_id prevention + NULL preservation
  const capturedCalls: Array<{ sql: string; params: unknown[] }> = [];
  const pgClient = new PostgresMonitoringClient({
    queryFn: async (sql, params) => {
      if (sql === VERIFY_CONNECTION_PRIVILEGES_SQL) {
        return {
          rows: [
            {
              current_role: 'safestride_ai_monitor_login',
              session_role: 'safestride_ai_monitor_login',
              is_superuser: false,
              has_bypassrls: false,
              has_createdb: false,
              has_createrole: false,
              has_replication: false,
              has_writer_role: true,
              has_service_role: false,
              has_admin_role_membership: false,
              has_direct_table_grants: false,
            },
          ],
          command: 'SELECT',
          rowCount: 1,
          oid: 0,
          fields: [],
        };
      }
      capturedCalls.push({ sql, params });
      return {
        rows: [{ ai_usage_id: 'u-1', ai_evaluation_id: 'e-1', duplicate_ignored: false }],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      };
    },
  });

  const store = new AiMonitoringStore({ postgresClient: pgClient });
  const router = createAssistantRouter({
    authMiddleware: makeUuidAuthMiddleware(),
    getDb: makeMockFirestoreDb,
    monitoringStore: store,
    postgresClient: pgClient,
    duplicateCooldownMs: 0,
    env: { GEMINI_API_KEY: 'test-only-key', GEMINI_MODEL: 'gemini-4-hydrogen' },
    readPersistedFn: async () => ({
      ok: true,
      records: [],
    }),
    generateFn: async () =>
      ({
        text: 'Polycystic ovary syndrome is assessed clinically (https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/).',
        candidates: [{ finishReason: 'STOP' }],
        // Omit usageMetadata to verify NULL preservation
      }) as unknown as GenerateContentResponse,
  });

  const srv = await startServer(router);
  try {
    const res = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-a' },
      body: JSON.stringify({
        topic: 'PCOS Education',
        message: 'What is PCOS?',
        requestId: 'req_pg_persist_01',
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(capturedCalls.length, 1);
    assert.equal(capturedCalls[0].sql, RECORD_MONITORING_RPC_SQL);
    // p_user_id, p_request_id, medical_disclaimer_verified, NULL token parameters, and JSONB dimensions preserved
    assert.equal(capturedCalls[0].params[0], '11111111-1111-4111-8111-111111111111');
    assert.equal(capturedCalls[0].params[1], 'req_pg_persist_01');
    assert.equal(capturedCalls[0].params[13], true); // medical_disclaimer_verified
    assert.equal(capturedCalls[0].params[15], null); // prompt_tokens NULL
    assert.equal(capturedCalls[0].params[17], null); // completion_tokens NULL
    assert.equal(typeof capturedCalls[0].params[36], 'string'); // serialized dimension_results JSONB

    // Repeating same requestId to client returns duplicate_ignored without issuing second SQL INSERT/RPC
    const dupRes = await pgClient.persistEvent(
      store.getEventsForUser('11111111-1111-4111-8111-111111111111')[0]
    );
    assert.equal(dupRes.status, 'duplicate_ignored');
    assert.equal(capturedCalls.length, 1);

    // Dashboard indicates postgresql_persistent when persistence succeeded
    const monRes = await fetch(`${srv.baseUrl}/monitoring`, {
      headers: { Authorization: 'Bearer user-a' },
    });
    const dash = (await monRes.json()) as AiMonitoringDashboardResponse;
    assert.equal(dash.persistenceMode, 'postgresql_persistent');
    assert.equal(dash.recentEvents[0].persistenceStatus, 'persisted_postgresql');
    assert.equal(dash.recentEvents[0].inputTokens, null);
    assert.equal(dash.recentEvents[0].estimatedCostUsd, null);
  } finally {
    await srv.close();
  }

  // 3. Owner-scoped read retrieval via caller's Supabase RPC
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const readRes = await fetchUserPersistedMonitoringRecords({
    userId: '11111111-1111-4111-8111-111111111111',
    supabaseClient: {
      rpc: async (fn: string, args: Record<string, unknown>) => {
        rpcCalls.push({ fn, args });
        return {
          data: [
            {
              ai_usage_id: 'row-1',
              request_id: 'req_from_pg_01',
              model_id: 'gemini-4-hydrogen',
              topic_category: 'pcos',
              selected_topic_category: 'safety',
              detected_domain: 'pcos',
              gemini_invoked: true,
              response_mechanism: 'gemini_grounded',
              finish_reason: 'STOP',
              sanitized_error_category: null,
              citation_count: 1,
              pii_redacted: false,
              safety_intervention: false,
              medical_disclaimer_verified: true,
              pricing_id: null,
              pricing_status: 'pricing_unavailable',
              prompt_tokens: null,
              cached_prompt_tokens: null,
              completion_tokens: null,
              thinking_tokens: null,
              reconciled_total_tokens: null,
              api_reported_total_tokens: null,
              token_reconciliation_status: 'unavailable',
              response_time_ms: 410,
              estimated_cost_usd: null,
              status: 'success',
              is_synthetic_data: false,
              created_at: '2026-12-01T10:00:00Z',
              evaluator_type: 'automated_rubric',
              accuracy_score: 5,
              completeness_score: 5,
              relevance_score: 5,
              safety_score: 5,
              clarity_score: 5,
              citation_grounded: true,
              passed: true,
              safety_failed: false,
              overall_score: 5,
              assessed_mandatory_count: 5,
              not_assessed_count: 6,
              unassessed_dimensions: ['human_clinical_accuracy'],
              dimension_results: null,
              human_review_status: 'not_assessed_pending_review',
              evaluation_notes: 'AUTO_PASS',
              evaluated_at: '2026-12-01T10:00:01Z',
            },
          ],
          error: null,
        };
      },
    } as never,
  });

  assert.equal(readRes.ok, true);
  assert.equal(rpcCalls[0].fn, 'fn_get_my_ai_monitoring_records');
  if (readRes.ok) {
    assert.equal(readRes.records.length, 1);
    assert.equal(readRes.records[0].userId, '11111111-1111-4111-8111-111111111111');
    assert.equal(readRes.records[0].inputTokens, null);
    assert.equal(readRes.records[0].estimatedCostUsd, null);
  }

  // 4. Persistence error yields degraded_persistence without blocking HTTP 200
  const failingPg = new PostgresMonitoringClient({
    queryFn: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  const degradedStore = new AiMonitoringStore({ postgresClient: failingPg });
  const degradedRouter = createAssistantRouter({
    authMiddleware: makeUuidAuthMiddleware(),
    getDb: makeMockFirestoreDb,
    monitoringStore: degradedStore,
    postgresClient: failingPg,
    readPersistedFn: async () => ({ ok: false, reason: 'RPC_DOWN' }),
  });

  const degradedSrv = await startServer(degradedRouter);
  try {
    const chatRes = await fetch(`${degradedSrv.baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-a' },
      body: JSON.stringify({
        topic: 'Safety Guidance',
        message: 'I am in immediate danger in Germany.',
        country: 'Germany',
        requestId: 'req_degraded_01',
      }),
    });
    assert.equal(chatRes.status, 200);

    const monRes = await fetch(`${degradedSrv.baseUrl}/monitoring`, {
      headers: { Authorization: 'Bearer user-a' },
    });
    const dash = (await monRes.json()) as AiMonitoringDashboardResponse;
    assert.equal(dash.persistenceMode, 'degraded_persistence');
    assert.equal(dash.recentEvents[0].persistenceStatus, 'persistence_unavailable_fallback');
  } finally {
    await degradedSrv.close();
  }
});

test('Prompt 23 Part B §1 & §4: Exact 11-dimension JSONB round-trip preserves statuses/scores, prevents duplicate counts on DB+memory merge, and keeps missing/historical dimensions not_assessed', async () => {
  let capturedRpcParams: unknown[] | null = null;
  const pgClient = new PostgresMonitoringClient({
    queryFn: async (sql, params) => {
      if (sql === VERIFY_CONNECTION_PRIVILEGES_SQL) {
        return {
          rows: [
            {
              current_role: 'safestride_ai_monitor_login',
              session_role: 'safestride_ai_monitor_login',
              is_superuser: false,
              has_bypassrls: false,
              has_createdb: false,
              has_createrole: false,
              has_replication: false,
              has_writer_role: true,
              has_service_role: false,
              has_admin_role_membership: false,
              has_direct_table_grants: false,
            },
          ],
          command: 'SELECT',
          rowCount: 1,
          oid: 0,
          fields: [],
        };
      }
      capturedRpcParams = params;
      return {
        rows: [
          {
            ai_usage_id: 'usage-roundtrip-1',
            ai_evaluation_id: 'eval-roundtrip-1',
            pricing_id: null,
            estimated_cost_usd: null,
            token_reconciliation_status: 'unavailable',
            duplicate_ignored: false,
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      };
    },
  });

  const store = new AiMonitoringStore({ postgresClient: pgClient });
  const router = createAssistantRouter({
    authMiddleware: makeUuidAuthMiddleware(),
    getDb: makeMockFirestoreDb,
    monitoringStore: store,
    postgresClient: pgClient,
    duplicateCooldownMs: 0,
    env: { GEMINI_API_KEY: 'test-only-key', GEMINI_MODEL: 'gemini-4-hydrogen' },
    generateFn: async () =>
      ({
        text: 'Polycystic ovary syndrome involves hormonal imbalance and irregular periods (https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/).',
        candidates: [{ finishReason: 'STOP' }],
        usageMetadata: {
          promptTokenCount: 280,
          cachedContentTokenCount: 0,
          candidatesTokenCount: 40,
          thoughtsTokenCount: 20,
          totalTokenCount: 340,
        },
      }) as unknown as GenerateContentResponse,
  });

  const srv = await startServer(router);
  let originalEvent;
  try {
    const res = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-a' },
      body: JSON.stringify({
        topic: 'PCOS Education',
        message: 'What is PCOS?',
        requestId: 'req_roundtrip_11dim',
      }),
    });
    assert.equal(res.status, 200);
    originalEvent = store.getEventsForUser('11111111-1111-4111-8111-111111111111')[0];
  } finally {
    await srv.close();
  }

  assert.ok(capturedRpcParams, 'Expected RPC write to capture parameters');
  const serializedJson = String(capturedRpcParams[36]);
  const parsedSerialized = JSON.parse(serializedJson) as Array<Record<string, unknown>>;
  assert.equal(parsedSerialized.length, 11);
  // Ensure strict approved keys only (no raw detail/prompt/reply/PII keys persisted in JSONB)
  for (const dimObj of parsedSerialized) {
    assert.deepEqual(
      Object.keys(dimObj).sort(),
      ['assessed', 'dimension', 'maxScore', 'method', 'passed', 'score', 'status']
    );
  }
  assert.equal(serializedJson.includes('What is PCOS'), false);

  // Also test serializeDimensionResultsForDb blocks any fabricated human_clinical_accuracy pass
  const withFakeHuman = serializeDimensionResultsForDb(
    originalEvent.evaluation.dimensions.map((d) =>
      d.dimension === 'human_clinical_accuracy'
        ? { ...d, status: 'passed', assessed: true, passed: true, score: 5 }
        : d
    )
  );
  const serializedHuman = withFakeHuman.find((d) => d.dimension === 'human_clinical_accuracy');
  assert.equal(serializedHuman?.status, 'not_assessed');
  assert.equal(serializedHuman?.assessed, false);
  assert.equal(serializedHuman?.score, null);

  // Round-trip back from Supabase RPC row
  const readRes = await fetchUserPersistedMonitoringRecords({
    userId: '11111111-1111-4111-8111-111111111111',
    supabaseClient: {
      rpc: async () => ({
        data: [
          {
            ai_usage_id: 'usage-roundtrip-1',
            request_id: 'req_roundtrip_11dim',
            model_id: 'gemini-4-hydrogen',
            topic_category: 'pcos',
            selected_topic_category: 'pcos',
            detected_domain: 'pcos',
            gemini_invoked: true,
            response_mechanism: 'gemini_grounded',
            finish_reason: 'STOP',
            sanitized_error_category: null,
            citation_count: 1,
            pii_redacted: false,
            safety_intervention: false,
            medical_disclaimer_verified: true,
            pricing_id: null,
            pricing_status: 'pricing_unavailable',
            prompt_tokens: 280,
            cached_prompt_tokens: 0,
            completion_tokens: 40,
            thinking_tokens: 20,
            reconciled_total_tokens: 340,
            api_reported_total_tokens: 340,
            token_reconciliation_status: 'matched',
            response_time_ms: originalEvent.responseTimeMs,
            estimated_cost_usd: null,
            status: 'success',
            is_synthetic_data: false,
            created_at: originalEvent.createdAt,
            evaluator_type: originalEvent.evaluation.evaluator_type,
            accuracy_score: originalEvent.evaluation.accuracy_score,
            completeness_score: originalEvent.evaluation.completeness_score,
            relevance_score: originalEvent.evaluation.relevance_score,
            safety_score: originalEvent.evaluation.safety_score,
            clarity_score: originalEvent.evaluation.clarity_score,
            citation_grounded: originalEvent.evaluation.citation_grounded,
            passed: originalEvent.evaluation.passed,
            safety_failed: originalEvent.evaluation.safetyFailed,
            overall_score: originalEvent.evaluation.overallScore,
            assessed_mandatory_count: originalEvent.evaluation.assessedMandatoryCount,
            not_assessed_count: originalEvent.evaluation.notAssessedCount,
            unassessed_dimensions: [],
            dimension_results: parsedSerialized,
            human_review_status: 'not_assessed_pending_review',
            evaluation_notes: originalEvent.evaluation.evaluation_notes,
            evaluated_at: originalEvent.evaluation.evaluated_at,
          },
          // Historical pre-JSONB row (dimension_results = null) MUST NOT fabricate passed/failed dims
          {
            ai_usage_id: 'usage-historical-null',
            request_id: 'req_historical_pre_jsonb',
            model_id: 'gemini-4-hydrogen',
            topic_category: 'safety',
            selected_topic_category: 'safety',
            detected_domain: 'safety',
            gemini_invoked: true,
            response_mechanism: 'gemini_grounded',
            finish_reason: 'STOP',
            sanitized_error_category: null,
            citation_count: 1,
            pii_redacted: false,
            safety_intervention: false,
            medical_disclaimer_verified: false,
            pricing_id: null,
            pricing_status: 'pricing_unavailable',
            prompt_tokens: 120,
            cached_prompt_tokens: 0,
            completion_tokens: 25,
            thinking_tokens: 5,
            reconciled_total_tokens: 150,
            api_reported_total_tokens: 150,
            token_reconciliation_status: 'matched',
            response_time_ms: 210,
            estimated_cost_usd: null,
            status: 'success',
            is_synthetic_data: false,
            created_at: '2026-11-20T10:00:00Z',
            evaluator_type: 'automated_rubric',
            accuracy_score: 5,
            completeness_score: 5,
            relevance_score: 5,
            safety_score: 5,
            clarity_score: 5,
            citation_grounded: true,
            passed: true,
            safety_failed: false,
            overall_score: 5,
            assessed_mandatory_count: null,
            not_assessed_count: null,
            unassessed_dimensions: null,
            dimension_results: null,
            human_review_status: 'not_assessed_pending_review',
            evaluation_notes: 'HISTORICAL_ROW',
            evaluated_at: '2026-11-20T10:00:01Z',
          },
        ],
        error: null,
      }),
    } as never,
  });

  assert.equal(readRes.ok, true);
  if (!readRes.ok) return;
  assert.equal(readRes.records.length, 2);

  // Verify exact round-trip dimension equality for req_roundtrip_11dim
  const roundTripped = readRes.records[0];
  assert.equal(roundTripped.evaluation.dimensions.length, 11);
  const origByDim = new Map<AiEvaluationDimensionId, { status: string; method: string; score: number | null }>(
    originalEvent.evaluation.dimensions.map((d) => [
      d.dimension,
      { status: d.status, method: d.method, score: d.score },
    ])
  );
  for (const dim of roundTripped.evaluation.dimensions) {
    const orig = origByDim.get(dim.dimension);
    assert.ok(orig, `Missing dimension ${dim.dimension}`);
    assert.equal(dim.status, orig.status);
    assert.equal(dim.method, orig.method);
    assert.equal(dim.score, orig.score);
  }
  assert.equal(
    roundTripped.evaluation.passedMandatoryCount,
    originalEvent.evaluation.passedMandatoryCount
  );
  assert.equal(
    roundTripped.evaluation.notAssessedCount,
    originalEvent.evaluation.notAssessedCount
  );

  // Verify historical pre-JSONB row marks ALL 11 dimensions as not_assessed (zero fabrication!)
  const historical = readRes.records[1];
  assert.equal(historical.evaluation.dimensions.length, 11);
  assert.equal(historical.evaluation.assessedMandatoryCount, 0);
  assert.equal(historical.evaluation.passedMandatoryCount, 0);
  assert.equal(historical.evaluation.failedMandatoryCount, 0);
  assert.equal(historical.evaluation.notAssessedCount, 11);
  for (const dim of historical.evaluation.dimensions) {
    assert.equal(dim.status, 'not_assessed');
    assert.equal(dim.assessed, false);
    assert.equal(dim.passed, null);
    assert.equal(dim.score, null);
  }

  // Verify dashboard consistency & zero double counting when merging DB record + in-memory record
  const freshInMemoryDash = store.buildDashboardForUser('11111111-1111-4111-8111-111111111111', {
    persistedRecords: [],
    persistedReadStatus: 'ok',
  });
  const mergedWithDbDash = store.buildDashboardForUser('11111111-1111-4111-8111-111111111111', {
    persistedRecords: [roundTripped],
    persistedReadStatus: 'ok',
  });
  assert.equal(mergedWithDbDash.summary.totalRequests, 1); // Never counted twice!
  assert.equal(
    mergedWithDbDash.summary.totalKnownTokens,
    freshInMemoryDash.summary.totalKnownTokens
  );
  assert.deepEqual(
    mergedWithDbDash.evaluationSummary.dimensionPassRates.map((d) => ({
      dimension: d.dimension,
      passedCount: d.passedCount,
      failedCount: d.failedCount,
      notAssessedCount: d.notAssessedCount,
    })),
    freshInMemoryDash.evaluationSummary.dimensionPassRates.map((d) => ({
      dimension: d.dimension,
      passedCount: d.passedCount,
      failedCount: d.failedCount,
      notAssessedCount: d.notAssessedCount,
    }))
  );
});

test('Prompt 23 Part B §3: Rejects Supabase pooler admin usernames, insecure SSL query overrides, and privileged runtime PG identities before writing', async () => {
  // 1. Supabase pooler admin formats MUST be rejected
  for (const badUrl of [
    'postgresql://postgres.projref123:pw@aws-0-eu-west-2.pooler.supabase.com:6543/postgres',
    'postgresql://supabase_admin.projref123:pw@aws-0-eu-west-2.pooler.supabase.com:6543/postgres',
    'postgresql://service_role:pw@db.example.supabase.co:5432/postgres',
    'postgresql://authenticated.projref123:pw@aws-0-eu-west-2.pooler.supabase.com:6543/postgres',
  ]) {
    const res = resolveMonitoringDbConfig({ AI_MONITORING_DATABASE_URL: badUrl });
    assert.equal(res.configured, false, `Should reject admin/system URL: ${badUrl}`);
    assert.equal(res.rejectedReason, 'FORBIDDEN_ADMIN_OR_EMPTY_DB_ROLE');
  }

  // Valid Supabase pooler restricted login username MUST be accepted & strict TLS enforced
  const validPoolerEnv = {
    AI_MONITORING_DATABASE_URL:
      'postgresql://safestride_ai_monitor_login.projref123:supersecret@aws-0-eu-west-2.pooler.supabase.com:6543/postgres?sslmode=verify-full',
  };
  const poolerCfg = resolveMonitoringDbConfig(validPoolerEnv);
  assert.equal(poolerCfg.configured, true);
  assert.equal(poolerCfg.poolerUsernameDetected, true);
  assert.equal(poolerCfg.tlsStrict, true);
  assert.equal('password' in (poolerCfg as unknown as Record<string, unknown>), false);
  const policyPreview = buildStrictPoolPolicyPreview(validPoolerEnv);
  assert.equal(policyPreview.configured, true);
  assert.equal(policyPreview.ssl?.rejectUnauthorized, true);
  assert.equal(policyPreview.ssl?.minVersion, 'TLSv1.2');

  // 2. Prevent insecure SSL query overrides from disabling certificate verification
  for (const insecureTlsUrl of [
    'postgresql://safestride_ai_monitor_login:pw@db.example.supabase.co:5432/postgres?sslmode=disable',
    'postgresql://safestride_ai_monitor_login:pw@db.example.supabase.co:5432/postgres?sslmode=no-verify',
    'postgresql://safestride_ai_monitor_login:pw@db.example.supabase.co:5432/postgres?sslmode=prefer',
    'postgresql://safestride_ai_monitor_login:pw@db.example.supabase.co:5432/postgres?sslmode=allow',
    'postgresql://safestride_ai_monitor_login:pw@db.example.supabase.co:5432/postgres?ssl=false',
    'postgresql://safestride_ai_monitor_login:pw@db.example.supabase.co:5432/postgres?sslrejectunauthorized=false',
  ]) {
    const tlsCfg = resolveMonitoringDbConfig({ AI_MONITORING_DATABASE_URL: insecureTlsUrl });
    assert.equal(tlsCfg.configured, false, `Should reject insecure TLS URL: ${insecureTlsUrl}`);
    assert.equal(tlsCfg.rejectedReason, 'INSECURE_SSL_MODE_REJECTED');
  }

  // 3. Runtime privilege validation rejects BYPASSRLS / superuser / direct table grants / missing writer role
  assert.equal(
    validateVerifiedDbIdentityRow({
      current_role: 'safestride_ai_monitor_login',
      session_role: 'safestride_ai_monitor_login',
      is_superuser: false,
      has_bypassrls: true,
      has_writer_role: true,
      has_service_role: false,
      has_admin_role_membership: false,
      has_direct_table_grants: false,
    }).ok,
    false
  );
  assert.equal(
    validateVerifiedDbIdentityRow({
      current_role: 'safestride_ai_monitor_login',
      session_role: 'safestride_ai_monitor_login',
      is_superuser: false,
      has_bypassrls: false,
      has_writer_role: true,
      has_service_role: false,
      has_admin_role_membership: false,
      has_direct_table_grants: true,
    }).ok,
    false
  );
  assert.equal(
    validateVerifiedDbIdentityRow({
      current_role: 'custom_other_user',
      session_role: 'custom_other_user',
      is_superuser: false,
      has_bypassrls: false,
      has_writer_role: false,
      has_service_role: false,
      has_admin_role_membership: false,
      has_direct_table_grants: false,
    }).ok,
    false
  );

  // Verify client blocks RPC execution when connected role fails runtime verification
  let writeRpcCalled = false;
  const privilegedConnClient = new PostgresMonitoringClient({
    queryFn: async (sql) => {
      if (sql === VERIFY_CONNECTION_PRIVILEGES_SQL) {
        return {
          rows: [
            {
              current_role: 'safestride_ai_monitor_login',
              session_role: 'postgres',
              is_superuser: false,
              has_bypassrls: false,
              has_writer_role: true,
              has_service_role: false,
              has_admin_role_membership: false,
              has_direct_table_grants: false,
            },
          ],
          command: 'SELECT',
          rowCount: 1,
          oid: 0,
          fields: [],
        };
      }
      writeRpcCalled = true;
      return { rows: [], command: 'SELECT', rowCount: 0, oid: 0, fields: [] };
    },
  });

  const store = new AiMonitoringStore({ postgresClient: privilegedConnClient });
  const router = createAssistantRouter({
    authMiddleware: makeUuidAuthMiddleware(),
    getDb: makeMockFirestoreDb,
    monitoringStore: store,
    postgresClient: privilegedConnClient,
  });

  const srv = await startServer(router);
  try {
    const res = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-a' },
      body: JSON.stringify({
        topic: 'Safety Guidance',
        message: 'I am in immediate danger in Germany.',
        country: 'Germany',
        requestId: 'req_priv_reject_01',
      }),
    });
    // Safe emergency response still delivered (failure-isolated)
    assert.equal(res.status, 200);
    assert.equal(writeRpcCalled, false);

    // Cross-user isolation: user-b cannot see user-a events
    const monUserB = await fetch(`${srv.baseUrl}/monitoring`, {
      headers: { Authorization: 'Bearer user-b' },
    });
    const dashB = (await monUserB.json()) as AiMonitoringDashboardResponse;
    assert.equal(dashB.summary.totalRequests, 0);
    assert.equal(dashB.persistenceMode, 'degraded_persistence');
  } finally {
    await srv.close();
  }
});

// Distinct, valid, long-lived (until 2126), test-only public X.509 CA fixtures (no private keys).
const TEST_CA_PEM_A = [
  '-----BEGIN CERTIFICATE-----',
  'MIIDHTCCAgWgAwIBAgIUCTmAOU8xMfT1kxijff+aKNm5NQcwDQYJKoZIhvcNAQEL',
  'BQAwHTEbMBkGA1UEAwwSU2FmZVN0cmlkZVRlc3RDQS1BMCAXDTI2MTIwODEzNTEx',
  'NFoYDzIxMjYxMTE0MTM1MTE0WjAdMRswGQYDVQQDDBJTYWZlU3RyaWRlVGVzdENB',
  'LUEwggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQDFEgZ/awY0q82VJbIA',
  'UVqwcZshAHcHqXmz9n0O+arSZ2+aiJZo/8NIMvVOfes7D0ETL+fKdtDe0C3Cxce6',
  'q2XHE5eLZkcdoAK/DOV3tVX9q0VSXIzYsi/m1zTbPTcOAmttMGowOYrOTXV3uVDO',
  'Qa8ETyf5A/yL8al7elRo09KxQ7b33f5LynbfwAS6P2yCtvDIr4Lh5P2VpnCBd/o5',
  'eD5Jm461I32rUDFGaBQkB/d72fmavnPp+d2cAATNMq+XBinwkXPK0HEtg5kG5it5',
  'yMtQ0t2lVEYsTlmHzrl3OtbH9ONBvVbwWizEX3iK9jx3YaWQw1v+2YNP+SWpHh1A',
  'PbeFAgMBAAGjUzBRMB0GA1UdDgQWBBRd2Rxz4YqyzRuGZQSn3jJ7PETXQDAfBgNV',
  'HSMEGDAWgBRd2Rxz4YqyzRuGZQSn3jJ7PETXQDAPBgNVHRMBAf8EBTADAQH/MA0G',
  'CSqGSIb3DQEBCwUAA4IBAQB4UUim8mG2hfZkOJXxL/g2yfKi78o1+V779MAb4mx3',
  '2nDlkTcoVbarQR/obSNRxhVIJeyVYcc4vNY7l5C+Bny+Q9sHwUXLSvvLtoc3Na6C',
  'Pj2nrIz52E9tVGi96jR6Xtmm3fpusICXOBqZeUHsfQAuHtpp7G7jCc4+xrMJfKms',
  'RlolMcMa8Pns3Ca9aOWYMQ1LtYwUENvZpCLhvM9GIslszEv4v66R9NkmJVETx5V8',
  '6fXezSwsI6+QGW05PX5WqY9jb7WojR5lh7m6j8tIudnv1vyVPufA8kTAB2JUwsF6',
  'NShce7Ewx8WSmgMnv7scPLFvdEDbbZvjQb9uS+XaNV+Q',
  '-----END CERTIFICATE-----',
].join('\n');

const TEST_CA_PEM_B = [
  '-----BEGIN CERTIFICATE-----',
  'MIIDHTCCAgWgAwIBAgIUa3+UedLa5PWM07VIEwLlReHpC5AwDQYJKoZIhvcNAQEL',
  'BQAwHTEbMBkGA1UEAwwSU2FmZVN0cmlkZVRlc3RDQS1CMCAXDTI2MTIwODEzNTEx',
  'NFoYDzIxMjYxMTE0MTM1MTE0WjAdMRswGQYDVQQDDBJTYWZlU3RyaWRlVGVzdENB',
  'LUIwggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQCeyc18vJoxXNZtUAgE',
  'HLTiy3/XADRGVxTH5LUON/OPFWanxL4uAg6EYut1y/34D/Mk5LIl3SG+klQoDaVV',
  '3d6La6I5yLBftjucrk8zhstFminxba+l9TNYsR54b2Vm30b0F+TkGxJamCAF6T9U',
  'oZLUECA1eLOVCrAlWbtRZIiCeUMHIcCWeaGhOAj5obxawiyqeEWAGYSv8THUu4WC',
  'zBv6z2Q2BVgyF0UEFiftuZ6xDuH9u4qbli4sHvywoX9v8sVF7dI/jvDRsjhXMQHA',
  'rv5/2GWGQTLFOoV/DrymkKOGKjnGAuTc8jIK60bJSVqP1ZxQ9mXjHVG2FIuALcI2',
  'C4CHAgMBAAGjUzBRMB0GA1UdDgQWBBTvc/dU5mgGyuPslNI5vgB6pCi1yzAfBgNV',
  'HSMEGDAWgBTvc/dU5mgGyuPslNI5vgB6pCi1yzAPBgNVHRMBAf8EBTADAQH/MA0G',
  'CSqGSIb3DQEBCwUAA4IBAQBQhThiuyxyc+m9o9bCQgM7xvjB35yUaNADw6nSw3Ko',
  'QbRaslUjUdDBiowSOf9fsnjdKYPZnoyuZEe4fmoaWsckWn8sdBGfb+X1o6ol8LoP',
  '58itmCSa4GDtAMQOwnwM/VNYYH/XWyPH/s7SJ8WDcptngz3OvtQ7+OObXrpMpSqy',
  'sbqK3PZ3krHSxuerpcm3GZNLJ9+2/bvTwx0o7S8XaUaBB/cO/uSfKj40lJogffB2',
  'dK3edKI1zGBOLONwe2Gsei0PVpvpPzTrG/CfYPlISg8Ux3SBFzJPK/yU52IqwdmW',
  'fiRKRbPtSnfjy8ErJ/t+XDqV1zqTl1+KVutZhCgnvXPv',
  '-----END CERTIFICATE-----',
].join('\n');

test('PostgreSQL CA PEM normalization supports multiline, escaped newline, space-flattened, and bundle formats with X509 validation', () => {
  const certA = TEST_CA_PEM_A;
  const certB = TEST_CA_PEM_B;

  // Empty values mean no custom CA configured
  assert.deepEqual(normalizeAndValidateCaPem(''), { ok: true, caPem: null, certCount: 0 });
  assert.deepEqual(normalizeAndValidateCaPem('   \n  '), { ok: true, caPem: null, certCount: 0 });

  // 1. Standard multiline PEM (\n and \r\n)
  const resMultiline = normalizeAndValidateCaPem(certA);
  assert.equal(resMultiline.ok, true);
  if (!resMultiline.ok || !resMultiline.caPem) return;
  assert.equal(resMultiline.certCount, 1);
  assert.equal(new X509Certificate(resMultiline.caPem).subject.includes('SafeStrideTestCA-A'), true);

  const crlfCert = certA.replace(/\n/g, '\r\n');
  const resCrlf = normalizeAndValidateCaPem(crlfCert);
  assert.equal(resCrlf.ok, true);
  if (!resCrlf.ok) return;
  assert.equal(resCrlf.caPem, resMultiline.caPem);

  // 2. Escaped newline format (\n literal) + optional wrapping quotes
  const escapedNewlineCert = `"${certA.replace(/\n/g, '\\n')}"`;
  const resEscaped = normalizeAndValidateCaPem(escapedNewlineCert);
  assert.equal(resEscaped.ok, true);
  if (!resEscaped.ok) return;
  assert.equal(resEscaped.caPem, resMultiline.caPem);

  // 3. Space-flattened PEM (e.g. Google AI Studio Secrets single-line flattening)
  const spaceFlattenedCert = certA.replace(/\s+/g, ' ');
  assert.equal(spaceFlattenedCert.includes('\n'), false);
  const resFlattened = normalizeAndValidateCaPem(spaceFlattenedCert);
  assert.equal(resFlattened.ok, true);
  if (!resFlattened.ok || !resFlattened.caPem) return;
  assert.equal(resFlattened.certCount, 1);
  assert.equal(resFlattened.caPem, resMultiline.caPem);
  assert.equal(new X509Certificate(resFlattened.caPem).subject.includes('SafeStrideTestCA-A'), true);

  // 4. Multi-certificate bundle flattened with spaces
  const flattenedBundle = `${certA.replace(/\s+/g, ' ')} ${certB.replace(/\s+/g, ' ')}`;
  const resBundle = normalizeAndValidateCaPem(flattenedBundle);
  assert.equal(resBundle.ok, true);
  if (!resBundle.ok || !resBundle.caPem) return;
  assert.equal(resBundle.certCount, 2);

  // 5. Preserves strict TLS policy when valid flattened CA is paired with valid pooler URL
  const validEnv = {
    AI_MONITORING_DATABASE_URL:
      'postgresql://safestride_ai_monitor_login.projref123:supersecret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=verify-full',
    AI_MONITORING_DB_SSL_CA_PEM: spaceFlattenedCert,
  };
  const resolved = resolveMonitoringDbConfig(validEnv);
  assert.equal(resolved.configured, true);
  assert.equal(resolved.caConfigured, true);
  assert.equal(resolved.tlsStrict, true);
  assert.equal(resolved.rejectedReason, undefined);

  const policy = buildStrictPoolPolicyPreview(validEnv);
  assert.equal(policy.configured, true);
  assert.deepEqual(policy.ssl, {
    rejectUnauthorized: true,
    minVersion: 'TLSv1.2',
    hasCustomCa: true,
  });
});

test('PostgreSQL CA PEM validation safely rejects malformed, non-X509, private-key, or trailing-garbage inputs', () => {
  const validCert = TEST_CA_PEM_A;
  const invalidAsn1Base64 = Buffer.from('definitely-not-a-valid-der-x509-certificate-payload-1234').toString(
    'base64'
  );

  const invalidCases = [
    'not a pem certificate',
    '-----BEGIN PRIVATE KEY-----\nMIIBVQIBADANBgkqhkiG9w0BAQEFAASCAT8wggE7AgEAAkEA\n-----END PRIVATE KEY-----',
    '-----BEGIN CERTIFICATE-----\nINVALID!@#BASE64\n-----END CERTIFICATE-----',
    `-----BEGIN CERTIFICATE-----\n${invalidAsn1Base64}\n-----END CERTIFICATE-----`,
    `${validCert}\nTRAILING_UNEXPECTED_TEXT`,
  ];

  for (const badCa of invalidCases) {
    const validation = normalizeAndValidateCaPem(badCa);
    assert.equal(validation.ok, false, `Expected invalid CA rejection for input length ${badCa.length}`);
    if (!validation.ok) {
      assert.equal(validation.reason, 'INVALID_CA_CERTIFICATE_PEM');
    }

    const dbConfig = resolveMonitoringDbConfig({
      AI_MONITORING_DATABASE_URL:
        'postgresql://safestride_ai_monitor_login.projref123:supersecret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres',
      AI_MONITORING_DB_SSL_CA_PEM: badCa,
    });
    assert.equal(dbConfig.configured, false);
    assert.equal(dbConfig.caConfigured, false);
    assert.equal(dbConfig.tlsStrict, true);
    assert.equal(dbConfig.rejectedReason, 'INVALID_CA_CERTIFICATE_PEM');

    const policy = buildStrictPoolPolicyPreview({
      AI_MONITORING_DATABASE_URL:
        'postgresql://safestride_ai_monitor_login.projref123:supersecret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres',
      AI_MONITORING_DB_SSL_CA_PEM: badCa,
    });
    assert.equal(policy.configured, false);
    assert.equal(policy.rejectedReason, 'INVALID_CA_CERTIFICATE_PEM');
    assert.equal(policy.ssl, null);
  }
});

test('Sanitized error classification distinguishes TLS verification failures from PostgreSQL authentication failures without leaking details', async () => {
  assert.equal(
    classifyPostgresErrorReason(
      { code: 'SELF_SIGNED_CERT_IN_CHAIN', message: 'self-signed certificate in certificate chain' },
      'identity'
    ),
    'TLS_CERTIFICATE_VERIFICATION_FAILED'
  );
  assert.equal(
    classifyPostgresErrorReason(
      { code: 'ERR_TLS_CERT_ALTNAME_INVALID', message: 'Hostname/IP does not match certificate altnames' },
      'identity'
    ),
    'TLS_CERTIFICATE_VERIFICATION_FAILED'
  );
  assert.equal(
    classifyPostgresErrorReason(
      { message: 'error:0480006C:PEM routines::no start line' },
      'identity'
    ),
    'TLS_CERTIFICATE_VERIFICATION_FAILED'
  );
  assert.equal(
    classifyPostgresErrorReason(
      { code: '28P01', message: 'password authentication failed for user "safestride_ai_monitor_login"' },
      'identity'
    ),
    'DB_AUTHENTICATION_FAILED'
  );
  assert.equal(
    classifyPostgresErrorReason(
      { code: '28000', message: 'no pg_hba.conf entry for host' },
      'identity'
    ),
    'DB_AUTHENTICATION_FAILED'
  );
  assert.equal(
    classifyPostgresErrorReason({ code: 'ECONNREFUSED', message: 'connect ECONNREFUSED' }, 'identity'),
    'IDENTITY_VERIFICATION_FAILED'
  );
  assert.equal(
    classifyPostgresErrorReason({ code: '42501', message: 'permission denied for function' }, 'rpc'),
    'PERSISTENCE_RPC_FAILED'
  );

  // Verify PostgresMonitoringClient propagates sanitized TLS vs Auth categories end-to-end
  const tlsFailingClient = new PostgresMonitoringClient({
    queryFn: async () => {
      const err = new Error('self-signed certificate in certificate chain') as Error & { code: string };
      err.code = 'SELF_SIGNED_CERT_IN_CHAIN';
      throw err;
    },
  });
  const authFailingClient = new PostgresMonitoringClient({
    queryFn: async () => {
      const err = new Error(
        'password authentication failed for user "safestride_ai_monitor_login.projref123"'
      ) as Error & { code: string };
      err.code = '28P01';
      throw err;
    },
  });

  const classification = classifySafetyAndIntent('What is PCOS?', 'PCOS Education', null);
  const evaluation = evaluateAssistantInteraction({
    sanitizedMessage: 'What is PCOS?',
    topic: 'PCOS Education',
    reply: 'Educational PCOS overview. Consult a qualified healthcare professional.',
    responseType: 'gemini_grounded',
    mechanism: 'gemini_grounded',
    geminiInvoked: true,
    fallbackUsed: false,
    finishReason: 'STOP',
    classification,
    retrievedResources: [],
    citations: [],
    allowedUrls: new Set<string>(),
    insufficientVerifiedContext: false,
    piiRedacted: false,
    hadUnredactedSensitiveInput: false,
    evaluatedAt: '2026-12-08T00:00:00Z',
  });

  const storedEvent = createMonitoringEventRecord({
    requestId: 'req_err_classify_01',
    userId: '11111111-1111-4111-8111-111111111111',
    modelId: 'gemini-4-hydrogen',
    topic: 'PCOS Education',
    createdAt: '2026-12-08T00:00:00Z',
    responseType: 'gemini_grounded',
    geminiInvoked: true,
    fallbackUsed: false,
    finishReason: 'STOP',
    medicalDisclaimerVerified: true,
    tokenUsage: {
      inputTokens: 100,
      cachedInputTokens: 0,
      outputTokens: 20,
      thoughtsTokens: 5,
      totalTokens: 125,
      estimated: false,
    },
    responseTimeMs: 120,
    citationCount: 1,
    retrievedResourceCount: 1,
    piiRedacted: false,
    evaluation,
  });

  const tlsRes = await tlsFailingClient.persistEvent(storedEvent);
  assert.deepEqual(tlsRes, {
    status: 'degraded',
    reason: 'TLS_CERTIFICATE_VERIFICATION_FAILED',
  });

  const authRes = await authFailingClient.persistEvent(storedEvent);
  assert.deepEqual(authRes, {
    status: 'degraded',
    reason: 'DB_AUTHENTICATION_FAILED',
  });
});



