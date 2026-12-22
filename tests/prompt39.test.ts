import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express, { type RequestHandler } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthenticatedRequest } from '../src/server/middleware/requireAuth.js';
import {
  DEFAULT_GEMINI_MAX_OUTPUT_TOKENS,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_TIMEOUT_MS,
  resolveGeminiConfig,
  resolveThinkingLevelForModel,
} from '../src/server/lib/geminiClient.js';
import {
  buildModuleSummaries,
  calculateProgressMetrics,
  isValidLearningId,
} from '../src/server/lib/learningValidation.js';
import { loadBundledPreviewCurriculum } from '../src/server/lib/learningPreviewData.js';
import { createLearningRouter } from '../src/server/routes/learning.js';
import {
  sanitizeSavedPromptSearch,
  validateSavedPromptInput,
} from '../src/server/lib/savedPromptsValidation.js';
import { createSavedPromptsRouter } from '../src/server/routes/savedPrompts.js';
import type {
  LearningCatalogResponse,
  LearningModuleDetailResponse,
  LearningProgressRecord,
  LearningProgressResponse,
  SavedPromptRecord,
  SavedPromptsListResponse,
} from '../src/types/safestride.js';

const ROOT = process.cwd();

async function withServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

interface MockSavedPromptRow extends SavedPromptRecord {}

function createMockSupabaseSavedPrompts(store: MockSavedPromptRow[], forceErrorCode?: string) {
  return {
    from(table: string) {
      assert.equal(table, 'saved_prompts');
      const eqFilters: Array<{ col: string; val: unknown }> = [];
      let pendingInsert: Record<string, unknown> | null = null;
      let pendingUpdate: Record<string, unknown> | null = null;
      let isDelete = false;

      const matchRows = () =>
        store.filter((row) =>
          eqFilters.every((f) => (row as unknown as Record<string, unknown>)[f.col] === f.val)
        );

      const builder: Record<string, unknown> = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          eqFilters.push({ col, val });
          return builder;
        },
        order() {
          return builder;
        },
        insert(payload: Record<string, unknown>) {
          pendingInsert = payload;
          return builder;
        },
        update(payload: Record<string, unknown>) {
          pendingUpdate = payload;
          return builder;
        },
        delete() {
          isDelete = true;
          return builder;
        },
        async single() {
          if (forceErrorCode) {
            return { data: null, error: { code: forceErrorCode, message: 'mock err' } };
          }
          if (pendingInsert) {
            const now = new Date().toISOString();
            const row: MockSavedPromptRow = {
              id: `00000000-0000-4000-8000-${String(store.length + 1).padStart(12, '0')}`,
              user_id: String(pendingInsert.user_id),
              title: (pendingInsert.title as string | null) ?? null,
              prompt_text: String(pendingInsert.prompt_text),
              category: (pendingInsert.category as SavedPromptRecord['category']) ?? null,
              created_at: now,
              updated_at: now,
            };
            store.push(row);
            return { data: row, error: null };
          }
          return { data: null, error: { code: 'PGRST116', message: 'not found' } };
        },
        async maybeSingle() {
          if (forceErrorCode) {
            return { data: null, error: { code: forceErrorCode, message: 'mock err' } };
          }
          const matches = matchRows();
          if (pendingUpdate) {
            if (matches.length === 0) return { data: null, error: null };
            const target = matches[0];
            Object.assign(target, pendingUpdate, { updated_at: new Date().toISOString() });
            return { data: { ...target }, error: null };
          }
          if (isDelete) {
            if (matches.length === 0) return { data: null, error: null };
            const target = matches[0];
            const idx = store.findIndex((r) => r.id === target.id);
            if (idx >= 0) store.splice(idx, 1);
            return { data: { id: target.id }, error: null };
          }
          return { data: matches[0] ?? null, error: null };
        },
        then(onFulfilled: (v: { data: MockSavedPromptRow[]; error: unknown }) => unknown) {
          if (forceErrorCode) {
            return Promise.resolve(
              onFulfilled({ data: [], error: { code: forceErrorCode, message: 'mock err' } })
            );
          }
          return Promise.resolve(onFulfilled({ data: [...matchRows()], error: null }));
        },
      };
      return builder;
    },
  };
}

