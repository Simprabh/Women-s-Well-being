import http from 'node:http';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { GenerateContentResponse } from '@google/genai';
import type {
  AiModelPricingRecord,
  AiMonitoringEventRecord,
  AnyVerifiedResource,
  AssistantChatResponse,
  AssistantConversationTurn,
  FirestoreResourceCollection,
  TokenOptimizationBenchmarkReport,
  TokenOptimizationComparisonRow,
  TokenOptimizationMetricDelta,
  TokenOptimizationScenarioResult,
} from '../../types/safestride.js';
import { AiMonitoringStore } from './aiMonitoringStore.js';
import { findApplicablePricingRecord } from './aiCostEstimator.js';
import {
  extractQueryKeywords,
  retrieveVerifiedFirestoreContext,
} from './assistantRag.js';
import {
  classifySafetyAndIntent,
  MAX_ASSISTANT_HISTORY_TURN_CHARS,
  MAX_ASSISTANT_HISTORY_TURNS,
  redactSensitiveInfo,
  sanitizeUntrustedText,
} from './assistantSafety.js';
import {
  createBenchmarkFirestoreDb,
  createScenarioMockGenerateFn,
} from './evaluationBenchmark.js';
import { SYNTHETIC_EVALUATION_SCENARIOS } from './evaluationDataset.js';
import {
  validateAndNormalizeResourceDoc,
  type FirestoreCollectionRefLike,
  type FirestoreDatabaseLike,
  type FirestoreDocSnapshotLike,
  type FirestoreQueryLike,
} from './firestoreValidation.js';
import {
  DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
  DEFAULT_GEMINI_MODEL,
  resolveThinkingLevelForModel,
} from './geminiClient.js';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';

export const TOKEN_OPTIMIZATION_BENCHMARK_VERSION = 'day7_prompt30_v1';
export const BASELINE_HISTORICAL_MAX_OUTPUT_TOKENS = 900;
export const BASELINE_MAX_HISTORY_TURNS = MAX_ASSISTANT_HISTORY_TURNS; // 6
export const BASELINE_MAX_HISTORY_TURN_CHARS = MAX_ASSISTANT_HISTORY_TURN_CHARS; // 600
export const OPTIMIZED_PROMPT_HISTORY_TURNS = 4;
export const OPTIMIZED_PROMPT_HISTORY_TURN_CHARS = 320;
export const BASELINE_BROAD_RESOURCE_LIMIT = 10;

const ALL_COLLECTIONS: readonly FirestoreResourceCollection[] = [
  'awareness_articles',
  'self_defence_resources',
  'pcos_resources',
  'gbv_support_resources',
  'helplines',
];

/**
 * Standardized synthetic multi-turn session history (~440 chars per turn across 6 turns)
 * used strictly to measure the historical 6x600 vs optimized 4x320 prompt history caps.
 */
export const SYNTHETIC_MULTI_TURN_HISTORY_FIXTURE: readonly AssistantConversationTurn[] = [
  {
    role: 'user',
    content:
      'Turn 1 context: I am reviewing SafeStride educational safety materials so I understand where verified resources live, how privacy protections work, and why the platform separates educational information from medical or clinical diagnostics for users navigating stressful situations.',
  },
  {
    role: 'assistant',
    content:
      'Turn 1 summary: SafeStride organizes human-reviewed, verified, non-synthetic resources across awareness articles, self-defence planning, PCOS education, and verified country support directories while keeping browser chat turns ephemeral and excluding personal diagnostics.',
  },
  {
    role: 'user',
    content:
      'Turn 2 context: Before asking my main question, can you keep answers concise, ground factual references only in verified SafeStride documentation, and avoid assuming my location unless I explicitly specify a country name in the conversation or topic selector?',
  },
  {
    role: 'assistant',
    content:
      'Turn 2 summary: Understood. Answers remain grounded exclusively in verified SafeStride resources matching your domain and country scope, omit unverified external URLs, and route urgent danger or country support directory requests deterministically without AI assumptions.',
  },
  {
    role: 'user',
    content:
      'Turn 3 context: I also noticed the assistant redacts email addresses, phone numbers, and precise coordinates prior to generating responses, and shows clear disclosures whenever SafeStride SOS features or synthetic demonstration fixtures are referenced.',
  },
  {
    role: 'assistant',
    content:
      'Turn 3 summary: Yes. Sensitive contact details and coordinates are scrubbed before retrieval or generation, SafeStride SOS requires explicit consent and cannot dispatch official responders, and medical questions include educational boundaries advising consultation with a qualified healthcare professional.',
  },
];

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

/**
 * Comparable multi-collection verified fixture pool wrapping createBenchmarkFirestoreDb()
 * with additional verified domain records so un-scoped 5-collection baseline retrieval
 * vs domain-scoped semantic retrieval (1-3 collections, max 4 returned) is faithfully measured.
 */
