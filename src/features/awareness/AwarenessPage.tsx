import { useState } from 'react';
import { ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { AWARENESS_ARTICLES, GBV_SOURCES } from '../../data/day1Placeholders';
import { CitationList } from '../../components/common/CitationList';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { SafeImage } from '../../components/common/SafeImage';
import { useVerifiedResources } from '../../hooks/useVerifiedResources';
import { MyLearningSection } from './MyLearningSection';
import type {
  AwarenessCategory,
  VerifiedAwarenessArticle,
} from '../../types/safestride';

type TopicFilter =
  | 'All'
  | 'Digital Safety'
  | 'Legal Rights'
  | 'Bystander Action'
  | 'Financial Autonomy'
  | 'Personal Safety';

const TOPIC_TO_API_CATEGORY: Record<TopicFilter, AwarenessCategory | null> = {
  All: null,
  'Digital Safety': 'digital_safety',
  'Legal Rights': 'legal_rights',
  'Bystander Action': 'bystander_action',
  'Financial Autonomy': 'financial_autonomy',
  'Personal Safety': 'personal_safety',
};

const CATEGORY_LABELS: Record<AwarenessCategory, string> = {
  personal_safety: 'Personal Safety',
  digital_safety: 'Digital Safety',
  legal_rights: 'Legal Rights',
  bystander_action: 'Bystander Action',
  financial_autonomy: 'Financial Autonomy',
};

export function AwarenessPage() {
  const [topic, setTopic] = useState<TopicFilter>('All');
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);

  const apiCategory = TOPIC_TO_API_CATEGORY[topic];
  const {
    status,
    items: verifiedArticles,
    hasMore,
    loadingMore,
    errorMessage,
    reload,
    loadMore,
  } = useVerifiedResources<VerifiedAwarenessArticle>({
    endpoint: '/api/resources/awareness',
    category: apiCategory,
    limit: 10,
  });

  const topics: TopicFilter[] = [
    'All',
    'Digital Safety',
    'Legal Rights',
    'Bystander Action',
    'Financial Autonomy',
    'Personal Safety',
  ];

  const referenceArticles =
    topic === 'All'
      ? AWARENESS_ARTICLES
      : AWARENESS_ARTICLES.filter((a) => a.topic === topic);

  return (
    <div className="space-y-8">
      <MyLearningSection />
      {/* Editorial Website Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] text-white border border-[#3B2B5E] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-md">
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-4">
          <p className="text-xs font-semibold tracking-wide text-[#F9A8D4]">
            Education &amp; Empowerment Library
          </p>
          <h1
            className="text-2xl sm:text-4xl font-bold text-white leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Women’s Education &amp; Awareness
          </h1>
          <p className="text-sm sm:text-base text-[#E2D9F3] leading-relaxed max-w-2xl">
            Clear, actionable guides on digital privacy, workplace and campus rights, active
            bystander support, and financial independence.
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[240px] bg-[#201633] relative">
          <SafeImage
            src="/src/assets/images/safestride_awareness_studio_1796832336180.jpg"
            alt="Diverse women reading rights and educational guides together in a modern library"
            fallbackTitle="Women’s Education & Awareness"
            className="w-full h-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F24]/50 via-transparent to-transparent" />
        </div>
      </section>

      {/* Structured Educational Modules & Learning Progress */}

      <div
        role="tablist"
        aria-label="Filter awareness topics"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] w-fit shadow-xs"
      >
        {topics.map((t) => {
          const active = topic === t;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTopic(t)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#581845] dark:bg-[#6D28D9] text-white'
                  : 'text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047]'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Verified Awareness Guides */}
      <section id="awareness-guides" style={{ scrollMarginTop: "12rem" }} className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[#DDD6FE] dark:border-[#3B2B5E]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E84C88]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
                Verified Awareness Guides
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#C4B5FD]">
              Published resources checked for institutional accuracy and source verification.
            </p>
          </div>
          {status !== 'unauthenticated' && (
            <button
              type="button"
              onClick={reload}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Library
            </button>
          )}
        </div>

        {status === 'unauthenticated' && (
          <NoticeBanner title="Sign In for Full Verified Articles">
            Sign in to view your full verified awareness article library. Essential
            reference guides remain available below.
          </NoticeBanner>
        )}

        {status === 'loading' && (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            Loading verified awareness articles...
          </div>
        )}

        {status === 'unavailable' && (
          <NoticeBanner title="Verified Articles Temporarily Unavailable">
            {errorMessage ||
              'Additional articles are temporarily unavailable. Please try again shortly.'}
          </NoticeBanner>
        )}

        {status === 'error' && (
          <NoticeBanner title="Unable to Load Verified Articles">
            {errorMessage || 'An issue occurred while loading verified awareness articles.'}
          </NoticeBanner>
        )}

        {status === 'empty' && (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            No verified awareness articles match this topic filter right now.
          </div>
        )}

        {status === 'page_excluded_has_more' && hasMore && (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-3 text-sm text-[#475569] dark:text-[#C4B5FD]">
            <p>Additional verified articles are available to load.</p>
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
            >
              {loadingMore ? 'Checking next page...' : 'Check next page of articles'}
            </button>
          </div>
        )}

        {status === 'ready' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {verifiedArticles.map((article) => (
                <article
                  key={article.id}
                  className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 flex flex-col justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                      <span className="font-semibold text-[#581845] dark:text-[#E84C88]">
                        {CATEGORY_LABELS[article.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{article.language}</span>
                      {article.read_minutes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{article.read_minutes} min read</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-[#1E293B] dark:text-white">
                      {article.title}
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                      {article.summary}
                    </p>
                    {article.key_takeaways && article.key_takeaways.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {article.key_takeaways.map((point, idx) => (
                          <li
                            key={idx}
                            className="text-sm text-[#334155] dark:text-[#D8CEEE] flex items-start gap-2"
                          >
                            <span className="text-[#E84C88] font-bold" aria-hidden="true">
                              —
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EDE9FE] dark:border-[#3B2B5E] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                    <span>
                      Source: {article.source_name} ·{' '}
                      {new Date(article.last_verified_at).toLocaleDateString()}
                    </span>
                    <a
                      href={article.source_url}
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
            </div>

            {hasMore && (
              <div>
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
                >
                  {loadingMore ? 'Loading more...' : 'Load more verified articles'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Essential Reference Guides */}
      <section id="awareness-resources" style={{ scrollMarginTop: "12rem" }} className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#581845] dark:text-[#E84C88]">
            Essential Knowledge
          </p>
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Core Educational Guides
          </h2>
        </div>

        {referenceArticles.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            No guide cards match the selected topic filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {referenceArticles.map((article) => (
              <article
                key={article.id}
                className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                    <span className="font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
                      {article.topic}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{article.readMinutes} min read</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#1E293B] dark:text-white">
                    {article.title}
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                    {article.summary}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {article.keyTakeaways.map((point, idx) => (
                      <li
                        key={idx}
                        className="text-sm text-[#334155] dark:text-[#D8CEEE] flex items-start gap-2"
                      >
                        <span className="text-[#E84C88] font-bold" aria-hidden="true">
                          —
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#EDE9FE] dark:border-[#3B2B5E] flex items-center justify-between text-xs text-[#64748B] dark:text-[#A78BFA]">
                  <span>Reference: {article.source.organization}</span>
                  <a
                    href={article.source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#6D28D9] dark:text-[#A78BFA] hover:underline underline-offset-2"
                  >
                    Reference
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Quick Knowledge Check */}
      <section id="awareness-quiz" style={{ scrollMarginTop: "12rem" }} className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-4 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Quick Knowledge Check: Device Privacy
          </h2>
          <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
            What does a web application&apos;s Quick Exit button NOT remove on a shared
            device?
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            'In-memory page state',
            'Your browser history and router logs',
            'Temporary form inputs on screen',
          ].map((option, idx) => {
            const selected = quizAnswer === idx;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                onClick={() => setQuizAnswer(idx)}
                className={`min-h-[48px] text-left p-3.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  selected
                    ? 'border-[#6D28D9] dark:border-[#A78BFA] bg-[#EDE9FE] dark:bg-[#2D2047] text-[#1E293B] dark:text-white'
                    : 'border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-[#334155] dark:text-[#D8CEEE] hover:border-[#6D28D9] dark:hover:border-[#A78BFA]'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>

        {quizAnswer !== null && (
          <p className="text-sm text-[#334155] dark:text-[#D8CEEE]">
            {quizAnswer === 1 ? (
              <strong className="text-[#15803D] dark:text-emerald-400">
                Correct — browsers do not allow websites to delete local browser history.
                Use Private/Incognito browsing when privacy on a shared device is critical.
              </strong>
            ) : (
              <span>
                Not quite — a web page can clear its own in-memory inputs, but it{' '}
                <strong className="text-[#1E293B] dark:text-white">
                  cannot erase browser history
                </strong>
                .
              </span>
            )}
          </p>
        )}
      </section>

      <CitationList sources={GBV_SOURCES} />
    </div>
  );
}
