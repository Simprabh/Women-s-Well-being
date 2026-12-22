import { Router, type RequestHandler } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import { createServiceRoleSupabaseClient } from '../lib/supabaseServer.js';
import { getFirestoreInstance } from '../lib/firebaseAdmin.js';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import { loadBundledPreviewCurriculum } from '../lib/learningPreviewData.js';
import {
  buildModuleSummaries,
  calculateProgressMetrics,
  isValidLearningId,
  mapLearningDbError,
  validateLearningLessonDoc,
  validateLearningModuleDoc,
} from '../lib/learningValidation.js';
import type {
  LearningCatalogResponse,
  LearningContentSource,
  LearningLesson,
  LearningModule,
  LearningModuleDetailResponse,
  LearningProgressRecord,
  LearningProgressResponse,
} from '../../types/safestride.js';

export interface LearningRouterDeps {
  getDb?: () => Firestore | null;
  createProgressWriter?: typeof createServiceRoleSupabaseClient;
  authMiddleware?: RequestHandler;
  allowBundledPreview?: boolean;
  loadPreview?: () => { modules: LearningModule[]; lessons: LearningLesson[] };
}

interface ResolvedLearningCatalog {
  source: LearningContentSource;
  firestoreAvailable: boolean;
  isPreviewContent: boolean;
  notice: string;
  modules: LearningModule[];
  lessons: LearningLesson[];
}

async function resolveCatalog(deps: LearningRouterDeps): Promise<ResolvedLearningCatalog> {
  const getDb = deps.getDb ?? getFirestoreInstance;
  const allowPreview = deps.allowBundledPreview ?? true;
  const loadPreview = deps.loadPreview ?? loadBundledPreviewCurriculum;

  let db: Firestore | null = null;
  let firestoreReachable = false;

  try {
    db = getDb();
    if (db) {
      firestoreReachable = true;
      const [modulesSnap, lessonsSnap] = await Promise.all([
        db
          .collection('learning_modules')
          .where('is_published', '==', true)
          .where('is_synthetic', '==', false)
          .where('verification_status', '==', 'verified')
          .get(),
        db
          .collection('learning_lessons')
          .where('is_published', '==', true)
          .where('is_synthetic', '==', false)
          .where('verification_status', '==', 'verified')
          .get(),
      ]);

      const modules: LearningModule[] = [];
      for (const doc of modulesSnap.docs) {
        const validated = validateLearningModuleDoc(doc.id, doc.data(), {
          requirePublishedVerified: true,
        });
        if (validated) modules.push(validated);
      }

      const moduleIds = new Set(modules.map((m) => m.id));
      const lessons: LearningLesson[] = [];
      for (const doc of lessonsSnap.docs) {
        const validated = validateLearningLessonDoc(doc.id, doc.data(), {
          requirePublishedVerified: true,
        });
        if (validated && moduleIds.has(validated.module_id)) {
          lessons.push(validated);
        }
      }

      if (modules.length > 0 && lessons.length > 0) {
        return {
          source: 'firestore_live',
          firestoreAvailable: true,
          isPreviewContent: false,
          notice: 'Showing published, verified learning modules from the SafeStride resource library.',
          modules,
          lessons,
        };
      }
    }
  } catch {
    firestoreReachable = false;
  }

  if (allowPreview) {
    try {
      const preview = loadPreview();
      return {
        source: 'bundled_preview',
        firestoreAvailable: firestoreReachable,
        isPreviewContent: true,
        notice: firestoreReachable
          ? 'Published learning modules are not yet available in the live library. Displaying bundled draft preview lessons pending independent review.'
          : 'The live resource library is currently unavailable. Displaying bundled draft preview lessons compiled from cited institutional sources pending independent review.',
        modules: preview.modules,
        lessons: preview.lessons,
      };
    } catch {
      // Fall through to honest unavailable state
    }
  }

  return {
    source: 'firestore_unavailable',
    firestoreAvailable: firestoreReachable,
    isPreviewContent: false,
    notice: 'Learning modules are temporarily unavailable. Please try again later.',
    modules: [],
    lessons: [],
  };
}

