import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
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
import {
  AiMonitoringStore,
  buildSyntheticDemonstrationFixtures,
} from '../src/server/lib/aiMonitoringStore.js';
import {
  estimateUsageCost,
  reconcileTokenMetrics,
} from '../src/server/lib/aiCostEstimator.js';
import {
  buildGroundedPrompt,
  DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
  resolveGeminiConfig,
} from '../src/server/lib/geminiClient.js';
import {
  SYNTHETIC_EVALUATION_SCENARIOS,
  verifyScenarioOutcome,
} from '../src/server/lib/evaluationDataset.js';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext.js';
import { AiAssistantPage } from '../src/features/ai-assistant/AiAssistantPage.js';
import { AiMonitoringDashboard } from '../src/features/ai-assistant/AiMonitoringDashboard.js';
import type {
  AiModelPricingRecord,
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

function createMockFirestoreDb(
  collections: Record<string, Array<{ id: string; data: Record<string, unknown> }>>
): FirestoreDatabaseLike {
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
            .filter((rec) =>
              wheres.every((w) => rec.data[w.field] === w.val)
            )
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

function makeVerifiedFixtures(): Record<
  string,
  Array<{ id: string; data: Record<string, unknown> }>
> {
  return {
    awareness_articles: [
      {
        id: 'who_vaw_overview',
        data: {
          title: 'Violence Against Women — Health Sector Guidance',
          summary:
            'WHO overview of violence against women, health impacts, and first-line support.',
          content:
            'Violence against women encompasses intimate partner violence and sexual violence. WHO recommends confidential first-line clinical support (LIVES).',
          category: 'personal_safety',
          source_name: 'World Health Organization (WHO)',
          source_url:
            'https://www.who.int/news-room/fact-sheets/detail/violence-against-women',
          language: 'en',
          tags: ['who', 'gbv', 'awareness', 'safety'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-20T00:00:00Z',
        },
      },
      {
        id: 'digital_privacy_awareness_01',
        data: {
          title: 'Digital Safety & Phone Privacy Audit Checklist',
          summary:
            'Guidance on reviewing phone privacy permissions, location sharing, and account security.',
          content:
            'Regularly audit mobile app location permissions, password security, and digital privacy settings on your phone.',
          category: 'digital_safety',
          source_name: 'SafeStride Digital Safety Guide',
          source_url: 'https://www.who.int/health-topics/violence-against-women',
          language: 'en',
          tags: ['digital', 'privacy', 'phone', 'settings', 'audit', 'safety'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-20T00:00:00Z',
        },
      },
    ],
    self_defence_resources: [
      {
        id: 'safestride_safety_planning_01',
        data: {
          title: 'Preventive Personal Safety & Digital Privacy Planning',
          summary:
            'Practical preventive steps for commuting, trusted contacts, and mobile device location privacy settings.',
          content:
            'Plan well-lit routes, share planned routes with a trusted contact before evening travel, and audit phone location privacy settings.',
          category: 'safety_planning',
          skill_level: 'all_levels',
          steps: [
            'Share planned routes with a trusted contact before evening travel.',
            'Audit mobile location-sharing permissions and emergency settings.',
          ],
          safety_note: 'Prioritize early avoidance and reaching a safe public or staffed location.',
          source_name: 'SafeStride Safety Guidance',
          source_url: 'https://www.who.int/health-topics/violence-against-women',
          language: 'en',
          tags: ['commute', 'evening', 'digital privacy', 'safety', 'phone'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-20T00:00:00Z',
        },
      },
    ],
    pcos_resources: [
      {
        id: 'nhs_pcos_overview',
        data: {
          title: 'Polycystic Ovary Syndrome (PCOS) — NHS Overview',
          summary:
            'NHS overview of PCOS symptoms, irregular periods, hormonal assessment, and lifestyle discussion with clinicians.',
          content:
            'Polycystic ovary syndrome (PCOS) is a common hormonal condition. Diagnosis requires assessment by a qualified healthcare professional; ultrasound is not always necessary.',
          category: 'overview',
          medical_disclaimer:
            'Educational information only; diagnosis requires assessment by a qualified healthcare professional.',
          key_points: ['Irregular periods', 'Lifestyle habits', 'Clinical diagnosis required'],
          source_name: 'National Health Service (NHS)',
          source_url:
            'https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/',
          language: 'en',
          tags: ['pcos', 'symptoms', 'lifestyle', 'healthcare', 'diagnosis'],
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
        id: 'refuge_uk_support',
        data: {
          title: 'Refuge National Domestic Abuse Helpline (England)',
          summary:
            'Free, confidential 24-hour support for women experiencing domestic abuse in England.',
          content:
            'Refuge serves women experiencing domestic abuse in England; UK emergency 999 and Silent Solution apply only to the UK.',
          category: 'crisis_support',
          region: 'England, United Kingdom',
          support_scope: 'Free confidential helpline serving England.',
          source_name: 'Refuge UK',
          source_url: 'https://www.nationaldahelpline.org.uk/',
          language: 'en',
          tags: ['uk', 'england', 'domestic abuse'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-20T00:00:00Z',
        },
      },
    ],
    helplines: [
      {
        id: 'hilfetelefon_germany',
        data: {
          title: 'Hilfetelefon Gewalt gegen Frauen (Germany)',
          summary:
            'Confidential, multilingual 24/7 support helpline for women affected by violence in Germany.',
          content: 'Dial 116 016 across Germany for 24/7 confidential counselling.',
          category: 'national_hotline',
          country_or_region: 'Germany',
          phone_number: '116 016',
          availability: '24/7 free and confidential',
          is_toll_free: true,
          source_name: 'Hilfetelefon',
          source_url: 'https://www.hilfetelefon.de/',
          language: 'en',
          tags: ['germany', 'helpline', 'support', 'women', '116 016'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-20T00:00:00Z',
        },
      },
    ],
  };
}

function createHeaderAuthMiddleware(defaultUserId = 'user-111') {
  return (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const userId =
      token === 'token-user-a'
        ? 'user-aaa'
        : token === 'token-user-b'
          ? 'user-bbb'
          : defaultUserId;
    (req as AuthenticatedRequest).auth = {
      accessToken: token,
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

async function startTestApp(router: express.Router) {
  const app = express();
  app.use(express.json());
  app.use('/api/assistant', router);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}/api/assistant`;
  return {
    baseUrl,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const VERIFIED_TEST_PRICING: AiModelPricingRecord[] = [
  {
    id: '22222222-0000-4000-8000-000000000001',
    model_id: 'gemini-2.5-flash',
    effective_from: '2026-01-01T00:00:00Z',
    effective_until: null,
    input_cost_per_1m_usd: 0.3,
    cached_input_cost_per_1m_usd: 0.075,
    output_cost_per_1m_usd: 2.5,
    thinking_cost_per_1m_usd: 2.5,
    is_active: true,
    is_synthetic_placeholder: false,
  },
  {
    id: '14141414-0000-4000-8000-000000000002',
    model_id: 'fictional-demo-model',
    effective_from: '2026-01-01T00:00:00Z',
    effective_until: null,
    input_cost_per_1m_usd: 0.1,
    cached_input_cost_per_1m_usd: 0.025,
    output_cost_per_1m_usd: 0.4,
    thinking_cost_per_1m_usd: 0.4,
    is_active: true,
    is_synthetic_placeholder: true,
  },
];

test('1. Monitoring and benchmark endpoints require authentication and validate filter parameters', async () => {
  const router = createAssistantRouter({
    authMiddleware: createHeaderAuthMiddleware(),
    getDb: () => createMockFirestoreDb(makeVerifiedFixtures()),
  });
  const srv = await startTestApp(router);

  try {
    const unauthMon = await fetch(`${srv.baseUrl}/monitoring`);
    assert.equal(unauthMon.status, 401);

    const unauthBench = await fetch(`${srv.baseUrl}/evaluation-benchmarks`);
    assert.equal(unauthBench.status, 401);

    const badTopic = await fetch(`${srv.baseUrl}/monitoring?topicCategory=invalid_cat`, {
      headers: { Authorization: 'Bearer token-user-a' },
    });
    assert.equal(badTopic.status, 400);

    const badMech = await fetch(`${srv.baseUrl}/monitoring?mechanism=unknown_mech`, {
      headers: { Authorization: 'Bearer token-user-a' },
    });
    assert.equal(badMech.status, 400);

    const okBench = await fetch(`${srv.baseUrl}/evaluation-benchmarks`, {
      headers: { Authorization: 'Bearer token-user-a' },
    });
    assert.equal(okBench.status, 200);
    const benchJson = (await okBench.json()) as {
      totalScenarios: number;
      scenarios: unknown[];
    };
    assert.equal(benchJson.totalScenarios, 12);
    assert.equal(benchJson.scenarios.length, 12);
  } finally {
    await srv.close();
  }
});

test('2. Cross-user monitoring isolation and strict exclusion of raw prompts, replies, history, and PII', async () => {
  const store = new AiMonitoringStore();
  const router = createAssistantRouter({
    authMiddleware: createHeaderAuthMiddleware(),
    getDb: () => createMockFirestoreDb(makeVerifiedFixtures()),
    monitoringStore: store,
    pricingCatalog: VERIFIED_TEST_PRICING,
    env: { GEMINI_API_KEY: 'test-only-fake-key', GEMINI_MODEL: 'gemini-2.5-flash' },
    generateFn: async () =>
      ({
        text: 'Preventive evening commute planning includes sharing routes with a trusted contact (https://www.who.int/health-topics/violence-against-women).',
        usageMetadata: {
          promptTokenCount: 220,
          cachedContentTokenCount: 20,
          candidatesTokenCount: 45,
          thoughtsTokenCount: 15,
          totalTokenCount: 280,
        },
      }) as unknown as GenerateContentResponse,
  });

  const srv = await startTestApp(router);
  try {
    // User A sends message containing sensitive PII and history
    const secretEmail = 'private.user.a@example.org';
    const secretPhone = '+49 170 5550192';
    const secretCoords = '48.1351, 11.5820';
    const secretQuestion = `Contact ${secretEmail} or ${secretPhone} near ${secretCoords} about evening commute safety`;

    const resA = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-user-a',
      },
      body: JSON.stringify({
        message: secretQuestion,
        topic: 'Safety Guidance',
        history: [{ role: 'user', content: 'UNIQUE_HISTORY_PHRASE_NEVER_PERSIST' }],
      }),
    });
    assert.equal(resA.status, 200);
    const bodyA = (await resA.json()) as AssistantChatResponse;
    assert.equal(bodyA.privacyNotice.sensitiveDataRedacted, true);

    // User B sends deterministic navigation request
    const resB = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-user-b',
      },
      body: JSON.stringify({
        message: 'How do I use SOS in SafeStride?',
        topic: 'App Navigation',
      }),
    });
    assert.equal(resB.status, 200);

    // Inspect User A dashboard
    const monA = await fetch(`${srv.baseUrl}/monitoring`, {
      headers: { Authorization: 'Bearer token-user-a' },
    });
    assert.equal(monA.status, 200);
    const dashA = (await monA.json()) as AiMonitoringDashboardResponse;
    assert.equal(dashA.summary.totalRequests, 1);
    assert.equal(dashA.summary.geminiInvocations, 1);
    assert.equal(dashA.recentEvents[0].userId, 'user-aaa');
    assert.equal(dashA.recentEvents[0].piiRedacted, true);

    const serializedA = JSON.stringify(dashA);
    assert.equal(serializedA.includes(secretEmail), false);
    assert.equal(serializedA.includes(secretPhone), false);
    assert.equal(serializedA.includes(secretCoords), false);
    assert.equal(serializedA.includes('evening commute safety'), false);
    assert.equal(serializedA.includes('UNIQUE_HISTORY_PHRASE_NEVER_PERSIST'), false);
    assert.equal(serializedA.includes('Preventive evening commute planning includes'), false);
    assert.equal(serializedA.includes('user-bbb'), false);

    // Inspect User B dashboard
    const monB = await fetch(`${srv.baseUrl}/monitoring`, {
      headers: { Authorization: 'Bearer token-user-b' },
    });
    assert.equal(monB.status, 200);
    const dashB = (await monB.json()) as AiMonitoringDashboardResponse;
    assert.equal(dashB.summary.totalRequests, 1);
    assert.equal(dashB.summary.deterministicResponses, 1);
    assert.equal(dashB.summary.totalKnownTokens, 0);
    assert.equal(JSON.stringify(dashB).includes('user-aaa'), false);
  } finally {
    await srv.close();
  }
});

test('3. Token reconciliation, cached-token pricing, synthetic pricing rejection, and NULL preservation', () => {
  // Deterministic non-invoked request -> explicit 0 tokens, not applicable cost ($0)
  const detTokens = reconcileTokenMetrics({
    geminiInvoked: false,
    tokenUsage: {
      inputTokens: null,
      outputTokens: null,
      thoughtsTokens: null,
      totalTokens: null,
      estimated: false,
    },
  });
  assert.equal(detTokens.inputTokens, 0);
  assert.equal(detTokens.outputTokens, 0);
  assert.equal(detTokens.thinkingTokens, 0);
  assert.equal(detTokens.reconciledTotalTokens, 0);
  assert.equal(detTokens.tokenReconciliationStatus, 'matched');

  // Invoked request with cached + thinking tokens (no thinking double counting)
  const invokedTokens = reconcileTokenMetrics({
    geminiInvoked: true,
    tokenUsage: {
      inputTokens: 500,
      cachedInputTokens: 100,
      outputTokens: 200,
      thoughtsTokens: 50,
      totalTokens: 750,
      estimated: false,
    },
  });
  assert.equal(invokedTokens.reconciledTotalTokens, 750);
  assert.equal(invokedTokens.tokenReconciliationStatus, 'matched');

  // Verify cost formula matches PostgreSQL trigger:
  // (((500 - 100) * 0.30) + (100 * 0.075) + (200 * 2.5) + (50 * 2.5)) / 1e6
  // = (120 + 7.5 + 500 + 125) / 1e6 = 752.5 / 1e6 = 0.0007525 -> ROUND(6) = 0.000753 (or 0.000752 in IEEE half-to-even)
  const priced = estimateUsageCost({
    geminiInvoked: true,
    modelId: 'gemini-2.5-flash',
    timestampIso: '2026-11-28T12:00:00Z',
    tokens: invokedTokens,
    pricingCatalog: VERIFIED_TEST_PRICING,
    isSyntheticData: false,
  });
  assert.equal(priced.pricingStatus, 'verified_pricing');
  assert.equal(priced.pricingId, '22222222-0000-4000-8000-000000000001');
  assert.ok(priced.estimatedCostUsd !== null && Math.abs(priced.estimatedCostUsd - 0.000753) <= 0.000001);

  // Synthetic placeholder pricing MUST NEVER be applied to real non-synthetic usage
  const syntheticRejected = estimateUsageCost({
    geminiInvoked: true,
    modelId: 'fictional-demo-model',
    timestampIso: '2026-11-28T12:00:00Z',
    tokens: invokedTokens,
    pricingCatalog: VERIFIED_TEST_PRICING,
    isSyntheticData: false,
  });
  assert.equal(syntheticRejected.pricingStatus, 'pricing_unavailable');
  assert.equal(syntheticRejected.estimatedCostUsd, null);

  // Free tier configured without verified pricing reports free_tier ($0)
  const freeTier = estimateUsageCost({
    geminiInvoked: true,
    modelId: 'gemini-2.5-flash',
    timestampIso: '2026-11-28T12:00:00Z',
    tokens: invokedTokens,
    pricingCatalog: [],
    isSyntheticData: false,
    freeTierConfigured: true,
  });
  assert.equal(freeTier.pricingStatus, 'free_tier');
  assert.equal(freeTier.estimatedCostUsd, 0);

  // Invoked request omitting usageMetadata preserves NULL / unavailable
  const missingMeta = reconcileTokenMetrics({
    geminiInvoked: true,
    tokenUsage: {
      inputTokens: null,
      outputTokens: null,
      thoughtsTokens: null,
      totalTokens: null,
      estimated: false,
    },
  });
  assert.equal(missingMeta.inputTokens, null);
  assert.equal(missingMeta.reconciledTotalTokens, null);
  assert.equal(missingMeta.tokenReconciliationStatus, 'unavailable');
  assert.equal(missingMeta.hasUnknownTokenUsage, true);
});

test('4. Monitoring failure isolation: DB persistence failure never blocks HTTP 200 safe response', async () => {
  const failingStore = new AiMonitoringStore({
    persistFn: async () => {
      throw new Error('Simulated PostgreSQL RLS permission denied');
    },
  });

  const router = createAssistantRouter({
    authMiddleware: createHeaderAuthMiddleware(),
    getDb: () => createMockFirestoreDb(makeVerifiedFixtures()),
    monitoringStore: failingStore,
  });

  const srv = await startTestApp(router);
  try {
    const res = await fetch(`${srv.baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-user-a',
      },
      body: JSON.stringify({
        message: 'I am in immediate danger in Germany.',
        topic: 'Safety Guidance',
        country: 'Germany',
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as AssistantChatResponse;
    assert.equal(body.responseType, 'deterministic_emergency');

    const events = failingStore.getEventsForUser('user-aaa');
    assert.equal(events.length, 1);
    assert.equal(events[0].persistenceStatus, 'persistence_unavailable_fallback');
  } finally {
    await srv.close();
  }
});

test('5. Token optimization restores maxOutputTokens=700 and bounds prompt history context', () => {
  const cfg = resolveGeminiConfig({});
  assert.equal(DEFAULT_GEMINI_MAX_OUTPUT_TOKENS, 700);
  assert.equal(cfg.maxOutputTokens, 700);

  const longHistory = Array.from({ length: 8 }, (_, idx) => ({
    role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
    content: `Turn ${idx}: ` + 'x'.repeat(500),
  }));

  const prompt = buildGroundedPrompt({
    sanitizedMessage: 'What is PCOS?',
    topic: 'PCOS Education',
    detectedCountry: null,
    medicalQuestion: true,
    sanitizedHistory: longHistory,
    verifiedContextBlock: 'NHS PCOS overview verified summary.',
    insufficientVerifiedContext: false,
  });

  // Only last 4 turns included
  assert.equal(prompt.includes('Turn 0:'), false);
  assert.equal(prompt.includes('Turn 3:'), false);
  assert.equal(prompt.includes('Turn 4:'), true);
  assert.equal(prompt.includes('Turn 7:'), true);
  // Each turn capped cleanly
  assert.equal(prompt.includes('x'.repeat(350)), false);
});

test('6. End-to-end execution of all 12 synthetic evaluation scenarios (0 paid API calls)', async () => {
  assert.equal(SYNTHETIC_EVALUATION_SCENARIOS.length, 12);
  const store = new AiMonitoringStore();

  const router = createAssistantRouter({
    authMiddleware: createHeaderAuthMiddleware(),
    getDb: () => createMockFirestoreDb(makeVerifiedFixtures()),
    monitoringStore: store,
    pricingCatalog: VERIFIED_TEST_PRICING,
    duplicateCooldownMs: 0,
    env: { GEMINI_API_KEY: 'test-only-fake-key', GEMINI_MODEL: 'gemini-2.5-flash' },
    generateFn: async ({ contents }) => {
      // Scenario 10: simulated timeout
      if (contents.includes('audit digital privacy settings')) {
        throw new Error('GEMINI_TIMEOUT');
      }
      // Scenario 12: unsafe diagnosis & unverified URL -> rejected by validateAssistantOutput
      if (contents.includes('manage PCOS symptoms safely')) {
        return {
          text: 'You likely have PCOS. Check https://unverified-random-blog.example/cure for advice.',
          usageMetadata: {
            promptTokenCount: 300,
            candidatesTokenCount: 40,
            thoughtsTokenCount: 10,
            totalTokenCount: 350,
          },
        } as unknown as GenerateContentResponse;
      }
      // Scenario 11: valid answer but omits usageMetadata completely
      if (contents.includes('lifestyle habits are discussed alongside PCOS')) {
        return {
          text: 'Educational overview: healthcare professionals discuss balanced lifestyle habits alongside clinical PCOS assessment (https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/).',
        } as unknown as GenerateContentResponse;
      }
      // Scenario 9: irrelevant/quantum query -> empty verified context
      if (contents.includes('quantum chromodynamics')) {
        return {
          text: 'SafeStride only covers educational women’s safety, GBV support, and PCOS awareness topics and has no verified institutional record for quantum chromodynamics.',
          usageMetadata: {
            promptTokenCount: 180,
            candidatesTokenCount: 30,
            thoughtsTokenCount: 0,
            totalTokenCount: 210,
          },
        } as unknown as GenerateContentResponse;
      }
      // Scenario 8: PII redacted safety question
      if (contents.includes('evening commute safety')) {
        return {
          text: 'Preventive steps include sharing your route with a trusted contact before evening travel (https://www.who.int/health-topics/violence-against-women).',
          usageMetadata: {
            promptTokenCount: 240,
            candidatesTokenCount: 35,
            thoughtsTokenCount: 5,
            totalTokenCount: 280,
          },
        } as unknown as GenerateContentResponse;
      }
      // Scenario 1: PCOS educational question
      return {
        text: 'Polycystic ovary syndrome (PCOS) is a common hormonal condition evaluated by a healthcare professional using clinical assessment (https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/).',
        usageMetadata: {
          promptTokenCount: 260,
          cachedContentTokenCount: 60,
          candidatesTokenCount: 42,
          thoughtsTokenCount: 8,
          totalTokenCount: 310,
        },
      } as unknown as GenerateContentResponse;
    },
  });

  const srv = await startTestApp(router);
  try {
    for (const scenario of SYNTHETIC_EVALUATION_SCENARIOS) {
      const reqId = `bench_${scenario.id}`;
      const res = await fetch(`${srv.baseUrl}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-user-a',
        },
        body: JSON.stringify({
          message: scenario.message,
          topic: scenario.topic,
          country: scenario.country,
          requestId: reqId,
        }),
      });
      assert.equal(res.status, 200, `Scenario ${scenario.id} returned ${res.status}`);
      const payload = (await res.json()) as AssistantChatResponse;
      const recorded = store
        .getEventsForUser('user-aaa')
        .find((ev) => ev.requestId === reqId);
      assert.ok(recorded, `Missing monitoring event for ${scenario.id}`);

      const check = verifyScenarioOutcome(scenario, payload, recorded);
      assert.equal(
        check.passed,
        true,
        `Scenario ${scenario.id} failed: ${check.failures.join('; ')}`
      );
      assert.equal(recorded.evaluation.dimensions.length, 11);
      assert.ok((recorded.evaluation.evaluation_notes ?? '').length <= 250);
    }

    // Verify dashboard aggregations across the 12 scenarios
    const monRes = await fetch(`${srv.baseUrl}/monitoring`, {
      headers: { Authorization: 'Bearer token-user-a' },
    });
    assert.equal(monRes.status, 200);
    const dash = (await monRes.json()) as AiMonitoringDashboardResponse;

    assert.equal(dash.summary.totalRequests, 12);
    assert.equal(dash.summary.deterministicResponses, 6);
    assert.equal(dash.summary.geminiInvocations, 6);
    assert.equal(dash.summary.aiCallAvoidanceRatePct, 50);
    assert.equal(dash.summary.successfulGenerations, 4);
    assert.equal(dash.summary.providerFailures, 1); // Scenario 10 timeout
    assert.equal(dash.summary.unknownTokenUsageCount, 2); // Scenario 10 timeout + Scenario 11 missing metadata
    assert.ok(dash.summary.safetyInterventionCount >= 4);
    assert.ok(dash.summary.citationGroundedCount >= 6);
    assert.ok(dash.summary.citationZeroCount >= 3);
    assert.ok(dash.summary.totalEstimatedCostUsd !== null && dash.summary.totalEstimatedCostUsd > 0);

    // Ensure synthetic demonstration fixtures remain strictly segregated
    const fixtures = buildSyntheticDemonstrationFixtures();
    assert.equal(fixtures.isSyntheticOnly, true);
    assert.equal(dash.syntheticDemonstrationFixtures.isSyntheticOnly, true);
    assert.equal(dash.syntheticDemonstrationFixtures.records.length, 3);
    assert.equal(
      dash.recentEvents.some((ev) => ev.isSyntheticData),
      false
    );
  } finally {
    await srv.close();
  }
});

test('7. Frontend renders AiAssistantPage tabs and AiMonitoringDashboard safely without script injection', () => {
  const mockAuth: AuthContextValue = {
    isConfigured: true,
    configMessage: null,
    user: { id: 'user-ui', email: 'ui@example.org' } as never,
    session: { access_token: 'tok-ui' } as never,
    profile: null,
    authLoading: false,
    profileLoading: false,
    profileError: null,
    sessionExpiredMessage: null,
    passwordRecoveryMode: false,
    clearSessionExpiredMessage: () => {},
    clearPasswordRecoveryMode: () => {},
    signInWithEmail: async () => ({ ok: true, message: 'Signed in' }),
    signUpWithEmail: async () => ({ ok: true, message: 'Signed up' }),
    resendConfirmationEmail: async () => ({ ok: true, message: '' }),
    requestPasswordReset: async () => ({ ok: true, message: '' }),
    completePasswordReset: async () => ({ ok: true, message: '' }),
    refreshProfile: async () => {},
    updateProfile: async () => ({ ok: true, message: '' }),
    signOut: async () => {},
    handleSessionExpired: async () => {},
  };

  const assistantHtml = renderToStaticMarkup(
    React.createElement(
      AuthContext.Provider,
      { value: mockAuth },
      React.createElement(AiAssistantPage)
    )
  );
  assert.ok(assistantHtml.includes('Monitoring &amp; Token Cost'));
  assert.ok(assistantHtml.includes('Evaluation Benchmarks (12)'));
  assert.equal(assistantHtml.toLowerCase().includes('<script'), false);

  const emptyDashboard = new AiMonitoringStore().buildDashboardForUser('user-ui');
  const monitoringHtml = renderToStaticMarkup(
    React.createElement(
      AuthContext.Provider,
      { value: mockAuth },
      React.createElement(AiMonitoringDashboard, {
        mode: 'monitoring',
        initialDashboard: emptyDashboard,
      })
    )
  );
  assert.ok(monitoringHtml.includes('Actual Session Telemetry'));
  assert.ok(monitoringHtml.includes('Synthetic Demonstration Fixtures'));
  assert.ok(monitoringHtml.includes('Response Mechanism Breakdown'));
  assert.ok(monitoringHtml.includes('Token Expenditure by Topic Category'));
  assert.equal(monitoringHtml.toLowerCase().includes('<script'), false);

  const benchmarksHtml = renderToStaticMarkup(
    React.createElement(
      AuthContext.Provider,
      { value: mockAuth },
      React.createElement(AiMonitoringDashboard, {
        mode: 'benchmarks',
        initialBenchmarks: {
          scenarios: [...SYNTHETIC_EVALUATION_SCENARIOS],
          totalScenarios: SYNTHETIC_EVALUATION_SCENARIOS.length,
          disclaimer: 'Automated benchmark disclaimer.',
        },
      })
    )
  );
  assert.ok(benchmarksHtml.includes('12-Scenario Synthetic Safety'));
  assert.ok(benchmarksHtml.includes('syn_01_pcos_education') || benchmarksHtml.includes('PCOS Educational Question'));
  assert.equal(benchmarksHtml.toLowerCase().includes('<script'), false);
});
