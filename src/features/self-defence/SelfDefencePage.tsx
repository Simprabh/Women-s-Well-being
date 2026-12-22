import { useState } from 'react';
import { CheckCircle2, Circle, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { SELF_DEFENCE_MODULES } from '../../data/day1Placeholders';
import { SafeImage } from '../../components/common/SafeImage';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useVerifiedResources } from '../../hooks/useVerifiedResources';
import type {
  SelfDefenceCategory,
  VerifiedSelfDefenceResource,
} from '../../types/safestride';

type CategoryFilter =
  | 'All'
  | 'Situational Awareness'
  | 'Verbal Boundaries'
  | 'Physical Escape'
  | 'Safety Planning';

const FILTER_TO_API_CATEGORY: Record<CategoryFilter, SelfDefenceCategory | null> = {
  All: null,
  'Situational Awareness': 'situational_awareness',
  'Verbal Boundaries': 'verbal_boundaries',
  'Physical Escape': 'physical_escape',
  'Safety Planning': 'safety_planning',
};

const CATEGORY_LABELS: Record<SelfDefenceCategory, string> = {
  situational_awareness: 'Situational Awareness',
  verbal_boundaries: 'Verbal Boundaries',
  physical_escape: 'Physical Escape',
  safety_planning: 'Safety Planning',
};

