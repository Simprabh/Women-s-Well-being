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

  const visiblePlaceholderModules =
    filter === 'All'
      ? SELF_DEFENCE_MODULES
      : SELF_DEFENCE_MODULES.filter((m) => m.category === filter);

  const toggleStep = (key: string) => {
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-[#5B4B9E]">
            Educational Catalog · Server-Mediated Firestore API Integration
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            Self-Defence Education &amp; Boundary Readiness
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Calm, prevention-centered guidance covering situational scanning, assertive
            verbal boundaries, and mechanical escape principles designed to help you reach
            safety quickly.
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[220px] bg-[#EFEBF9]">
          <SafeImage
            src="/src/assets/images/safestride_self_defence_1795993020253.jpg"
            alt="Instructor demonstrating balanced defensive stance and verbal boundary posture in a calm studio"
            fallbackTitle="Self-Defence & Situational Awareness"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <NoticeBanner title="Educational Safety Principle">
        Self-defence training prioritizes awareness, de-escalation, and safe distance
        creation. Practice physical drills only in a supervised, padded environment.
      </NoticeBanner>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter self-defence modules"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white border border-[#DDD5F2] w-fit"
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
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#101A33] text-white'
                  : 'text-[#475569] hover:text-[#101A33] hover:bg-[#F8F6FC]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Verified Firestore Self-Defence Section */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#101A33]">
                Verified Self-Defence Guides (Firestore)
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569]">
              Retrieved via <code className="font-mono text-xs">/api/resources/self-defence</code>{' '}
              with strict publication and source verification filtering.
            </p>
          </div>
          {status !== 'unauthenticated' && (
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Guides
            </button>
          )}
        </div>

        {status === 'unauthenticated' && (
          <NoticeBanner title="Sign In to Query Verified Self-Defence Guides">
            Sign in to load verified self-defence modules from Firestore. Day 1 static
            practice previews remain available below.
          </NoticeBanner>
        )}

        {status === 'loading' && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            Loading verified self-defence guides from the backend catalog...
          </div>
        )}

        {status === 'unavailable' && (
          <NoticeBanner title="Verified Firestore Guides Unavailable (HTTP 503)">
            {errorMessage ||
              'Server-side Firestore credentials are not configured or Firestore is temporarily unreachable.'}
          </NoticeBanner>
        )}

        {status === 'error' && (
          <NoticeBanner title="Unable to Load Verified Self-Defence Guides">
            {errorMessage || 'An error occurred while loading verified self-defence modules.'}
          </NoticeBanner>
        )}

        {status === 'empty' && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            No published, verified self-defence resources are currently stored in Firestore
            for this filter.
          </div>
        )}

        {status === 'page_excluded_has_more' && hasMore && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 space-y-3 text-sm text-[#475569]">
            <p>
              No eligible records appeared on the current page after runtime verification
              filtering, but additional records remain in Firestore.
            </p>
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#EFEBF9]/40 disabled:opacity-60 cursor-pointer"
            >
              {loadingMore ? 'Checking next page...' : 'Check next page of guides'}
            </button>
          </div>
        )}

        {status === 'ready' && (
          <div className="space-y-4">
            {verifiedModules.map((mod) => (
              <article
                key={mod.id}
                className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-semibold text-[#5B4B9E]">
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
                  <h3 className="text-lg font-bold text-[#101A33]">{mod.title}</h3>
                  <p className="text-sm text-[#475569] leading-relaxed">{mod.summary}</p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#101A33]">Verified Drill Steps</p>
                  {mod.steps.map((step, idx) => {
                    const key = `verified-${mod.id}-${idx}`;
                    const checked = Boolean(checkedSteps[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleStep(key)}
                        className="w-full text-left flex items-start gap-3 p-3 rounded-xl bg-white border border-[#DDD5F2] hover:bg-[#EFEBF9]/40 transition-colors cursor-pointer"
                      >
                        {checked ? (
                          <CheckCircle2
                            className="w-5 h-5 text-[#5B4B9E] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-5 h-5 text-[#94A3B8] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`text-sm leading-relaxed ${
                            checked ? 'text-[#64748B] line-through' : 'text-[#101A33]'
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-[#475569] bg-white rounded-xl px-4 py-3 border border-[#DDD5F2]">
                  <strong className="text-[#101A33]">Safety note:</strong> {mod.safety_note}
                </p>

                <div className="pt-2 border-t border-[#DDD5F2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span>
                    Verified: {mod.source_name} ·{' '}
                    {new Date(mod.last_verified_at).toLocaleDateString()}
                  </span>
                  <a
                    href={mod.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#5B4B9E] hover:text-[#483A84] underline underline-offset-2"
                  >
                    Source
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
                className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
              >
                {loadingMore ? 'Loading more...' : 'Load more verified guides'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Explicitly Separated Day 1 Static Preview Modules */}
      <section className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#64748B]">
            Day 1 Static Demonstration Preview (Placeholder UI Content — Not Live Firestore Data)
          </p>
          <h2 className="text-lg font-bold text-[#101A33]">
            Interactive Practice Modules (Local UI Preview)
          </h2>
        </div>

        {visiblePlaceholderModules.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 text-sm text-[#475569]">
            No Day 1 static preview modules match this category filter.
          </div>
        ) : (
          <div className="space-y-5">
            {visiblePlaceholderModules.map((mod) => (
              <article
                key={mod.id}
                className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-medium text-[#5B4B9E]">{mod.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{mod.level}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{mod.durationMinutes} min drill</span>
                    <span aria-hidden="true">·</span>
                    <span>Day 1 Preview</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#101A33]">{mod.title}</h3>
                  <p className="text-sm text-[#475569] leading-relaxed">{mod.summary}</p>
                </div>

                <div className="border-t border-[#EFEBF9] pt-4 space-y-2.5">
                  <p className="text-xs font-semibold text-[#101A33]">Practice Checklist</p>
                  {mod.steps.map((step, idx) => {
                    const key = `${mod.id}-${idx}`;
                    const checked = Boolean(checkedSteps[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleStep(key)}
                        className="w-full text-left flex items-start gap-3 p-3 rounded-xl border border-[#EFEBF9] hover:bg-[#F8F6FC] transition-colors cursor-pointer"
                      >
                        {checked ? (
                          <CheckCircle2
                            className="w-5 h-5 text-[#5B4B9E] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-5 h-5 text-[#94A3B8] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`text-sm leading-relaxed ${
                            checked ? 'text-[#64748B] line-through' : 'text-[#101A33]'
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-[#475569] bg-[#F8F6FC] rounded-xl px-4 py-3 border border-[#EFEBF9]">
                  <strong className="text-[#101A33]">Safety note:</strong> {mod.safetyNote}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