export function createLearningRouter(deps: LearningRouterDeps = {}) {
  const router = Router();
  const auth = deps.authMiddleware ?? requireSupabaseAuth;

  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

  // GET /api/learning/modules — public module catalogue with lesson outlines
  router.get('/modules', async (_req, res) => {
    const resolved = await resolveCatalog(deps);
    const summaries = buildModuleSummaries(resolved.modules, resolved.lessons);

    const payload: LearningCatalogResponse = {
      source: resolved.source,
      firestoreAvailable: resolved.firestoreAvailable,
      isPreviewContent: resolved.isPreviewContent,
      notice: resolved.notice,
      modules: summaries,
      totalAvailableModules: summaries.length,
      totalAvailableLessons: summaries.reduce((acc, m) => acc + m.lessons.length, 0),
      retrievedAt: new Date().toISOString(),
    };

    res.json(payload);
  });

  // GET /api/learning/modules/:moduleId — public single module with full readable lessons
  router.get('/modules/:moduleId', async (req, res) => {
    const { moduleId } = req.params;
    if (!isValidLearningId(moduleId)) {
      res.status(400).json({ error: 'Invalid module identifier.' });
      return;
    }

    const resolved = await resolveCatalog(deps);
    const mod = resolved.modules.find((m) => m.id === moduleId);
    if (!mod) {
      res.status(resolved.source === 'firestore_unavailable' ? 503 : 404).json({
        error:
          resolved.source === 'firestore_unavailable'
            ? 'Learning modules are temporarily unavailable.'
            : 'Learning module not found.',
      });
      return;
    }

    const lessons = resolved.lessons
      .filter((l) => l.module_id === mod.id)
      .sort((a, b) => a.order_index - b.order_index);

    const payload: LearningModuleDetailResponse = {
      source: resolved.source,
      firestoreAvailable: resolved.firestoreAvailable,
      isPreviewContent: resolved.isPreviewContent,
      notice: resolved.notice,
      module: { ...mod, lesson_count: lessons.length },
      lessons,
      retrievedAt: new Date().toISOString(),
    };

    res.json(payload);
  });

  // GET /api/learning/progress — authenticated user's progress & computed percentages
  router.get('/progress', auth, async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const resolved = await resolveCatalog(deps);
    const summaries = buildModuleSummaries(resolved.modules, resolved.lessons);

    const { data, error } = await authCtx.supabase
      .from('learning_progress')
      .select('id, user_id, module_id, lesson_id, completed_at')
      .eq('user_id', authCtx.user.id)
      .order('completed_at', { ascending: false });

    if (error) {
      const mapped = mapLearningDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const records = (data ?? []) as LearningProgressRecord[];
    const computed = calculateProgressMetrics(summaries, records);

    const payload: LearningProgressResponse = {
      source: resolved.source,
      records,
      moduleProgress: computed.moduleProgress,
      overall: computed.overall,
      continueLearning: computed.continueLearning,
      retrievedAt: new Date().toISOString(),
    };

    res.json(payload);
  });

  // POST /api/learning/progress/complete — idempotently mark a validated lesson complete
  router.post('/progress/complete', auth, async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const moduleId = typeof body.module_id === 'string' ? body.module_id.trim() : '';
    const lessonId = typeof body.lesson_id === 'string' ? body.lesson_id.trim() : '';

    if (!isValidLearningId(moduleId) || !isValidLearningId(lessonId)) {
      res.status(400).json({ error: 'Valid module_id and lesson_id are required.' });
      return;
    }

    // Cross-database integrity validation against active catalog
    const resolved = await resolveCatalog(deps);
    if (resolved.source === 'firestore_unavailable') {
      res.status(503).json({ error: 'Learning catalog is currently unavailable for validation.' });
      return;
    }

    const mod = resolved.modules.find((m) => m.id === moduleId);
    const lesson = resolved.lessons.find((l) => l.id === lessonId && l.module_id === moduleId);
    if (!mod || !lesson) {
      res.status(404).json({ error: 'The specified module and lesson pair was not found.' });
      return;
    }

    // Privileged INSERT only after session authentication and catalog validation.
    // All reads and deletions remain user-scoped. The client cannot choose user_id.
    const writer = (deps.createProgressWriter ?? createServiceRoleSupabaseClient)();
    if (!writer) {
      res.status(503).json({ error: 'Learning progress saving is temporarily unavailable.' });
      return;
    }
    const { data: inserted, error: insertError } = await writer
      .from('learning_progress')
      .insert({
        user_id: authCtx.user.id,
        module_id: moduleId,
        lesson_id: lessonId,
      })
      .select('id, user_id, module_id, lesson_id, completed_at')
      .single();

    if (insertError) {
      // Idempotent handling for unique constraint violation (already completed)
      if (insertError.code === '23505') {
        const { data: existing, error: fetchError } = await authCtx.supabase
          .from('learning_progress')
          .select('id, user_id, module_id, lesson_id, completed_at')
          .eq('user_id', authCtx.user.id)
          .eq('module_id', moduleId)
          .eq('lesson_id', lessonId)
          .maybeSingle();

        if (fetchError) {
          const mapped = mapLearningDbError(fetchError);
          res.status(mapped.status).json({ error: mapped.message });
          return;
        }
        res.status(200).json({
          record: existing as LearningProgressRecord,
          alreadyCompleted: true,
        });
        return;
      }

      const mapped = mapLearningDbError(insertError);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    res.status(201).json({
      record: inserted as LearningProgressRecord,
      alreadyCompleted: false,
    });
  });

  // DELETE /api/learning/progress/:moduleId/:lessonId — allow unmarking a lesson
  router.delete('/progress/:moduleId/:lessonId', auth, async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { moduleId, lessonId } = req.params;
    if (!isValidLearningId(moduleId) || !isValidLearningId(lessonId)) {
      res.status(400).json({ error: 'Invalid module or lesson identifier.' });
      return;
    }

    const { data, error } = await authCtx.supabase
      .from('learning_progress')
      .delete()
      .eq('user_id', authCtx.user.id)
      .eq('module_id', moduleId)
      .eq('lesson_id', lessonId)
      .select('id')
      .maybeSingle();

    if (error) {
      const mapped = mapLearningDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    res.json({ deleted: Boolean(data), module_id: moduleId, lesson_id: lessonId });
  });

  return router;
}

export default createLearningRouter();