function createMockSupabaseLearning(store: LearningProgressRecord[]) {
  return {
    from(table: string) {
      assert.equal(table, 'learning_progress');
      const eqFilters: Array<{ col: string; val: unknown }> = [];
      let pendingInsert: Record<string, unknown> | null = null;
      let isDelete = false;

      const matchRows = () =>
        store.filter((row) =>
          eqFilters.every((f) => (row as unknown as Record<string, unknown>)[f.col] === f.val)
        );

      const builder: Record<string, unknown> = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          eqFilters.push({ col, val });
          return builder;
        },
        order() {
          return builder;
        },
        insert(payload: Record<string, unknown>) {
          pendingInsert = payload;
          return builder;
        },
        delete() {
          isDelete = true;
          return builder;
        },
        async single() {
          if (pendingInsert) {
            const exists = store.find(
              (r) =>
                r.user_id === pendingInsert!.user_id &&
                r.module_id === pendingInsert!.module_id &&
                r.lesson_id === pendingInsert!.lesson_id
            );
            if (exists) {
              return { data: null, error: { code: '23505', message: 'duplicate key' } };
            }
            const row: LearningProgressRecord = {
              id: `10000000-0000-4000-8000-${String(store.length + 1).padStart(12, '0')}`,
              user_id: String(pendingInsert.user_id),
              module_id: String(pendingInsert.module_id),
              lesson_id: String(pendingInsert.lesson_id),
              completed_at: new Date().toISOString(),
            };
            store.push(row);
            return { data: row, error: null };
          }
          return { data: null, error: { code: 'PGRST116', message: 'not found' } };
        },
        async maybeSingle() {
          const matches = matchRows();
          if (isDelete) {
            if (matches.length === 0) return { data: null, error: null };
            const target = matches[0];
            const idx = store.findIndex((r) => r.id === target.id);
            if (idx >= 0) store.splice(idx, 1);
            return { data: { id: target.id }, error: null };
          }
          return { data: matches[0] ?? null, error: null };
        },
        then(onFulfilled: (v: { data: LearningProgressRecord[]; error: null }) => unknown) {
          return Promise.resolve(onFulfilled({ data: [...matchRows()], error: null }));
        },
      };
      return builder;
    },
  };
}

function makeHeaderAuth(supabaseFactory: () => unknown): RequestHandler {
  return (req: AuthenticatedRequest, res, next) => {
    const userId = req.header('x-test-user-id');
    if (!userId) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    req.auth = {
      user: { id: userId } as never,
      accessToken: 'mock-token',
      supabase: supabaseFactory() as never,
    };
    next();
  };
}

function createFakeFirestore(modules: unknown[], lessons: unknown[]): Firestore {
  return {
    collection(name: string) {
      const filters: Array<{ field: string; val: unknown }> = [];
      const source = name === 'learning_modules' ? modules : lessons;
      const query = {
        where(field: string, _op: string, val: unknown) {
          filters.push({ field, val });
          return query;
        },
        async get() {
          const matched = (source as Array<Record<string, unknown>>).filter((doc) =>
            filters.every((f) => doc[f.field] === f.val)
          );
          return {
            docs: matched.map((doc) => ({
              id: String(doc.id),
              data: () => doc,
            })),
          };
        },
      };
      return query;
    },
  } as unknown as Firestore;
}

test('Prompt 39 §6: Configuration defaults align across Gemini, Overpass, and .env.example', () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(DEFAULT_GEMINI_MAX_OUTPUT_TOKENS, 2048);
  assert.equal(DEFAULT_GEMINI_TIMEOUT_MS, 30000);
  assert.equal(resolveThinkingLevelForModel('gemini-3.5-flash-lite'), 'MINIMAL');

  const cfg = resolveGeminiConfig({});
  assert.equal(cfg.model, 'gemini-3.5-flash-lite');
  assert.equal(cfg.maxOutputTokens, 2048);
  assert.equal(cfg.timeoutMs, 30000);

  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf-8');
  assert.match(envExample, /^GEMINI_MODEL="?gemini-3\.5-flash-lite"?$/m);
  assert.match(envExample, /^GEMINI_MAX_OUTPUT_TOKENS="?2048"?$/m);
  assert.match(envExample, /^GEMINI_TIMEOUT_MS="?30000"?$/m);
  assert.match(envExample, /^OVERPASS_API_URL="?https:\/\/ovp\.dresel\.systems\/api\/interpreter"?$/m);
});

