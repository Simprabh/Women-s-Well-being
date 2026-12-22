import type {
  LearningContinueTarget,
  LearningLesson,
  LearningModule,
  LearningModuleProgressSummary,
  LearningModuleSummary,
  LearningProgressRecord,
  LearningSourceReference,
} from '../../types/safestride.js';

export const LEARNING_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,79}$/;

export function isValidLearningId(value: unknown): value is string {
  return typeof value === 'string' && LEARNING_ID_REGEX.test(value.trim());
}

function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseReferences(raw: unknown): LearningSourceReference[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: LearningSourceReference[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const obj = item as Record<string, unknown>;
    if (!isNonEmptyString(obj.organization) || !isNonEmptyString(obj.title) || !isSafeHttpsUrl(obj.url)) {
      return null;
    }
    out.push({
      organization: obj.organization.trim(),
      title: obj.title.trim(),
      url: obj.url.trim(),
    });
  }
  return out;
}

export function validateLearningModuleDoc(
  docId: string,
  raw: unknown,
  options: { requirePublishedVerified?: boolean } = {}
): LearningModule | null {
  if (!isValidLearningId(docId) || !raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;

  if (d.is_synthetic !== false) return null;
  const verStatus = d.verification_status;
  if (verStatus !== 'verified' && verStatus !== 'needs_review') return null;
  const isPublished = d.is_published === true;
  if (options.requirePublishedVerified && (!isPublished || verStatus !== 'verified')) {
    return null;
  }

  if (
    !isNonEmptyString(d.slug) ||
    !isNonEmptyString(d.title) ||
    !isNonEmptyString(d.summary) ||
    !isNonEmptyString(d.category) ||
    !isNonEmptyString(d.language) ||
    !isNonEmptyString(d.disclaimer) ||
    !isNonEmptyString(d.last_updated_at) ||
    typeof d.order_index !== 'number' ||
    !Number.isInteger(d.order_index) ||
    d.order_index < 1 ||
    typeof d.estimated_minutes !== 'number' ||
    !Number.isInteger(d.estimated_minutes) ||
    d.estimated_minutes < 1
  ) {
    return null;
  }

  return {
    id: docId,
    slug: d.slug.trim(),
    title: d.title.trim(),
    summary: d.summary.trim(),
    category: d.category.trim(),
    order_index: d.order_index,
    estimated_minutes: d.estimated_minutes,
    language: d.language.trim(),
    disclaimer: d.disclaimer.trim(),
    verification_status: verStatus,
    human_verified: d.human_verified === true && verStatus === 'verified',
    is_published: isPublished,
    is_synthetic: false,
    review_note: typeof d.review_note === 'string' ? d.review_note.trim() : null,
    lesson_count: typeof d.lesson_count === 'number' ? d.lesson_count : 0,
    last_updated_at: d.last_updated_at.trim(),
  };
}

export function validateLearningLessonDoc(
  docId: string,
  raw: unknown,
  options: { requirePublishedVerified?: boolean } = {}
): LearningLesson | null {
  if (!isValidLearningId(docId) || !raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;

  if (d.is_synthetic !== false) return null;
  if (!isValidLearningId(d.module_id)) return null;

  const verStatus = d.verification_status;
  if (verStatus !== 'verified' && verStatus !== 'needs_review') return null;
  const isPublished = d.is_published === true;
  if (options.requirePublishedVerified && (!isPublished || verStatus !== 'verified')) {
    return null;
  }

  if (
    !isNonEmptyString(d.slug) ||
    !isNonEmptyString(d.title) ||
    !isNonEmptyString(d.summary) ||
    !isNonEmptyString(d.disclaimer) ||
    !isNonEmptyString(d.last_updated_at) ||
    typeof d.order_index !== 'number' ||
    !Number.isInteger(d.order_index) ||
    d.order_index < 1 ||
    typeof d.estimated_reading_minutes !== 'number' ||
    !Number.isInteger(d.estimated_reading_minutes) ||
    d.estimated_reading_minutes < 1
  ) {
    return null;
  }

  const references = parseReferences(d.references);
  if (!references) return null;

  const sections = Array.isArray(d.content_sections)
    ? d.content_sections
        .filter(
          (s): s is { heading: string; body: string } =>
            Boolean(s) &&
            typeof s === 'object' &&
            isNonEmptyString((s as Record<string, unknown>).heading) &&
            isNonEmptyString((s as Record<string, unknown>).body)
        )
        .map((s) => ({ heading: s.heading.trim(), body: s.body.trim() }))
    : [];
  if (sections.length === 0) return null;

  const objectives = Array.isArray(d.learning_objectives)
    ? d.learning_objectives.filter(isNonEmptyString).map((s) => s.trim())
    : [];
  const guidance = Array.isArray(d.practical_guidance)
    ? d.practical_guidance.filter(isNonEmptyString).map((s) => s.trim())
    : [];
  const takeaways = Array.isArray(d.key_takeaways)
    ? d.key_takeaways.filter(isNonEmptyString).map((s) => s.trim())
    : [];
  if (objectives.length === 0 || guidance.length === 0 || takeaways.length === 0) {
    return null;
  }

  return {
    id: docId,
    module_id: (d.module_id as string).trim(),
    slug: d.slug.trim(),
    title: d.title.trim(),
    order_index: d.order_index,
    estimated_reading_minutes: d.estimated_reading_minutes,
    learning_objectives: objectives,
    summary: d.summary.trim(),
    content_sections: sections,
    practical_guidance: guidance,
    key_takeaways: takeaways,
    references,
    disclaimer: d.disclaimer.trim(),
    verification_status: verStatus,
    human_verified: d.human_verified === true && verStatus === 'verified',
    is_published: isPublished,
    is_synthetic: false,
    review_note: typeof d.review_note === 'string' ? d.review_note.trim() : null,
    last_updated_at: d.last_updated_at.trim(),
  };
}

export function buildModuleSummaries(
  modules: LearningModule[],
  lessons: LearningLesson[]
): LearningModuleSummary[] {
  const lessonsByModule = new Map<string, LearningLesson[]>();
  for (const lesson of lessons) {
    const bucket = lessonsByModule.get(lesson.module_id) ?? [];
    bucket.push(lesson);
    lessonsByModule.set(lesson.module_id, bucket);
  }

  return [...modules]
    .sort((a, b) => a.order_index - b.order_index)
    .map((mod) => {
      const modLessons = [...(lessonsByModule.get(mod.id) ?? [])].sort(
        (a, b) => a.order_index - b.order_index
      );
      return {
        ...mod,
        lesson_count: modLessons.length,
        lessons: modLessons.map((l) => ({
          id: l.id,
          module_id: l.module_id,
          slug: l.slug,
          title: l.title,
          order_index: l.order_index,
          estimated_reading_minutes: l.estimated_reading_minutes,
          summary: l.summary,
          verification_status: l.verification_status,
          human_verified: l.human_verified,
        })),
      };
    });
}

export function calculateProgressMetrics(
  catalog: LearningModuleSummary[],
  progressRecords: LearningProgressRecord[]
): {
  moduleProgress: LearningModuleProgressSummary[];
  overall: {
    completedLessonCount: number;
    totalAvailableLessons: number;
    progressPct: number;
    completedModuleCount: number;
    totalAvailableModules: number;
  };
  continueLearning: LearningContinueTarget | null;
} {
  // Deduplicate completed pairs safely
  const completedByModule = new Map<string, Set<string>>();
  for (const rec of progressRecords) {
    const set = completedByModule.get(rec.module_id) ?? new Set<string>();
    set.add(rec.lesson_id);
    completedByModule.set(rec.module_id, set);
  }

  let totalAvailableLessons = 0;
  let totalCompletedValid = 0;
  let completedModuleCount = 0;
  let firstIncompleteOverall: LearningContinueTarget | null = null;
  let firstIncompleteInActiveModule: LearningContinueTarget | null = null;

  const moduleProgress: LearningModuleProgressSummary[] = catalog.map((mod) => {
    const validLessonIds = new Set(mod.lessons.map((l) => l.id));
    const userSet = completedByModule.get(mod.id) ?? new Set<string>();
    const validCompletedIds = [...userSet].filter((id) => validLessonIds.has(id));
    const total = mod.lessons.length;
    const completed = validCompletedIds.length;

    totalAvailableLessons += total;
    totalCompletedValid += completed;

    const progressPct = total === 0 ? 0 : Math.min(100, Math.round((completed / total) * 100));
    const status: 'not_started' | 'in_progress' | 'completed' =
      total > 0 && completed === total
        ? 'completed'
        : completed > 0
          ? 'in_progress'
          : 'not_started';

    if (status === 'completed') {
      completedModuleCount += 1;
    }

    const nextIncompleteLesson = mod.lessons.find((l) => !validCompletedIds.includes(l.id));
    if (nextIncompleteLesson) {
      if (!firstIncompleteOverall) {
        firstIncompleteOverall = {
          moduleId: mod.id,
          moduleTitle: mod.title,
          lessonId: nextIncompleteLesson.id,
          lessonTitle: nextIncompleteLesson.title,
          reason: 'first_lesson',
        };
      }
      if (status === 'in_progress' && !firstIncompleteInActiveModule) {
        firstIncompleteInActiveModule = {
          moduleId: mod.id,
          moduleTitle: mod.title,
          lessonId: nextIncompleteLesson.id,
          lessonTitle: nextIncompleteLesson.title,
          reason: 'next_incomplete',
        };
      }
    }

    return {
      moduleId: mod.id,
      completedLessonCount: completed,
      totalAvailableLessons: total,
      progressPct,
      status,
      completedLessonIds: validCompletedIds,
    };
  });

  const overallPct =
    totalAvailableLessons === 0
      ? 0
      : Math.min(100, Math.round((totalCompletedValid / totalAvailableLessons) * 100));

  return {
    moduleProgress,
    overall: {
      completedLessonCount: totalCompletedValid,
      totalAvailableLessons,
      progressPct: overallPct,
      completedModuleCount,
      totalAvailableModules: catalog.length,
    },
    continueLearning: firstIncompleteInActiveModule ?? firstIncompleteOverall,
  };
}

export function mapLearningDbError(error: { code?: string; message?: string }): {
  status: number;
  message: string;
} {
  const code = error.code ?? '';
  if (code === '42P01' || code === 'PGRST205') {
    return {
      status: 503,
      message:
        'Learning progress storage is not initialized yet. Please apply the latest database migration.',
    };
  }
  if (code === '23514' || code === '22P02') {
    return { status: 400, message: 'Invalid module or lesson identifier.' };
  }
  if (code === '42501') {
    return { status: 403, message: 'You do not have permission to update this progress record.' };
  }
  return { status: 500, message: 'Unable to update learning progress right now.' };
}