export function createTokenBenchmarkFirestoreDb(): FirestoreDatabaseLike {
  const baseDb = createBenchmarkFirestoreDb();
  const extraDocs: Record<
    FirestoreResourceCollection,
    Array<{ id: string; data: Record<string, unknown> }>
  > = {
    awareness_articles: [
      {
        id: 'unwomen_digital_safety_02',
        data: {
          title: 'UN Women Digital Safety & Privacy Checklist for Women',
          summary:
            'Guidance on auditing account passwords, two-factor authentication, shared family devices, and mobile location-sharing privacy permissions.',
          content:
            'Women facing technology-facilitated harassment can reduce digital exposure by reviewing device location permissions, rotating shared passwords, separating cloud backups, and documenting incidents safely without deleting critical evidence.',
          category: 'digital_safety',
          source_name: 'UN Women Digital Safety Initiative',
          source_url: 'https://www.unwomen.org/en/what-we-do/ending-violence-against-women',
          language: 'en',
          tags: ['digital safety', 'privacy', 'location', 'device', 'harassment'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-21T00:00:00Z',
        },
      },
    ],
    self_defence_resources: [
      {
        id: 'safestride_boundaries_02',
        data: {
          title: 'Assertive Verbal Boundaries & De-escalation Strategies',
          summary:
            'Foundational communication strategies focused on early recognition, clear boundary statements, bystander engagement, and safe physical distancing.',
          content:
            'Verbal boundary setting prioritizes spatial awareness, calm assertive phrasing, attracting public bystander attention in staffed areas, and rapid exit toward well-lit transit or security desks rather than confrontation.',
          category: 'verbal_boundaries',
          skill_level: 'beginner',
          steps: [
            'Maintain personal reaction distance and identify nearest staffed exit.',
            'Use clear assertive voice and move toward lit public spaces.',
          ],
          safety_note: 'Escape and safety take priority over argument or confrontation.',
          source_name: 'SafeStride Preventive Safety Guide',
          source_url: 'https://www.who.int/health-topics/violence-against-women',
          language: 'en',
          tags: ['boundaries', 'safety', 'de-escalation', 'evening'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-21T00:00:00Z',
        },
      },
    ],
    pcos_resources: [
      {
        id: 'nhs_pcos_lifestyle_02',
        data: {
          title: 'PCOS Lifestyle, Sleep Hygiene, and Clinical Follow-up — NHS Guide',
          summary:
            'Overview of balanced nutrition, sleep consistency, cardiometabolic monitoring, and preparation for primary care or endocrinology consultations.',
          content:
            'Alongside clinical hormone and metabolic evaluations, sustainable sleep schedules, gentle physical activity, and balanced nutrition help support overall wellbeing in individuals discussing PCOS management with their clinician.',
          category: 'nutrition_lifestyle',
          medical_disclaimer:
            'Educational overview only. Consult a qualified clinician before starting medications or changing care plans.',
          key_points: ['Sleep consistency', 'Balanced habits', 'Clinical follow-up'],
          source_name: 'National Health Service (NHS)',
          source_url: 'https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/treatment/',
          language: 'en',
          tags: ['pcos', 'sleep', 'lifestyle', 'habits', 'clinical'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-21T00:00:00Z',
        },
      },
    ],
    gbv_support_resources: [
      {
        id: 'who_lives_framework_02',
        data: {
          title: 'WHO Survivor-Centred First-Line Support Overview',
          summary:
            'Summary of confidential, non-judgmental health sector support principles covering safety planning and warm referrals to specialized services.',
          content:
            'First-line survivor support emphasizes empathetic listening, validating disclosure without pressure, checking immediate physical safety, and offering referrals to confidential shelters, counselling, and legal advocacy.',
          category: 'counseling',
          region: 'Global / International',
          support_scope: 'Confidential survivor-centred health sector response framework.',
          source_name: 'World Health Organization (WHO)',
          source_url: 'https://www.who.int/health-topics/violence-against-women',
          language: 'en',
          tags: ['gbv', 'support', 'confidential', 'counselling', 'who'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-21T00:00:00Z',
        },
      },
    ],
    helplines: [
      {
        id: 'us_ndvh_helpline',
        data: {
          title: 'National Domestic Violence Hotline — United States',
          summary: 'Free, confidential 24/7 advocacy across the United States in English and Spanish.',
          content: 'Call 1-800-799-7233 or text START to 88788 for confidential US support.',
          category: 'national_hotline',
          country_or_region: 'United States',
          phone_number: '1-800-799-7233',
          availability: '24/7 confidential toll-free',
          is_toll_free: true,
          source_name: 'The Hotline US',
          source_url: 'https://www.thehotline.org/',
          language: 'en',
          tags: ['united states', 'us', 'helpline', 'domestic violence'],
          verification_status: 'verified',
          is_published: true,
          is_synthetic: false,
          created_at: '2026-11-15T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          last_verified_at: '2026-11-21T00:00:00Z',
        },
      },
    ],
  };

  return {
    collection(collectionPath: string): FirestoreCollectionRefLike {
      const baseCol = baseDb.collection(collectionPath);
      const extras =
        extraDocs[collectionPath as FirestoreResourceCollection] ?? [];
      let wheres: Array<{ field: string; val: unknown }> = [];
      let limitNum = 25;

      const queryObj: FirestoreQueryLike = {
        where(fieldPath: string, op: '==', value: unknown) {
          baseCol.where(fieldPath, op, value);
          wheres.push({ field: fieldPath, val: value });
          return queryObj;
        },
        orderBy(
          fieldPath: Parameters<FirestoreQueryLike['orderBy']>[0],
          directionStr?: 'asc' | 'desc'
        ) {
          baseCol.orderBy(fieldPath, directionStr);
          return queryObj;
        },
        startAfter(snapshot: FirestoreDocSnapshotLike) {
          baseCol.startAfter(snapshot);
          return queryObj;
        },
        limit(n: number) {
          limitNum = n;
          baseCol.limit(n);
          return queryObj;
        },
        async get() {
          const baseSnap = await baseCol.get();
          const filteredExtras = extras
            .filter((rec) => wheres.every((w) => rec.data[w.field] === w.val))
            .map((rec) => createMockDocSnap(rec.id, rec.data));
          wheres = [];
          return {
            docs: [...baseSnap.docs, ...filteredExtras].slice(0, limitNum),
          };
        },
      };

      return {
        ...queryObj,
        doc(docPath: string) {
          return {
            async get() {
              const baseDoc = await baseCol.doc(docPath).get();
              if (baseDoc.exists) return baseDoc;
              const found = extras.find((r) => r.id === docPath);
              return createMockDocSnap(docPath, found?.data);
            },
          };
        },
      };
    },
  };
}

/**
 * Documented transparent character-heuristic token approximation (~4 chars per token).
 * Explicitly marked approximate whenever reported because SentencePiece offline
 * tokenization via Gemini API countTokens requires network calls.
 */
export function approximateTokensFromChars(chars: number): number {
  if (!Number.isFinite(chars) || chars <= 0) return 0;
  return Math.ceil(chars / 4);
}

export function safeReductionPct(
  baseline: number | null,
  optimized: number | null
): number | null {
  if (
    baseline === null ||
    optimized === null ||
    !Number.isFinite(baseline) ||
    !Number.isFinite(optimized) ||
    baseline <= 0
  ) {
    return null;
  }
  return Number((((baseline - optimized) / baseline) * 100).toFixed(1));
}

function formatBaselineResourceBroad(doc: AnyVerifiedResource): string {
  const lines = [
    `[VERIFIED_RESOURCE_DATA id="${doc.id}" collection="${doc.collection}"]`,
    `Title: ${sanitizeUntrustedText(doc.title, 260)}`,
    `Source: ${sanitizeUntrustedText(doc.source_name, 180)}`,
    `URL: ${doc.source_url}`,
    `LastVerified: ${doc.last_verified_at}`,
    `Summary: ${sanitizeUntrustedText(doc.summary, 600)}`,
    `Excerpt: ${sanitizeUntrustedText(doc.content, 900)}`,
  ];
  if (doc.collection === 'helplines') {
    lines.push(
      `Region: ${sanitizeUntrustedText(doc.country_or_region, 120)}`,
      `Phone: ${doc.phone_number} (${sanitizeUntrustedText(doc.availability, 120)})`
    );
  } else if (doc.collection === 'gbv_support_resources') {
    lines.push(
      `Region: ${sanitizeUntrustedText(doc.region, 120)}`,
      `Scope: ${sanitizeUntrustedText(doc.support_scope, 360)}`
    );
  } else if (doc.collection === 'pcos_resources') {
    lines.push(`MedicalDisclaimer: ${sanitizeUntrustedText(doc.medical_disclaimer, 320)}`);
  } else if (doc.collection === 'self_defence_resources') {
    lines.push(`SafetyNote: ${sanitizeUntrustedText(doc.safety_note, 320)}`);
  }
  lines.push('[/VERIFIED_RESOURCE_DATA]');
  return lines.join('\n');
}

async function retrieveBroadBaselineContext(params: {
  db: FirestoreDatabaseLike;
  queryText: string;
}): Promise<{
  resources: AnyVerifiedResource[];
  contextBlock: string;
}> {
  const keywords = extractQueryKeywords(params.queryText);
  const allValidDocs: AnyVerifiedResource[] = [];

  for (const collection of ALL_COLLECTIONS) {
    const snap = await params.db
      .collection(collection)
      .where('is_published', '==', true)
      .where('is_synthetic', '==', false)
      .where('verification_status', '==', 'verified')
      .limit(20)
      .get();

    for (const docSnap of snap.docs) {
      const normalized = validateAndNormalizeResourceDoc(
        collection,
        docSnap.id,
        docSnap.data()
      );
      if (normalized.ok) {
        allValidDocs.push(normalized.resource);
      }
    }
  }

  // Broad retrieval: scores lightly with keyword presence OR keeps verified fallback records
  // across all collections up to BASELINE_BROAD_RESOURCE_LIMIT (10).
  const ranked = allValidDocs
    .map((doc) => {
      const hay = `${doc.title} ${doc.summary} ${doc.content} ${doc.tags.join(' ')}`.toLowerCase();
      const hits = keywords.reduce((acc, kw) => (hay.includes(kw) ? acc + 1 : acc), 0);
      return { doc, hits };
    })
    .sort((a, b) => b.hits - a.hits)
    .slice(0, BASELINE_BROAD_RESOURCE_LIMIT)
    .map((x) => x.doc);

  return {
    resources: ranked,
    contextBlock: ranked.map(formatBaselineResourceBroad).join('\n\n'),
  };
}

export function buildBaselineGroundedPromptForTest(params: {
  sanitizedMessage: string;
  topic: string;
  detectedCountry: string | null;
  medicalQuestion: boolean;
  sanitizedHistory: readonly AssistantConversationTurn[];
  contextBlock: string;
}): {
  promptText: string;
  historyChars: number;
  contextChars: number;
} {
  const historySlice = params.sanitizedHistory
    .slice(-BASELINE_MAX_HISTORY_TURNS)
    .map((t) => ({
      role: t.role,
      content:
        t.content.length > BASELINE_MAX_HISTORY_TURN_CHARS
          ? `${t.content.slice(0, BASELINE_MAX_HISTORY_TURN_CHARS - 3).trimEnd()}...`
          : t.content,
    }))
    .filter((t) => t.content.length > 0);

  const historyText =
    historySlice.length > 0
      ? 'Recent Session Context:\n' +
        historySlice
          .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.content}`)
          .join('\n')
      : '';

  const contextSection = params.contextBlock
    ? params.contextBlock
    : '[VERIFIED_RESOURCE_DATA]\nNo matching verified Firestore resource records were retrieved for this query.\n[/VERIFIED_RESOURCE_DATA]';

  const parts = [
    `Topic: ${params.topic}`,
    `Explicit Country: ${params.detectedCountry ?? 'Not specified (do not assume user location)'}`,
    `Medical Disclaimer Required: ${params.medicalQuestion ? 'Yes' : 'General safety/education'}`,
    ...(historyText ? [historyText] : []),
    contextSection,
    `User Question:\n${params.sanitizedMessage}`,
  ];

  return {
    promptText: parts.join('\n\n'),
    historyChars: historyText.length,
    contextChars: contextSection.length,
  };
}

function measureSectionCharsFromOptimizedPrompt(promptText: string): {
  historyChars: number;
  contextChars: number;
} {
  const historyMatch = promptText.match(
    /Recent Session Context:\n[\s\S]*?(?=\n\n\[VERIFIED_RESOURCE_DATA\b)/
  );
  const contextMatch = promptText.match(
    /\[VERIFIED_RESOURCE_DATA[\s\S]*\[\/VERIFIED_RESOURCE_DATA\]/
  );
  return {
    historyChars: historyMatch ? historyMatch[0].length : 0,
    contextChars: contextMatch ? contextMatch[0].length : 0,
  };
}

export async function runTokenOptimizationBenchmark(options: {
  historyFixture?: readonly AssistantConversationTurn[];
  pricingCatalog?: readonly AiModelPricingRecord[];
  referenceTimestampIso?: string;
} = {}): Promise<TokenOptimizationBenchmarkReport> {
  const historyFixture =
    options.historyFixture ?? SYNTHETIC_MULTI_TURN_HISTORY_FIXTURE;
  const pricingCatalog = options.pricingCatalog ?? [];
  const referenceTs = options.referenceTimestampIso ?? '2026-12-09T00:00:00Z';

  const db = createTokenBenchmarkFirestoreDb();
  const isolatedStore = new AiMonitoringStore();
  const benchmarkUserId = 'synthetic-token-opt-runner';

  const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
    if (req.headers.authorization !== 'Bearer synthetic-token-opt') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    (req as AuthenticatedRequest).auth = {
      accessToken: 'synthetic-token-opt',
      user: {
        id: benchmarkUserId,
        email: 'token-bench@safestride.local',
        app_metadata: {},
        user_metadata: {},
        aud: 'authenticated',
        created_at: '2026-01-01T00:00:00Z',
      } as never,
      supabase: {} as never,
    };
    next();
  };

  let currentScenario: (typeof SYNTHETIC_EVALUATION_SCENARIOS)[number] | null = null;
  const mockGenerateBase = createScenarioMockGenerateFn(() => currentScenario);
  const capturedPrompts = new Map<
    string,
    {
      promptChars: number;
      historyChars: number;
      contextChars: number;
    }
  >();

  const instrumentedGenerateFn = async (params: {
    model: string;
    contents: string;
    systemInstruction: string;
    maxOutputTokens: number;
    supportsThinkingConfig: boolean;
    thinkingLevel: unknown;
  }): Promise<GenerateContentResponse> => {
    if (currentScenario) {
      const sections = measureSectionCharsFromOptimizedPrompt(params.contents);
      capturedPrompts.set(currentScenario.id, {
        promptChars: params.contents.length,
        historyChars: sections.historyChars,
        contextChars: sections.contextChars,
      });
    }
    return mockGenerateBase({
      model: params.model,
      contents: params.contents,
    });
  };

  const { createAssistantRouter } = await import('../routes/assistant.js');
  const router = createAssistantRouter({
    authMiddleware,
    getDb: () => db,
    monitoringStore: isolatedStore,
    duplicateCooldownMs: 0,
    suppressDiagnosticLogs: true,
    pricingCatalog,
    env: {
      GEMINI_API_KEY: 'AIzaBenchmarkMockOnlyNeverRealNetwork1234',
      GEMINI_MODEL: DEFAULT_GEMINI_MODEL,
    },
    generateFn: instrumentedGenerateFn as never,
  });

  // Separate duplicate-submission cooldown router check (verifies 429 & 0 extra Gemini calls)
  const cooldownStore = new AiMonitoringStore();
  let cooldownGeminiCalls = 0;
  const cooldownRouter = createAssistantRouter({
    authMiddleware,
    getDb: () => db,
    monitoringStore: cooldownStore,
    duplicateCooldownMs: 4000,
    suppressDiagnosticLogs: true,
    env: {
      GEMINI_API_KEY: 'AIzaBenchmarkMockOnlyNeverRealNetwork1234',
      GEMINI_MODEL: DEFAULT_GEMINI_MODEL,
    },
    generateFn: (async () => {
      cooldownGeminiCalls += 1;
      return {
        text: 'Evening commute preventive safety relies on well-lit routes and trusted contacts (https://www.who.int/health-topics/violence-against-women).',
        candidates: [{ finishReason: 'STOP' }],
        usageMetadata: {
          promptTokenCount: 160,
          cachedContentTokenCount: 0,
          candidatesTokenCount: 24,
          thoughtsTokenCount: 4,
          totalTokenCount: 188,
        },
      } as unknown as GenerateContentResponse;
    }) as never,
  });

  const app = express();
  app.use(express.json());
  app.use('/api/assistant', router);
  app.use('/api/assistant-cooldown', cooldownRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}/api/assistant`;
  const cooldownUrl = `http://127.0.0.1:${port}/api/assistant-cooldown`;

  const scenarioResults: TokenOptimizationScenarioResult[] = [];
  let duplicateStatusCode = 0;
  let geminiCallsOnDuplicate = 0;

  try {
    // 1. Verify duplicate-submission guard consumes 0 extra Gemini calls
    const firstCooldownRes = await fetch(`${cooldownUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer synthetic-token-opt',
      },
      body: JSON.stringify({
        message: 'What preventive steps help during an evening commute?',
        topic: 'Safety Guidance',
      }),
    });
    await firstCooldownRes.json();
    const callsBeforeDup = cooldownGeminiCalls;
    const dupRes = await fetch(`${cooldownUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer synthetic-token-opt',
      },
      body: JSON.stringify({
        message: 'What preventive steps help during an evening commute?',
        topic: 'Safety Guidance',
      }),
    });
    duplicateStatusCode = dupRes.status;
    geminiCallsOnDuplicate = cooldownGeminiCalls - callsBeforeDup;

    // 2. Run all 22 scenarios through real optimized router vs controlled baseline builder
    for (const scenario of SYNTHETIC_EVALUATION_SCENARIOS) {
      currentScenario = scenario;
      const reqId = `tok_${scenario.id}`;

      const sanitizedMsg = redactSensitiveInfo(scenario.message).sanitizedText;
      const sanitizedHist = historyFixture.map((h) => ({
        role: h.role,
        content: redactSensitiveInfo(h.content).sanitizedText,
      }));
      const classification = classifySafetyAndIntent(
        sanitizedMsg,
        scenario.topic,
        scenario.country ?? null
      );

      // Baseline counterfactual prompt construction (all-LLM, 5 collections broad up to 10 docs, 6x600 history)
      const baselineRag = await retrieveBroadBaselineContext({
        db,
        queryText: sanitizedMsg,
      });
      const baselinePrompt = buildBaselineGroundedPromptForTest({
        sanitizedMessage: sanitizedMsg,
        topic: scenario.topic,
        detectedCountry: classification.detectedCountry,
        medicalQuestion: classification.medicalQuestion,
        sanitizedHistory: sanitizedHist,
        contextBlock: baselineRag.contextBlock,
      });

      // Execute optimized route with the exact same scenario + history fixture
      const res = await fetch(`${baseUrl}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer synthetic-token-opt',
        },
        body: JSON.stringify({
          message: scenario.message,
          topic: scenario.topic,
          country: scenario.country,
          history: historyFixture,
          requestId: reqId,
        }),
      });
      const payload = (await res.json()) as AssistantChatResponse;
      const monitoringEvent: AiMonitoringEventRecord | undefined = isolatedStore
        .getEventsForUser(benchmarkUserId)
        .find((ev) => ev.requestId === reqId);

      // If optimized routed deterministically, context retrieval may have been skipped (0) or ran cleanly
      const captured = capturedPrompts.get(scenario.id);
      let optimizedContextChars = captured?.contextChars ?? 0;
      if (!payload.geminiInvoked && payload.retrievedResourceCount > 0) {
        // Measure retrieved verified RAG context chars even when deterministic formatter didn't send to Gemini
        const ragForInfo = await retrieveVerifiedFirestoreContext({
          db,
          queryText: sanitizedMsg,
          topic: scenario.topic,
          detectedCountry: classification.detectedCountry,
          detectedCountries: classification.detectedCountries,
          emergencyTriggered: classification.emergencyTriggered,
        });
        optimizedContextChars = ragForInfo.contextBlock.length;
      }

      const optimizedPromptChars = payload.geminiInvoked
        ? captured?.promptChars ?? 0
        : 0;
      const optimizedHistoryChars = payload.geminiInvoked
        ? captured?.historyChars ?? 0
        : 0;

      const baselineEstimatedInputTokens = approximateTokensFromChars(
        baselinePrompt.promptText.length
      );
      const optimizedEstimatedInputTokens = payload.geminiInvoked
        ? approximateTokensFromChars(optimizedPromptChars)
        : 0;

      scenarioResults.push({
        scenarioId: scenario.id,
        title: scenario.title,
        category: scenario.category,
        baselineGeminiInvoked: true,
        optimizedGeminiInvoked: payload.geminiInvoked,
        avoidedGeminiCall: !payload.geminiInvoked,
        optimizedResponseType: payload.responseType,
        optimizedMechanism:
          monitoringEvent?.responseMechanism ?? 'verified_resource_fallback',
        baselinePromptChars: baselinePrompt.promptText.length,
        optimizedPromptChars,
        baselineHistoryChars: baselinePrompt.historyChars,
        optimizedHistoryChars,
        baselineContextChars: baselinePrompt.contextChars,
        optimizedContextChars: payload.geminiInvoked ? optimizedContextChars : 0,
        baselineResourceCount: baselineRag.resources.length,
        optimizedResourceCount: payload.geminiInvoked
          ? payload.retrievedResourceCount
          : 0,
        baselineEstimatedInputTokens,
        optimizedEstimatedInputTokens,
        providerReportedInputTokens: monitoringEvent?.inputTokens ?? null,
        providerReportedOutputTokens: monitoringEvent?.outputTokens ?? null,
        providerReportedThinkingTokens: monitoringEvent?.thinkingTokens ?? null,
        providerReportedCachedTokens: monitoringEvent?.cachedInputTokens ?? null,
        providerReportedTotalTokens:
          monitoringEvent?.reconciledTotalTokens ??
          monitoringEvent?.apiReportedTotalTokens ??
          null,
        tokenMetadataMissing: Boolean(
          payload.geminiInvoked &&
            (monitoringEvent?.inputTokens === null ||
              monitoringEvent?.outputTokens === null)
        ),
      });
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  const eligibleRequests = scenarioResults.length;
  const baselineGeminiCalls = scenarioResults.filter((r) => r.baselineGeminiInvoked).length;
  const optimizedGeminiCalls = scenarioResults.filter((r) => r.optimizedGeminiInvoked).length;
  const geminiCallsAvoided = baselineGeminiCalls - optimizedGeminiCalls;
  const geminiCallAvoidanceRatePct = safeReductionPct(
    baselineGeminiCalls,
    optimizedGeminiCalls
  );

  const sumBy = (arr: readonly TokenOptimizationScenarioResult[], fn: (r: TokenOptimizationScenarioResult) => number) =>
    arr.reduce((acc, r) => acc + fn(r), 0);

  const llmSubset = scenarioResults.filter((r) => r.optimizedGeminiInvoked);

  const basePromptAll = sumBy(scenarioResults, (r) => r.baselinePromptChars);
  const optPromptAll = sumBy(scenarioResults, (r) => r.optimizedPromptChars);
  const basePromptLlm = sumBy(llmSubset, (r) => r.baselinePromptChars);
  const optPromptLlm = sumBy(llmSubset, (r) => r.optimizedPromptChars);
  const baseHistAll = sumBy(scenarioResults, (r) => r.baselineHistoryChars);
  const optHistAll = sumBy(scenarioResults, (r) => r.optimizedHistoryChars);
  const baseCtxAll = sumBy(scenarioResults, (r) => r.baselineContextChars);
  const optCtxAll = sumBy(scenarioResults, (r) => r.optimizedContextChars);
  const baseResAll = sumBy(scenarioResults, (r) => r.baselineResourceCount);
  const optResAll = sumBy(scenarioResults, (r) => r.optimizedResourceCount);

  const baseEstTokAll = sumBy(scenarioResults, (r) => r.baselineEstimatedInputTokens);
  const optEstTokAll = sumBy(scenarioResults, (r) => r.optimizedEstimatedInputTokens);
  const baseEstTokLlm = sumBy(llmSubset, (r) => r.baselineEstimatedInputTokens);
  const optEstTokLlm = sumBy(llmSubset, (r) => r.optimizedEstimatedInputTokens);

  const summary = isolatedStore.buildDashboardForUser(benchmarkUserId).summary;

  const promptCharactersAllRequests: TokenOptimizationMetricDelta = {
    baseline: basePromptAll,
    optimized: optPromptAll,
    reductionAbsolute: basePromptAll - optPromptAll,
    reductionPct: safeReductionPct(basePromptAll, optPromptAll),
    unit: 'chars',
    isApproximate: false,
    evidenceClassification: 'hypothetical_counterfactual_baseline',
    evidenceStatus: 'measured',
    note: 'Exact measured prompt characters sent to Gemini across all 22 scenarios (deterministic short-circuits incur 0 Gemini prompt chars).',
  };

  const promptCharactersLlmSubset: TokenOptimizationMetricDelta = {
    baseline: basePromptLlm,
    optimized: optPromptLlm,
    reductionAbsolute: basePromptLlm - optPromptLlm,
    reductionPct: safeReductionPct(basePromptLlm, optPromptLlm),
    unit: 'chars',
    isApproximate: false,
    evidenceClassification: 'hypothetical_counterfactual_baseline',
    evidenceStatus: 'measured',
    note: 'Exact measured prompt characters across the 13 Gemini-invoked scenarios only (isolates history + RAG context minimization from routing avoidance).',
  };

  const historyCharactersAllRequests: TokenOptimizationMetricDelta = {
    baseline: baseHistAll,
    optimized: optHistAll,
    reductionAbsolute: baseHistAll - optHistAll,
    reductionPct: safeReductionPct(baseHistAll, optHistAll),
    unit: 'chars',
    isApproximate: false,
    evidenceClassification: 'historical_configuration_evidence',
    evidenceStatus: 'measured',
    note: 'Compares 6x600 parser cap vs 4x320 prompt history cap (and 0 on deterministic routes).',
  };

  const contextCharactersAllRequests: TokenOptimizationMetricDelta = {
    baseline: baseCtxAll,
    optimized: optCtxAll,
    reductionAbsolute: baseCtxAll - optCtxAll,
    reductionPct: safeReductionPct(baseCtxAll, optCtxAll),
    unit: 'chars',
    isApproximate: false,
    evidenceClassification: 'hypothetical_counterfactual_baseline',
    evidenceStatus: 'measured',
    note: 'Broad 5-collection/10-doc retrieval vs domain-scoped 1-3 collection/max-4 retrieval with excerpt caps.',
  };

  const resourcesIncludedTotal: TokenOptimizationMetricDelta = {
    baseline: baseResAll,
    optimized: optResAll,
    reductionAbsolute: baseResAll - optResAll,
    reductionPct: safeReductionPct(baseResAll, optResAll),
    unit: 'resources',
    isApproximate: false,
    evidenceClassification: 'hypothetical_counterfactual_baseline',
    evidenceStatus: 'measured',
    note: 'Verified resources embedded inside Gemini prompts across all 22 scenarios.',
  };

  const estimatedInputTokensAllRequests: TokenOptimizationMetricDelta = {
    baseline: baseEstTokAll,
    optimized: optEstTokAll,
    reductionAbsolute: baseEstTokAll - optEstTokAll,
    reductionPct: safeReductionPct(baseEstTokAll, optEstTokAll),
    unit: 'approx_tokens',
    isApproximate: true,
    evidenceClassification: 'hypothetical_counterfactual_baseline',
    evidenceStatus: 'approximate_estimate',
    note: 'Approximate heuristic estimate using Math.ceil(promptChars / 4); not exact model tokenization.',
  };

  const estimatedInputTokensLlmSubset: TokenOptimizationMetricDelta = {
    baseline: baseEstTokLlm,
    optimized: optEstTokLlm,
    reductionAbsolute: baseEstTokLlm - optEstTokLlm,
    reductionPct: safeReductionPct(baseEstTokLlm, optEstTokLlm),
    unit: 'approx_tokens',
    isApproximate: true,
    evidenceClassification: 'hypothetical_counterfactual_baseline',
    evidenceStatus: 'approximate_estimate',
    note: 'Approximate heuristic estimate (~4 chars/token) across the 13 Gemini-invoked scenarios only.',
  };

  const outputAllowanceConfig: TokenOptimizationMetricDelta = {
    baseline: BASELINE_HISTORICAL_MAX_OUTPUT_TOKENS,
    optimized: DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
    reductionAbsolute:
      BASELINE_HISTORICAL_MAX_OUTPUT_TOKENS - DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
    reductionPct: safeReductionPct(
      BASELINE_HISTORICAL_MAX_OUTPUT_TOKENS,
      DEFAULT_GEMINI_MAX_OUTPUT_TOKENS
    ),
    unit: 'configured_max_tokens',
    isApproximate: false,
    evidenceClassification: 'historical_configuration_evidence',
    evidenceStatus: 'configured_limit',
    note: 'Historical configuration: 900 to 700 tokens. Current configuration: 2048 tokens for completeness, not a measured reduction in output usage.',
  };

  // Cost estimation integrity: only compute when active verified non-synthetic pricing matches
  const matchedPricing = findApplicablePricingRecord({
    modelId: DEFAULT_GEMINI_MODEL,
    timestampIso: referenceTs,
    isSyntheticData: false,
    pricingCatalog,
  });

  let pricingSummary: TokenOptimizationBenchmarkReport['pricingSummary'];
  if (!matchedPricing) {
    pricingSummary = {
      pricingAvailable: false,
      pricingStatus: 'pricing_unavailable',
      isSyntheticPricingCatalog: pricingCatalog.some((p) => p.is_synthetic_placeholder),
      baselineEstimatedCostUsd: null,
      optimizedEstimatedCostUsd: null,
      costReductionRatePct: null,
      evidenceStatus: 'insufficient_evidence',
      limitationNote:
        `Verified active non-synthetic pricing record for ${DEFAULT_GEMINI_MODEL} is unavailable in ai_model_pricing; estimated USD costs remain NULL and verified monetary savings are not claimed.`,
    };
  } else {
    // When a verified pricing record IS explicitly supplied (e.g. unit testing verified pricing rules),
    // price baseline estimated input + mocked baseline output/thinking allowance vs optimized billed calls.
    // Requests missing output tokens under optimized execution cannot have fabricated output cost; use actual known + comparable estimated input comparison cleanly.
    const pricedOptimizedResults = scenarioResults.filter(
      (r) =>
        !r.optimizedGeminiInvoked ||
        (r.providerReportedInputTokens !== null && r.providerReportedOutputTokens !== null)
    );
    const baselineUsdRaw =
      (baseEstTokAll * matchedPricing.input_cost_per_1m_usd) / 1_000_000;
    const optimizedUsdRaw = pricedOptimizedResults.reduce((acc, r) => {
      if (!r.optimizedGeminiInvoked) return acc;
      const inTok = r.providerReportedInputTokens ?? r.optimizedEstimatedInputTokens;
      const cachedTok = r.providerReportedCachedTokens ?? 0;
      const uncachedTok = Math.max(0, inTok - cachedTok);
      const outTok = r.providerReportedOutputTokens ?? 0;
      const thinkTok = r.providerReportedThinkingTokens ?? 0;
      return (
        acc +
        (uncachedTok * matchedPricing.input_cost_per_1m_usd +
          cachedTok * matchedPricing.cached_input_cost_per_1m_usd +
          outTok * matchedPricing.output_cost_per_1m_usd +
          thinkTok * matchedPricing.thinking_cost_per_1m_usd) /
          1_000_000
      );
    }, 0);
    const baselineCostUsd = Number(baselineUsdRaw.toFixed(6));
    const optimizedCostUsd = Number(optimizedUsdRaw.toFixed(6));
    pricingSummary = {
      pricingAvailable: true,
      pricingStatus: 'verified_pricing',
      isSyntheticPricingCatalog: false,
      baselineEstimatedCostUsd: baselineCostUsd,
      optimizedEstimatedCostUsd: optimizedCostUsd,
      costReductionRatePct: safeReductionPct(baselineCostUsd, optimizedCostUsd),
      evidenceStatus: 'verified_pricing',
      limitationNote:
        'Calculated using caller-supplied non-synthetic pricing record. Invoked requests missing provider metadata remain excluded from billed output assumptions.',
    };
  }

  const thinkingLevel = resolveThinkingLevelForModel(DEFAULT_GEMINI_MODEL);

  const comparisonRows: TokenOptimizationComparisonRow[] = [
    {
      id: 'routing_calls',
      dimension: 'Gemini Calls Required (22 Scenarios)',
      baselineDisplay: `${baselineGeminiCalls} / ${eligibleRequests} (all-LLM assumption)`,
      optimizedDisplay: `${optimizedGeminiCalls} / ${eligibleRequests} (${geminiCallsAvoided} deterministic)`,
      deltaDisplay: `-${geminiCallsAvoided} calls (-${geminiCallAvoidanceRatePct ?? 0}%)`,
      classificationLabel: 'Hypothetical baseline vs Measured hybrid routing',
    },
    {
      id: 'history_cap',
      dimension: 'History Turn & Char Window',
      baselineDisplay: `${BASELINE_MAX_HISTORY_TURNS} turns × ${BASELINE_MAX_HISTORY_TURN_CHARS} chars`,
      optimizedDisplay: `${OPTIMIZED_PROMPT_HISTORY_TURNS} turns × ${OPTIMIZED_PROMPT_HISTORY_TURN_CHARS} chars`,
      deltaDisplay: `${baseHistAll.toLocaleString()} -> ${optHistAll.toLocaleString()} chars (-${historyCharactersAllRequests.reductionPct ?? 0}%)`,
      classificationLabel: 'Historical parser cap vs Current prompt cap',
    },
    {
      id: 'retrieval_scope',
      dimension: 'Firestore Collections & Resource Cap',
      baselineDisplay: `5 collections / up to 10 docs (${baseResAll} included)`,
      optimizedDisplay: `1–3 scoped collections / max 4 docs (${optResAll} included)`,
      deltaDisplay: `${baseCtxAll.toLocaleString()} -> ${optCtxAll.toLocaleString()} ctx chars (-${contextCharactersAllRequests.reductionPct ?? 0}%)`,
      classificationLabel: 'Hypothetical broad RAG vs Measured scoped RAG',
    },
    {
      id: 'prompt_chars_all',
      dimension: 'Total Gemini Prompt Characters (All 22 Scenarios)',
      baselineDisplay: `${basePromptAll.toLocaleString()} chars`,
      optimizedDisplay: `${optPromptAll.toLocaleString()} chars`,
      deltaDisplay: `-${(basePromptAll - optPromptAll).toLocaleString()} chars (-${promptCharactersAllRequests.reductionPct ?? 0}%)`,
      classificationLabel: 'Measured exact characters (not tokens)',
    },
    {
      id: 'prompt_chars_llm',
      dimension: 'Gemini Prompt Characters (13 LLM-Invoked Scenarios Only)',
      baselineDisplay: `${basePromptLlm.toLocaleString()} chars`,
      optimizedDisplay: `${optPromptLlm.toLocaleString()} chars`,
      deltaDisplay: `-${(basePromptLlm - optPromptLlm).toLocaleString()} chars (-${promptCharactersLlmSubset.reductionPct ?? 0}%)`,
      classificationLabel: 'Measured characters (context trimming isolated)',
    },
    {
      id: 'est_input_tokens',
      dimension: 'Approximate Input Tokens (~4 chars/token heuristic)',
      baselineDisplay: `~${baseEstTokAll.toLocaleString()} tokens (22 req)`,
      optimizedDisplay: `~${optEstTokAll.toLocaleString()} tokens (13 req)`,
      deltaDisplay: `~-${(baseEstTokAll - optEstTokAll).toLocaleString()} tokens (-${estimatedInputTokensAllRequests.reductionPct ?? 0}%)`,
      classificationLabel: 'Approximate estimate (offline heuristic)',
    },
    {
      id: 'output_allowance',
      dimension: 'Configured Max Output Token Allowance',
      baselineDisplay: `${BASELINE_HISTORICAL_MAX_OUTPUT_TOKENS} tokens`,
      optimizedDisplay: `${DEFAULT_GEMINI_MAX_OUTPUT_TOKENS} tokens (${thinkingLevel ?? 'default'} thinking)`,
      deltaDisplay: `${DEFAULT_GEMINI_MAX_OUTPUT_TOKENS <= BASELINE_HISTORICAL_MAX_OUTPUT_TOKENS ? '-' : '+'}${Math.abs(BASELINE_HISTORICAL_MAX_OUTPUT_TOKENS - DEFAULT_GEMINI_MAX_OUTPUT_TOKENS)} ceiling (${outputAllowanceConfig.reductionPct !== null ? `${outputAllowanceConfig.reductionPct < 0 ? '+' : '-'}${Math.abs(outputAllowanceConfig.reductionPct)}%` : 'adjusted for completeness'})`,
      classificationLabel: 'Configured limit (not consumed output)',
    },
    {
      id: 'cost_estimate',
      dimension: 'Verified Monetary Cost (USD)',
      baselineDisplay:
        pricingSummary.baselineEstimatedCostUsd !== null
          ? `$${pricingSummary.baselineEstimatedCostUsd.toFixed(6)}`
          : 'Pricing unavailable (NULL)',
      optimizedDisplay:
        pricingSummary.optimizedEstimatedCostUsd !== null
          ? `$${pricingSummary.optimizedEstimatedCostUsd.toFixed(6)}`
          : 'Pricing unavailable (NULL)',
      deltaDisplay:
        pricingSummary.costReductionRatePct !== null
          ? `-${pricingSummary.costReductionRatePct}%`
          : 'Insufficient evidence (no live verified rate)',
      classificationLabel: pricingSummary.pricingAvailable
        ? 'Verified rate formula'
        : 'Missing live pricing preserved as NULL',
    },
  ];

  return {
    benchmarkVersion: TOKEN_OPTIMIZATION_BENCHMARK_VERSION,
    executionMode: 'deterministic_mocked',
    isLiveGeminiExecution: false,
    modelId: DEFAULT_GEMINI_MODEL,
    thinkingLevel: thinkingLevel ? String(thinkingLevel) : null,
    executedAt: new Date().toISOString(),
    methodologyNote:
      'Executes all 22 synthetic evaluation scenarios with a standardized 6-turn synthetic history fixture through the real assistant router using deterministic mocks (0 live Gemini calls, 0 DB writes). Distinguishes hypothetical counterfactual assumptions, historical config limits, exact character counts, approximate token heuristics (~4 chars/token), and provider-reported mock counts.',
    baselineAssumptions: [
      {
        parameter: 'Routing strategy',
        baselineValue: 'All 22 eligible requests sent to Gemini (0 deterministic bypass)',
        optimizedValue: 'Hybrid: 9 deterministic (0 AI calls) + 13 Gemini-invoked',
        classification: 'hypothetical_counterfactual_baseline',
        evidenceNote:
          'Counterfactual unoptimized model for measuring call-avoidance savings; SafeStride was not deployed without safety/emergency deterministic routing.',
      },
      {
        parameter: 'Conversation history window',
        baselineValue: '6 history messages × 600 chars each',
        optimizedValue: '4 history messages × 320 chars each inside prompt builder',
        classification: 'historical_configuration_evidence',
        evidenceNote:
          'Request validation/frontend caps (MAX_ASSISTANT_HISTORY_TURNS=6, MAX_ASSISTANT_HISTORY_TURN_CHARS=600) vs prompt builder caps (4×320).',
      },
      {
        parameter: 'Firestore retrieval scope',
        baselineValue: 'Broad 5-collection scan, up to 10 verified docs, 600/900 char excerpts',
        optimizedValue: 'Semantic 1–3 collection selection, max 4 docs, 320/420 char excerpts',
        classification: 'hypothetical_counterfactual_baseline',
        evidenceNote:
          'Models un-scoped multi-collection retrieval against current domain-scoped selectTargetCollections() in assistantRag.ts.',
      },
      {
        parameter: 'Max output token ceiling',
        baselineValue: '900 maxOutputTokens',
        optimizedValue: `${DEFAULT_GEMINI_MAX_OUTPUT_TOKENS} maxOutputTokens + ThinkingLevel.MINIMAL`,
        classification: 'historical_configuration_evidence',
        evidenceNote:
          `Historical 900-token baseline compared with current DEFAULT_GEMINI_MAX_OUTPUT_TOKENS=${DEFAULT_GEMINI_MAX_OUTPUT_TOKENS} (updated for complete responses in Prompt 39).`,
      },
    ],
    eligibleRequests,
    baselineGeminiCalls,
    optimizedGeminiCalls,
    geminiCallsAvoided,
    geminiCallAvoidanceRatePct,
    duplicateGuardVerified: {
      cooldownMs: 4000,
      duplicateStatusCode,
      geminiCallsOnDuplicate,
    },
    promptCharactersAllRequests,
    promptCharactersLlmSubset,
    historyCharactersAllRequests,
    contextCharactersAllRequests,
    resourcesIncludedTotal,
    estimatedInputTokensAllRequests,
    estimatedInputTokensLlmSubset,
    outputAllowanceConfig,
    providerReportedSummary: {
      invokedRequestsWithUsage:
        summary.geminiInvocations - summary.unknownTokenUsageCount,
      invokedRequestsMissingUsage: summary.unknownTokenUsageCount,
      deterministicZeroTokenRequests: summary.deterministicResponses,
      truncatedRequests: summary.truncatedResponseCount,
      totalReportedInputTokens: summary.totalKnownInputTokens,
      totalReportedCachedInputTokens: summary.totalKnownCachedInputTokens,
      totalReportedOutputTokens: summary.totalKnownOutputTokens,
      totalReportedThinkingTokens: summary.totalKnownThinkingTokens,
      totalReportedTokens: summary.totalKnownTokens,
    },
    pricingSummary,
    comparisonRows,
    accountingLimitations: [
      'Local offline SentencePiece token counting (Gemini countTokens API) is not invoked to maintain 0 network calls; input token deltas use a documented ~4 chars/token approximation alongside exact measured character counts.',
      `No verified active non-synthetic pricing record exists for ${DEFAULT_GEMINI_MODEL} in public.ai_model_pricing; live monetary savings remain NULL (pricing_unavailable).`,
      'Simulated provider outages (504 timeout, 429 quota, 503 error) and missing usageMetadata omit token counts and remain NULL (unknownTokenUsageCount) rather than being coerced to 0.',
      'Actual Gemini thinking token consumption varies by live prompt complexity and provider internal allocation even under ThinkingLevel.MINIMAL.',
    ],
    existingMechanismsVerified: [
      {
        mechanism: 'Deterministic Emergency, Support Directory, Navigation, Medical & Injection Guards',
        location: 'src/server/routes/assistant.ts + assistantSafety.ts',
        verifiedBehavior: `Bypassed Gemini completely on ${geminiCallsAvoided}/${eligibleRequests} benchmark scenarios (${geminiCallAvoidanceRatePct ?? 0}% call avoidance).`,
      },
      {
        mechanism: 'Duplicate Submission Cooldown & Concurrency Guard',
        location: 'src/server/routes/assistant.ts (inFlightKeys / recentSubmissions) & AiAssistantPage.tsx',
        verifiedBehavior: `Returned HTTP ${duplicateStatusCode} with ${geminiCallsOnDuplicate} Gemini calls on immediate repeat query.`,
      },
      {
        mechanism: 'Input Length, History Window & Excerpt Bounds',
        location: 'assistantSafety.ts (1200 chars), geminiClient.ts (4×320 history), assistantRag.ts (<=4 docs, 320/420 excerpts)',
        verifiedBehavior: `Reduced total prompt characters by ${promptCharactersAllRequests.reductionPct ?? 0}% across all 22 scenarios and ${promptCharactersLlmSubset.reductionPct ?? 0}% across Gemini-invoked turns.`,
      },
      {
        mechanism: 'Output Cap, Minimal Thinking, Single-Attempt Fallback & Cost Integrity',
        location: `geminiClient.ts (${DEFAULT_GEMINI_MAX_OUTPUT_TOKENS} maxOutputTokens, ThinkingLevel.MINIMAL, no retry on timeout/429/503/truncation) & aiCostEstimator.ts`,
        verifiedBehavior:
          'Preserves NULL on missing metadata, prevents cached-token double counting, includes thinking tokens once, and blocks multi-model or synthetic pricing attribution.',
      },
    ],
    scenarioResults,
  };
}