test('Prompt 39 Task A: Light and Dark theme tokens, data-theme sync, and Leaflet dark styles are present', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
  assert.match(indexHtml, /safestride_theme/);
  assert.match(indexHtml, /setAttribute\('data-theme', 'dark'\)/);
  assert.match(indexHtml, /setAttribute\('data-theme', 'light'\)/);

  const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf-8');
  assert.match(css, /--ss-bg:\s*#F5F3FF/i);
  assert.match(css, /--ss-bg:\s*#160F24/i);
  assert.match(css, /--ss-surface:\s*#23183A/i);
  assert.match(css, /--ss-input-bg:/i);
  assert.match(css, /\.dark \.leaflet-tile-pane/);
  assert.match(css, /\.dark \.leaflet-popup-content-wrapper/);

  const themeCtx = fs.readFileSync(path.join(ROOT, 'src/context/ThemeContext.tsx'), 'utf-8');
  assert.match(themeCtx, /root\.dataset\.theme = 'dark'/);
  assert.match(themeCtx, /root\.dataset\.theme = 'light'/);
});

test('Prompt 39 Task B: Saved Prompts validation, CRUD, auth, IDOR isolation, search, and category filter', async () => {
  // Unit validation
  assert.equal(validateSavedPromptInput({ prompt_text: '   ' }).ok, false);
  assert.equal(validateSavedPromptInput({ prompt_text: 'x'.repeat(1201) }).ok, false);
  assert.equal(
    validateSavedPromptInput({ prompt_text: 'Valid', category: 'BadCat' }).ok,
    false
  );
  assert.equal(sanitizeSavedPromptSearch('  PCOS%_\\guide  '), 'PCOSguide');

  const store: MockSavedPromptRow[] = [];
  const app = express();
  app.use(express.json());
  app.use(
    '/api/saved-prompts',
    createSavedPromptsRouter({
      authMiddleware: makeHeaderAuth(() => createMockSupabaseSavedPrompts(store)),
    })
  );

  await withServer(app, async (baseUrl) => {
    // Unauthenticated rejected
    const unauth = await fetch(`${baseUrl}/api/saved-prompts`);
    assert.equal(unauth.status, 401);

    // Create prompt for user A (attempting user_id spoofing ignored!)
    const createRes = await fetch(`${baseUrl}/api/saved-prompts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': 'user-a' },
      body: JSON.stringify({
        user_id: 'user-b-spoofed',
        title: 'PCOS Questions',
        prompt_text: 'What questions should I ask my doctor about PCOS?',
        category: 'PCOS',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { item: SavedPromptRecord };
    assert.equal(created.item.user_id, 'user-a');
    assert.equal(created.item.category, 'PCOS');

    // User B cannot view, edit, or delete User A's prompt (404, no leak)
    const idorList = await fetch(`${baseUrl}/api/saved-prompts`, {
      headers: { 'x-test-user-id': 'user-b' },
    });
    assert.equal(((await idorList.json()) as SavedPromptsListResponse).items.length, 0);

    const idorPatch = await fetch(`${baseUrl}/api/saved-prompts/${created.item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': 'user-b' },
      body: JSON.stringify({ title: 'Hacked' }),
    });
    assert.equal(idorPatch.status, 404);

    const idorDel = await fetch(`${baseUrl}/api/saved-prompts/${created.item.id}`, {
      method: 'DELETE',
      headers: { 'x-test-user-id': 'user-b' },
    });
    assert.equal(idorDel.status, 404);

    // Search + category filtering for User A
    const searchRes = await fetch(
      `${baseUrl}/api/saved-prompts?search=doctor&category=PCOS`,
      { headers: { 'x-test-user-id': 'user-a' } }
    );
    const searchBody = (await searchRes.json()) as SavedPromptsListResponse;
    assert.equal(searchBody.totalCount, 1);

    // Update by owner
    const patchRes = await fetch(`${baseUrl}/api/saved-prompts/${created.item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': 'user-a' },
      body: JSON.stringify({ title: 'Clinic Visit Checklist' }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal(
      ((await patchRes.json()) as { item: SavedPromptRecord }).item.title,
      'Clinic Visit Checklist'
    );

    // Malformed UUID rejected
    const badUuid = await fetch(`${baseUrl}/api/saved-prompts/not-a-uuid`, {
      headers: { 'x-test-user-id': 'user-a' },
    });
    assert.equal(badUuid.status, 400);

    // Delete by owner
    const delRes = await fetch(`${baseUrl}/api/saved-prompts/${created.item.id}`, {
      method: 'DELETE',
      headers: { 'x-test-user-id': 'user-a' },
    });
    assert.equal(delRes.status, 200);
    assert.equal(store.length, 0);
  });

  // Verify Saved Prompts UI does NOT auto-submit to Gemini on reuse
  const assistantUi = fs.readFileSync(
    path.join(ROOT, 'src/features/ai-assistant/AiAssistantPage.tsx'),
    'utf-8'
  );
  const useHandlerMatch = assistantUi.match(
    /const handleUseSavedPrompt = \(promptText: string\) => \{[\s\S]*?\};/
  );
  assert.ok(useHandlerMatch);
  assert.equal(useHandlerMatch[0].includes('submitQuestion'), false);
  assert.equal(useHandlerMatch[0].includes('fetch('), false);
});

test('Prompt 39 Task C: Learning preview fallback, live Firestore filtering, progress calculation (including 0 lessons), duplicate prevention, and user isolation', async () => {
  // 0 published lessons edge case
  const zeroStats = calculateProgressMetrics([], []);
  assert.equal(zeroStats.overall.progressPct, 0);
  assert.equal(zeroStats.overall.totalAvailableLessons, 0);
  assert.equal(zeroStats.continueLearning, null);

  // Bundled preview has 4 modules & 16 honest draft lessons
  const preview = loadBundledPreviewCurriculum();
  assert.equal(preview.modules.length, 4);
  assert.equal(preview.lessons.length, 16);
  assert.ok(preview.modules.every((m) => m.verification_status === 'needs_review'));
  assert.ok(preview.lessons.every((l) => l.human_verified === false));
  assert.equal(isValidLearningId('../evil'), false);
  assert.equal(isValidLearningId('personal-safety-fundamentals'), true);

  // Progress calculation deduplicates repeated completions & excludes orphaned IDs
  const summaries = buildModuleSummaries(preview.modules, preview.lessons);
  const firstMod = summaries[0];
  const dupRecords: LearningProgressRecord[] = [
    {
      id: '1',
      user_id: 'u1',
      module_id: firstMod.id,
      lesson_id: firstMod.lessons[0].id,
      completed_at: '2026-12-22T00:00:00Z',
    },
    {
      id: '2',
      user_id: 'u1',
      module_id: firstMod.id,
      lesson_id: firstMod.lessons[0].id,
      completed_at: '2026-12-22T00:01:00Z',
    },
    {
      id: '3',
      user_id: 'u1',
      module_id: firstMod.id,
      lesson_id: 'orphan-lesson-id',
      completed_at: '2026-12-22T00:02:00Z',
    },
  ];
  const calc = calculateProgressMetrics(summaries, dupRecords);
  assert.equal(calc.overall.completedLessonCount, 1);
  assert.equal(calc.moduleProgress[0].progressPct, 25);
  assert.equal(calc.moduleProgress[0].status, 'in_progress');
  assert.equal(calc.continueLearning?.lessonId, firstMod.lessons[1].id);

  // Express router with bundled preview fallback when Firestore is unavailable
  const progressStore: LearningProgressRecord[] = [];
  const previewApp = express();
  previewApp.use(express.json());
  previewApp.use(
    '/api/learning',
    createLearningRouter({
      getDb: () => null,
      allowBundledPreview: true,
      authMiddleware: makeHeaderAuth(() => createMockSupabaseLearning(progressStore)),
      createProgressWriter: () => createMockSupabaseLearning(progressStore) as unknown as import('@supabase/supabase-js').SupabaseClient,
    })
  );

  await withServer(previewApp, async (baseUrl) => {
    const catRes = await fetch(`${baseUrl}/api/learning/modules`);
    assert.equal(catRes.status, 200);
    const cat = (await catRes.json()) as LearningCatalogResponse;
    assert.equal(cat.source, 'bundled_preview');
    assert.equal(cat.firestoreAvailable, false);
    assert.equal(cat.isPreviewContent, true);
    assert.equal(cat.totalAvailableModules, 4);
    assert.equal(cat.totalAvailableLessons, 16);

    const modRes = await fetch(`${baseUrl}/api/learning/modules/${firstMod.id}`);
    assert.equal(modRes.status, 200);
    const modDetail = (await modRes.json()) as LearningModuleDetailResponse;
    assert.equal(modDetail.lessons.length, 4);

    // Unauthenticated progress denied
    const unauthProg = await fetch(`${baseUrl}/api/learning/progress`);
    assert.equal(unauthProg.status, 401);

    // Mismatched module/lesson rejected
    const mismatch = await fetch(`${baseUrl}/api/learning/progress/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': 'user-a' },
      body: JSON.stringify({
        module_id: 'personal-safety-fundamentals',
        lesson_id: 'pcos-overview',
      }),
    });
    assert.equal(mismatch.status, 404);

    // Complete lesson once (201) then repeat (200 idempotent, 1 record stored)
    const c1 = await fetch(`${baseUrl}/api/learning/progress/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': 'user-a' },
      body: JSON.stringify({
        module_id: firstMod.id,
        lesson_id: firstMod.lessons[0].id,
      }),
    });
    assert.equal(c1.status, 201);

    const c2 = await fetch(`${baseUrl}/api/learning/progress/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': 'user-a' },
      body: JSON.stringify({
        module_id: firstMod.id,
        lesson_id: firstMod.lessons[0].id,
      }),
    });
    assert.equal(c2.status, 200);
    assert.equal(((await c2.json()) as { alreadyCompleted: boolean }).alreadyCompleted, true);
    assert.equal(progressStore.length, 1);

    // User B sees 0% progress (isolated)
    const progB = await fetch(`${baseUrl}/api/learning/progress`, {
      headers: { 'x-test-user-id': 'user-b' },
    });
    const bodyB = (await progB.json()) as LearningProgressResponse;
    assert.equal(bodyB.overall.completedLessonCount, 0);
    assert.equal(bodyB.overall.progressPct, 0);

    // Unmark by User A
    const unmark = await fetch(
      `${baseUrl}/api/learning/progress/${firstMod.id}/${firstMod.lessons[0].id}`,
      { method: 'DELETE', headers: { 'x-test-user-id': 'user-a' } }
    );
    assert.equal(unmark.status, 200);
    assert.equal(progressStore.length, 0);
  });

  // Live Firestore path returns strictly published & verified docs only
  const liveMod = {
    ...preview.modules[0],
    is_published: true,
    verification_status: 'verified',
    human_verified: true,
  };
  const liveLesson = {
    ...preview.lessons[0],
    is_published: true,
    verification_status: 'verified',
    human_verified: true,
  };
  const draftLesson = { ...preview.lessons[1], is_published: false, verification_status: 'needs_review' };

  const liveApp = express();
  liveApp.use(
    '/api/learning',
    createLearningRouter({
      getDb: () => createFakeFirestore([liveMod], [liveLesson, draftLesson]),
      allowBundledPreview: false,
    })
  );

  await withServer(liveApp, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/learning/modules`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as LearningCatalogResponse;
    assert.equal(body.source, 'firestore_live');
    assert.equal(body.isPreviewContent, false);
    assert.equal(body.totalAvailableModules, 1);
    assert.equal(body.totalAvailableLessons, 1);
  });
});

test('Prompt 39 Governance: Migration 007, verification SQL, Firestore rules/indexes, and UI copy hygiene', () => {
  const mig007 = fs.readFileSync(
    path.join(ROOT, 'database/migrations/007_saved_prompts_and_learning_progress.sql'),
    'utf-8'
  );
  assert.match(mig007, /CREATE TABLE IF NOT EXISTS public\.saved_prompts/);
  assert.match(mig007, /CREATE TABLE IF NOT EXISTS public\.learning_progress/);
  assert.match(mig007, /ENABLE ROW LEVEL SECURITY/);
  assert.match(mig007, /UNIQUE \(user_id, module_id, lesson_id\)/);
  assert.match(mig007, /REVOKE ALL ON TABLE public\.saved_prompts FROM PUBLIC, anon/);
  assert.match(mig007, /REVOKE ALL ON TABLE public\.learning_progress FROM PUBLIC, anon/);

  const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf-8');
  assert.match(rules, /match \/learning_modules\/\{moduleId\}/);
  assert.match(rules, /match \/learning_lessons\/\{lessonId\}/);
  assert.match(rules, /allow read, write: if false;/);

  const indexes = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'firestore.indexes.json'), 'utf-8')
  ) as { indexes: Array<{ collectionGroup: string }> };
  assert.ok(indexes.indexes.some((i) => i.collectionGroup === 'learning_modules'));
  assert.ok(indexes.indexes.some((i) => i.collectionGroup === 'learning_lessons'));

  // Plain-language UI hygiene check matching Day 8 pattern
  const jargon =
    /PostgreSQL|Firestore|Supabase|Row-Level Security|fn_trigger_demo_sos|IT505|HTTP 503|\/api\/|demo_awareness_001|\bDay\s+[1367](?!\s*–)/i;
  for (const rel of [
    'src/features/ai-assistant/SavedPromptsPanel.tsx',
    'src/features/awareness/MyLearningSection.tsx',
  ]) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf-8');
    // Check JSX string content loosely (excluding fetch('/api/...') code lines)
    const stripped = content.replace(/fetch\([^)]*\)/g, '');
    assert.equal(jargon.test(stripped), false, `Found internal jargon in ${rel}`);
  }
});
