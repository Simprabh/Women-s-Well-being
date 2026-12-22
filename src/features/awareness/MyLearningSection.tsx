import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  GraduationCap,
  Loader2,
  PlayCircle,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ModuleSidebar, ModuleNavButton } from '../../components/layout/ModuleSidebar';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import type {
  LearningCatalogResponse,
  LearningLesson,
  LearningModule,
  LearningModuleDetailResponse,
  LearningModuleProgressSummary,
  LearningProgressResponse,
} from '../../types/safestride';

function getSafeHref(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function MyLearningSection() {
  const { session, handleSessionExpired } = useAuth();

  const [catalog, setCatalog] = useState<LearningCatalogResponse | null>(null);
  const [progress, setProgress] = useState<LearningProgressResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [progressError, setProgressError] = useState<string | null>(null);

  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [activeModuleDetail, setActiveModuleDetail] =
    useState<LearningModuleDetailResponse | null>(null);
  const [loadingModule, setLoadingModule] = useState(false);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [updatingLessonId, setUpdatingLessonId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const res = await fetch('/api/learning/modules');
      const data = (await res.json().catch(() => null)) as
        | LearningCatalogResponse
        | { error?: string }
        | null;
      if (!res.ok || !data || !('modules' in data)) {
        setCatalogError(
          (data as { error?: string } | null)?.error ||
            'Unable to load learning modules right now.'
        );
        return;
      }
      setCatalog(data);
    } catch {
      setCatalogError('Connection issue while loading learning modules.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadProgress = useCallback(async () => {
    if (!session?.access_token) {
      setProgress(null);
      setProgressError(null);
      return;
    }
    setProgressError(null);
    try {
      const res = await fetch('/api/learning/progress', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const data = (await res.json().catch(() => null)) as
        | LearningProgressResponse
        | { error?: string }
        | null;
      if (!res.ok || !data || !('overall' in data)) {
        setProgressError(
          (data as { error?: string } | null)?.error ||
            'Progress tracking is temporarily unavailable.'
        );
        return;
      }
      setProgress(data);
    } catch {
      setProgressError('Unable to refresh your saved learning progress.');
    }
  }, [handleSessionExpired, session?.access_token]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const openModule = async (moduleId: string, initialLessonId?: string) => {
    setActiveModuleId(moduleId);
    setActiveLessonId(initialLessonId ?? null);
    setLoadingModule(true);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/learning/modules/${moduleId}`);
      const data = (await res.json().catch(() => null)) as
        | LearningModuleDetailResponse
        | { error?: string }
        | null;
      if (!res.ok || !data || !('lessons' in data)) {
        setActionFeedback(
          (data as { error?: string } | null)?.error ||
            'Unable to open this learning module right now.'
        );
        setActiveModuleDetail(null);
        return;
      }
      setActiveModuleDetail(data);
    } catch {
      setActionFeedback('Connection issue while opening this learning module.');
      setActiveModuleDetail(null);
    } finally {
      setLoadingModule(false);
    }
  };

  const getModuleProgress = (moduleId: string): LearningModuleProgressSummary | undefined =>
    progress?.moduleProgress.find((mp) => mp.moduleId === moduleId);

  const isLessonCompleted = (moduleId: string, lessonId: string): boolean => {
    const mp = getModuleProgress(moduleId);
    return mp ? mp.completedLessonIds.includes(lessonId) : false;
  };

  const toggleLessonCompletion = async (mod: LearningModule, lesson: LearningLesson) => {
    if (!session?.access_token) {
      setActionFeedback('Please sign in to save your lesson completion progress.');
      return;
    }

    const currentlyCompleted = isLessonCompleted(mod.id, lesson.id);
    setUpdatingLessonId(lesson.id);
    setActionFeedback(null);

    try {
      const res = currentlyCompleted
        ? await fetch(`/api/learning/progress/${mod.id}/${lesson.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${session.access_token}` },
          })
        : await fetch('/api/learning/progress/complete', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              module_id: mod.id,
              lesson_id: lesson.id,
            }),
          });

      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }

      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setActionFeedback(data?.error || 'Could not update lesson completion.');
        return;
      }

      setActionFeedback(
        currentlyCompleted
          ? 'Lesson marked as not completed.'
          : 'Lesson completed and progress saved.'
      );
      await loadProgress();
    } catch {
      setActionFeedback('Connection issue while updating your progress.');
    } finally {
      setUpdatingLessonId(null);
    }
  };

  const activeLessonIndex = activeModuleDetail
    ? activeModuleDetail.lessons.findIndex((l) => l.id === activeLessonId)
    : -1;
  const activeLesson =
    activeLessonIndex >= 0 && activeModuleDetail
      ? activeModuleDetail.lessons[activeLessonIndex]
      : null;

  const overallPct = progress?.overall.progressPct ?? 0;
  const totalLessons = catalog?.totalAvailableLessons ?? 0;
  const completedLessons = progress?.overall.completedLessonCount ?? 0;
  const completedModules = progress?.overall.completedModuleCount ?? 0;

  return (
    <section id="my-learning" style={{ scrollMarginTop: "12rem" }} aria-label="My Learning Modules" className="space-y-5">
      <ModuleSidebar>
        <div className="border-t border-[#DDD6FE] dark:border-[#4C3A75] pt-3 space-y-1">
          <p className="px-3 text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]">Saved learning progress</p>
          <p className="px-3 text-lg font-bold text-[#581845] dark:text-[#C4B5FD]">{progress ? `${overallPct}%` : '—'}</p>
          {progress && <p className="px-3 text-xs text-[#475569] dark:text-[#C4B5FD]">{completedLessons} / {totalLessons} lessons completed</p>}
          {catalog?.modules.map(mod => (
            <ModuleNavButton key={mod.id} active={activeModuleId === mod.id} onClick={() => { void openModule(mod.id); document.getElementById('my-learning')?.scrollIntoView({block:'start'}); }}>
              {mod.title}
            </ModuleNavButton>
          ))}
        </div>
      </ModuleSidebar>
      {/* Header & Overall Progress Summary */}
      <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 space-y-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#581845] dark:text-[#F9A8D4]">
              <GraduationCap className="w-4 h-4 text-[#E84C88]" aria-hidden="true" />
              <span>My Learning</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-white">
              Structured Safety &amp; Wellbeing Modules
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#D8CCF5] max-w-2xl">
              Work through self-paced lessons on personal safety, self-defence awareness,
              gender-based violence support, and PCOS health literacy.
            </p>
          </div>

          {progress?.continueLearning && (
            <button
              type="button"
              onClick={() =>
                void openModule(
                  progress.continueLearning!.moduleId,
                  progress.continueLearning!.lessonId
                )
              }
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlayCircle className="w-4 h-4" aria-hidden="true" />
              <span>
                {progress.continueLearning.reason === 'next_incomplete'
                  ? 'Continue Learning'
                  : 'Start First Lesson'}
              </span>
            </button>
          )}
        </div>

        {/* Overall Progress Bar */}
        <div className="pt-3 border-t border-[#DDD6FE] dark:border-[#3B2B5E] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF]">
            <span>
              Your saved learning progress:{' '}
              <span className="tabular-nums text-[#6D28D9] dark:text-[#C4B5FD]">
                {progress ? `${overallPct}%` : "—"}
              </span>
            </span>
            <span className="text-[#475569] dark:text-[#D8CCF5] tabular-nums">
              {completedLessons} / {totalLessons} lessons completed · {completedModules} /{' '}
              {catalog?.totalAvailableModules ?? 0} modules complete
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={overallPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Overall learning progress"
            className="h-2.5 w-full rounded-full bg-[#EDE9FE] dark:bg-[#19112A] overflow-hidden border border-[#DDD6FE] dark:border-[#4C3A75]"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#581845] via-[#6D28D9] to-[#E84C88] transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
          {!session && (
            <p className="text-xs text-[#64748B] dark:text-[#D8CCF5]">
              Sign in to save lesson completions and resume your progress across sessions.
            </p>
          )}
        </div>
      </div>

      {/* Honest Preview / Unavailable Notice */}
      {catalog?.isPreviewContent && (
        <NoticeBanner title="Learning library">
          Read the introductory lessons and track your progress. These lessons are educational material awaiting independent review; see the sources included in each lesson.
        </NoticeBanner>
      )}

      {progressError && (
        <NoticeBanner title="Progress Unavailable Right Now">{progressError}</NoticeBanner>
      )}

      {catalogError && (
        <NoticeBanner title="Learning Modules Unavailable">{catalogError}</NoticeBanner>
      )}

      {loadingCatalog ? (
        <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-8 flex items-center justify-center gap-2 text-sm text-[#6D28D9] dark:text-[#C4B5FD]">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Loading learning modules...</span>
        </div>
      ) : catalog && catalog.modules.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-8 text-center space-y-2">
          <BookOpen className="w-7 h-7 mx-auto text-[#6D28D9] dark:text-[#A78BFA]" />
          <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
            No learning modules are available yet
          </h3>
          <p className="text-sm text-[#475569] dark:text-[#D8CCF5]">
            Please check back shortly or explore the verified awareness guides below.
          </p>
        </div>
      ) : activeModuleId ? (
        /* Module Detail or Lesson Reader View */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (activeLessonId) {
                  setActiveLessonId(null);
                  setActionFeedback(null);
                } else {
                  setActiveModuleId(null);
                  setActiveModuleDetail(null);
                  setActionFeedback(null);
                }
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-white dark:bg-[#23183A] text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{activeLessonId ? 'Back to Module Lessons' : 'Back to All Modules'}</span>
            </button>

            {actionFeedback && (
              <span
                role="status"
                className="text-xs font-semibold text-[#15803D] dark:text-emerald-300"
              >
                {actionFeedback}
              </span>
            )}
          </div>

          {loadingModule || !activeModuleDetail ? (
            <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-8 flex items-center justify-center gap-2 text-sm text-[#6D28D9] dark:text-[#C4B5FD]">
              {loadingModule ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Loading module lessons...</span>
                </>
              ) : (
                <span>Could not load this module.</span>
              )}
            </div>
          ) : activeLesson ? (
            /* Lesson Reader */
            <article className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 sm:p-8 space-y-6 shadow-xs">
              <div className="space-y-2 border-b border-[#DDD6FE] dark:border-[#3B2B5E] pb-5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#581845] dark:text-[#F9A8D4]">
                  <span>{activeModuleDetail.module.title}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Lesson {activeLessonIndex + 1} of {activeModuleDetail.lessons.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#475569] dark:text-[#D8CCF5]">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {activeLesson.estimated_reading_minutes} min read
                  </span>
                </div>
                <h3 className="text-2xl font-bold text-[#1E293B] dark:text-white">
                  {activeLesson.title}
                </h3>
                <p className="text-sm text-[#475569] dark:text-[#D8CCF5] leading-relaxed">
                  {activeLesson.summary}
                </p>
              </div>

              {/* Learning Objectives */}
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#19112A] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#6D28D9] dark:text-[#C4B5FD]">
                  Learning Objectives
                </h4>
                <ul className="space-y-1.5 text-sm text-[#1E293B] dark:text-[#F5F3FF]">
                  {activeLesson.learning_objectives.map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#E84C88] font-bold" aria-hidden="true">
                        •
                      </span>
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Main Content Sections */}
              <div className="space-y-5">
                {activeLesson.content_sections.map((section, idx) => (
                  <div key={idx} className="space-y-2">
                    <h4 className="text-lg font-bold text-[#1E293B] dark:text-white">
                      {section.heading}
                    </h4>
                    <p className="text-sm sm:text-base text-[#334155] dark:text-[#E9E1FA] leading-relaxed">
                      {section.body}
                    </p>
                  </div>
                ))}
              </div>

              {/* Practical Guidance */}
              <div className="space-y-2">
                <h4 className="text-base font-bold text-[#1E293B] dark:text-white">
                  Practical Guidance
                </h4>
                <ul className="space-y-2 text-sm text-[#334155] dark:text-[#E9E1FA]">
                  {activeLesson.practical_guidance.map((tip, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl bg-[#F5F3FF] dark:bg-[#19112A] border border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-2.5 flex items-start gap-2.5"
                    >
                      <CheckCircle2
                        className="w-4 h-4 shrink-0 mt-0.5 text-[#6D28D9] dark:text-[#A78BFA]"
                        aria-hidden="true"
                      />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Key Takeaways */}
              <div className="rounded-xl bg-[#EDE9FE]/60 dark:bg-[#2B1E47] border border-[#C4B5FD] dark:border-[#4C3A75] p-4 space-y-2">
                <h4 className="text-sm font-bold text-[#581845] dark:text-[#F9A8D4]">
                  Key Takeaways
                </h4>
                <ul className="space-y-1.5 text-sm text-[#1E293B] dark:text-[#F5F3FF]">
                  {activeLesson.key_takeaways.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-bold text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true">
                        —
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Source References */}
              <div className="space-y-2 pt-2 border-t border-[#DDD6FE] dark:border-[#3B2B5E]">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#475569] dark:text-[#D8CCF5]">
                  Cited Institutional References
                </h4>
                <ul className="space-y-1.5">
                  {activeLesson.references.map((ref, idx) => {
                    const href = getSafeHref(ref.url);
                    return (
                      <li key={idx} className="text-xs text-[#334155] dark:text-[#D8CCF5]">
                        <span className="font-semibold text-[#1E293B] dark:text-white">
                          {ref.organization}:
                        </span>{' '}
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#6D28D9] dark:text-[#C4B5FD] hover:underline"
                          >
                            <span>{ref.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <span>{ref.title}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Educational Disclaimer */}
              <p className="text-xs text-[#64748B] dark:text-[#D8CCF5] italic rounded-lg bg-[#F5F3FF] dark:bg-[#19112A] border border-[#DDD6FE] dark:border-[#3B2B5E] px-3.5 py-2.5">
                {activeLesson.disclaimer}
                {!activeLesson.human_verified && (
                  <> Introductory lesson · independent review pending.</>
                )}
              </p>

              {/* Completion Toggle & Prev / Next Lesson Navigation */}
              <div className="pt-4 border-t border-[#DDD6FE] dark:border-[#3B2B5E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={updatingLessonId === activeLesson.id}
                  onClick={() =>
                    void toggleLessonCompletion(activeModuleDetail.module, activeLesson)
                  }
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                    isLessonCompleted(activeModuleDetail.module.id, activeLesson.id)
                      ? 'bg-[#15803D] hover:bg-emerald-800 text-white'
                      : 'bg-[#6D28D9] hover:bg-[#5B21B6] text-white'
                  }`}
                >
                  {updatingLessonId === activeLesson.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : isLessonCompleted(activeModuleDetail.module.id, activeLesson.id) ? (
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {isLessonCompleted(activeModuleDetail.module.id, activeLesson.id)
                      ? 'Completed (Click to Undo)'
                      : 'Mark as Complete & Save'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeLessonIndex <= 0}
                    onClick={() =>
                      setActiveLessonId(
                        activeModuleDetail.lessons[activeLessonIndex - 1]?.id ?? null
                      )
                    }
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeLessonIndex >= activeModuleDetail.lessons.length - 1}
                    onClick={() =>
                      setActiveLessonId(
                        activeModuleDetail.lessons[activeLessonIndex + 1]?.id ?? null
                      )
                    }
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next Lesson</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ) : (
            /* Module Lesson Outline */
            <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 space-y-5 shadow-xs">
              <div className="space-y-2 border-b border-[#DDD6FE] dark:border-[#3B2B5E] pb-4">
                <h3 className="text-xl font-bold text-[#1E293B] dark:text-white">
                  {activeModuleDetail.module.title}
                </h3>
                <p className="text-sm text-[#475569] dark:text-[#D8CCF5]">
                  {activeModuleDetail.module.summary}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A799CC] italic">
                  {activeModuleDetail.module.disclaimer}
                </p>
              </div>

              <ul className="space-y-3">
                {activeModuleDetail.lessons.map((lesson, idx) => {
                  const done = isLessonCompleted(activeModuleDetail.module.id, lesson.id);
                  return (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        onClick={() => setActiveLessonId(lesson.id)}
                        className="w-full text-left rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-[#F5F3FF] dark:bg-[#19112A] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {done ? (
                            <CheckCircle2
                              className="w-5 h-5 shrink-0 mt-0.5 text-[#15803D] dark:text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle
                              className="w-5 h-5 shrink-0 mt-0.5 text-[#6D28D9] dark:text-[#A78BFA]"
                              aria-hidden="true"
                            />
                          )}
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-bold text-[#1E293B] dark:text-white">
                              {idx + 1}. {lesson.title}
                            </p>
                            <p className="text-xs text-[#475569] dark:text-[#D8CCF5] line-clamp-2">
                              {lesson.summary}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 text-xs text-[#475569] dark:text-[#D8CCF5]">
                          <span className="tabular-nums hidden sm:inline">
                            {lesson.estimated_reading_minutes} min
                          </span>
                          <span className="font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                            {done ? 'Review' : 'Read'}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      ) : (
        /* Module Catalogue Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {catalog?.modules.map((mod) => {
            const mp = getModuleProgress(mod.id);
            const pct = mp?.progressPct ?? 0;
            const completed = mp?.completedLessonCount ?? 0;
            const statusLabel =
              mp?.status === 'completed'
                ? 'Completed'
                : mp?.status === 'in_progress'
                  ? 'In Progress'
                  : 'Not Started';
            const statusColor =
              mp?.status === 'completed'
                ? 'text-[#15803D] dark:text-emerald-400'
                : mp?.status === 'in_progress'
                  ? 'text-[#6D28D9] dark:text-[#C4B5FD]'
                  : 'text-[#64748B] dark:text-[#A799CC]';

            return (
              <article
                key={mod.id}
                className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className={`font-bold ${statusColor}`}>{statusLabel}</span>
                    <span className="text-[#475569] dark:text-[#D8CCF5] tabular-nums">
                      {mod.lessons.length} lessons · ~{mod.estimated_minutes} min
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#1E293B] dark:text-white">
                    {mod.title}
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#D8CCF5] leading-relaxed">
                    {mod.summary}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#DDD6FE] dark:border-[#3B2B5E]">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#D8CCF5] tabular-nums">
                      <span>
                        {completed} / {mod.lessons.length} completed
                      </span>
                      <span className="font-semibold text-[#1E293B] dark:text-white">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#EDE9FE] dark:bg-[#19112A] overflow-hidden border border-[#DDD6FE] dark:border-[#4C3A75]">
                      <div
                        className="h-full rounded-full bg-[#6D28D9] dark:bg-[#A78BFA] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void openModule(mod.id)}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#581845] dark:bg-[#6D28D9] hover:bg-[#6E2257] dark:hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <span>
                      {mp?.status === 'completed'
                        ? 'Review Module'
                        : mp?.status === 'in_progress'
                          ? 'Continue Module'
                          : 'Open Module'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