export function SelfDefencePage() {
  const [filter, setFilter] = useState<CategoryFilter>('All');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const apiCategory = FILTER_TO_API_CATEGORY[filter];
  const {
    status,
    items: verifiedModules,
    hasMore,
    loadingMore,
    errorMessage,
    reload,
    loadMore,
  } = useVerifiedResources<VerifiedSelfDefenceResource>({
    endpoint: '/api/resources/self-defence',
    category: apiCategory,
    limit: 10,
  });

  const categories: CategoryFilter[] = [
    'All',
    'Situational Awareness',
    'Verbal Boundaries',
    'Physical Escape',
    'Safety Planning',
  ];

  const visiblePracticeModules =
    filter === 'All'
      ? SELF_DEFENCE_MODULES
      : SELF_DEFENCE_MODULES.filter((m) => m.category === filter);

  const toggleStep = (key: string) => {
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-8">
      {/* Editorial Website Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] text-white border border-[#3B2B5E] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-md">
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-4">
          <p className="text-xs font-semibold tracking-wide text-[#F9A8D4]">
            Personal Safety &amp; Empowerment Guides
          </p>
          <h1
            className="text-2xl sm:text-4xl font-bold text-white leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Self-Defence Education &amp; Boundary Readiness
          </h1>
          <p className="text-sm sm:text-base text-[#E2D9F3] leading-relaxed max-w-2xl">
            Calm, prevention-centered guidance covering situational awareness, confident
            verbal boundaries, and escape principles designed to help you reach safety
            quickly.
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[240px] bg-[#201633] relative">
          <SafeImage
            src="/src/assets/images/safestride_self_defence_1795993020253.jpg"
            alt="Instructor demonstrating balanced defensive stance and verbal boundary posture in a calm studio"
            fallbackTitle="Self-Defence & Situational Awareness"
            className="w-full h-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F24]/50 via-transparent to-transparent" />
        </div>
      </section>

      <NoticeBanner title="Safety-First Practice Principle">
        Self-defence prioritizes awareness, de-escalation, and creating safe distance.
        Practice physical techniques only in a supervised, padded environment.
      </NoticeBanner>

      {/* Editorial Category Filter Bar */}
      <div
        role="tablist"
        aria-label="Filter self-defence modules"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] w-fit shadow-xs"
      >
        {categories.map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(cat)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#581845] dark:bg-[#6D28D9] text-white'
                  : 'text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Verified Self-Defence Guides */}
      <section id="self-defence-guides" style={{ scrollMarginTop: "12rem" }} className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[#DDD6FE] dark:border-[#3B2B5E]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E84C88]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
                Verified Self-Defence Guides
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#C4B5FD]">
              Reviewed safety drills with published institutional source references.
            </p>
          </div>
          {status !== 'unauthenticated' && (
            <button
              type="button"
              onClick={reload}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Guides
            </button>
          )}
        </div>

        {status === 'unauthenticated' && (
          <NoticeBanner title="Sign In for Full Verified Guides">
            Sign in to load your full verified self-defence guide library. Essential practice
            drills remain available below.
          </NoticeBanner>
        )}

        {status === 'loading' && (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            Loading verified self-defence guides...
          </div>
        )}

        {status === 'unavailable' && (
          <NoticeBanner title="Verified Guides Temporarily Unavailable">
            {errorMessage ||
              'Additional guides are temporarily unavailable. Please try again shortly.'}
          </NoticeBanner>
        )}

        {status === 'error' && (
          <NoticeBanner title="Unable to Load Verified Guides">
            {errorMessage || 'An issue occurred while loading verified self-defence guides.'}
          </NoticeBanner>
        )}

        {status === 'empty' && (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            No published verified guides match this category right now.
          </div>
        )}

        {status === 'page_excluded_has_more' && hasMore && (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-3 text-sm text-[#475569] dark:text-[#C4B5FD]">
            <p>More verified self-defence guides are available to load.</p>
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
            >
              {loadingMore ? 'Checking next page...' : 'Load more guides'}
            </button>
          </div>
        )}

        {status === 'ready' && (
          <div className="space-y-5">
            {verifiedModules.map((mod) => (
              <article
                key={mod.id}
                className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-4 shadow-xs"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                    <span className="font-semibold text-[#581845] dark:text-[#E84C88]">
                      {CATEGORY_LABELS[mod.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{mod.skill_level.replace('_', ' ')}</span>
                    {mod.duration_minutes && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{mod.duration_minutes} min drill</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-xl font-bold text-[#1E293B] dark:text-white">
                    {mod.title}
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                    {mod.summary}
                  </p>
                </div>

                <div className="border-t border-[#EDE9FE] dark:border-[#3B2B5E] pt-4 space-y-2.5">
                  <p className="text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF]">
                    Practice Steps
                  </p>
                  {mod.steps.map((step, idx) => {
                    const key = `verified-${mod.id}-${idx}`;
                    const checked = Boolean(checkedSteps[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleStep(key)}
                        className="w-full min-h-[44px] text-left flex items-start gap-3 p-3.5 rounded-xl bg-[#F5F3FF]/70 dark:bg-[#160F24] border border-[#EDE9FE] dark:border-[#3B2B5E] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] transition-colors cursor-pointer"
                      >
                        {checked ? (
                          <CheckCircle2
                            className="w-5 h-5 text-[#15803D] dark:text-emerald-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-5 h-5 text-[#94A3B8] dark:text-[#7E6BA8] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`text-sm leading-relaxed ${
                            checked
                              ? 'text-[#64748B] dark:text-[#8E7CC3] line-through'
                              : 'text-[#1E293B] dark:text-[#F5F3FF]'
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-[#475569] dark:text-[#C4B5FD] bg-[#F5F3FF] dark:bg-[#160F24] rounded-xl px-4 py-3 border border-[#DDD6FE] dark:border-[#3B2B5E]">
                  <strong className="text-[#1E293B] dark:text-white">Safety note:</strong>{' '}
                  {mod.safety_note}
                </p>

                <div className="pt-2 border-t border-[#EDE9FE] dark:border-[#3B2B5E] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                  <span>
                    Source: {mod.source_name} ·{' '}
                    {new Date(mod.last_verified_at).toLocaleDateString()}
                  </span>
                  <a
                    href={mod.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#6D28D9] dark:text-[#A78BFA] hover:underline underline-offset-2"
                  >
                    Read Source
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}

            {hasMore && (
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
              >
                {loadingMore ? 'Loading more...' : 'Load more verified guides'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Practice Basics & Interactive Drills */}
      <section id="self-defence-practice" style={{ scrollMarginTop: "12rem" }} className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#581845] dark:text-[#E84C88]">
            Interactive Checklists
          </p>
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Practice Basics &amp; Confidence Drills
          </h2>
        </div>

        {visiblePracticeModules.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            No practice drills match this category filter.
          </div>
        ) : (
          <div className="space-y-5">
            {visiblePracticeModules.map((mod) => (
              <article
                key={mod.id}
                className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-4 shadow-xs"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                    <span className="font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
                      {mod.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{mod.level}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{mod.durationMinutes} min drill</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#1E293B] dark:text-white">{mod.title}</h3>
                  <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                    {mod.summary}
                  </p>
                </div>

                <div className="border-t border-[#EDE9FE] dark:border-[#3B2B5E] pt-4 space-y-2.5">
                  <p className="text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF]">
                    Practice Checklist
                  </p>
                  {mod.steps.map((step, idx) => {
                    const key = `${mod.id}-${idx}`;
                    const checked = Boolean(checkedSteps[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleStep(key)}
                        className="w-full min-h-[44px] text-left flex items-start gap-3 p-3.5 rounded-xl border border-[#EDE9FE] dark:border-[#3B2B5E] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047] transition-colors cursor-pointer"
                      >
                        {checked ? (
                          <CheckCircle2
                            className="w-5 h-5 text-[#15803D] dark:text-emerald-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-5 h-5 text-[#94A3B8] dark:text-[#7E6BA8] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`text-sm leading-relaxed ${
                            checked
                              ? 'text-[#64748B] dark:text-[#8E7CC3] line-through'
                              : 'text-[#1E293B] dark:text-[#F5F3FF]'
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-[#475569] dark:text-[#C4B5FD] bg-[#F5F3FF] dark:bg-[#160F24] rounded-xl px-4 py-3 border border-[#DDD6FE] dark:border-[#3B2B5E]">
                  <strong className="text-[#1E293B] dark:text-white">Safety note:</strong>{' '}
                  {mod.safetyNote}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
