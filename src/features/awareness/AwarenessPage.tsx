import { useState } from 'react';
import { ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { AWARENESS_ARTICLES, GBV_SOURCES } from '../../data/day1Placeholders';
import { CitationList } from '../../components/common/CitationList';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useVerifiedResources } from '../../hooks/useVerifiedResources';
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

  const placeholderArticles =
    topic === 'All'
      ? AWARENESS_ARTICLES
      : AWARENESS_ARTICLES.filter((a) => a.topic === topic);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-2">
        <p className="text-xs font-semibold text-[#5B4B9E]">
          Educational Catalog · Server-Mediated Firestore API Integration
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
          Women’s Education &amp; Awareness
        </h1>
        <p className="text-sm sm:text-base text-[#475569] max-w-2xl leading-relaxed">
          Clear, actionable guides on digital privacy, workplace and campus rights, active
          bystander support, and financial independence.
        </p>
      </section>

      <div
        role="tablist"
        aria-label="Filter awareness topics"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white border border-[#DDD5F2] w-fit"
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
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#101A33] text-white'
                  : 'text-[#475569] hover:text-[#101A33] hover:bg-[#F8F6FC]'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Verified Firestore Catalog Section */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#101A33]">
                Verified Educational Catalog (Firestore)
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569]">
              Served exclusively through{' '}
              <code className="font-mono text-xs">/api/resources/awareness</code> after
              filtering out unpublished, unverified, and synthetic test documents.
            </p>
          </div>
          {status !== 'unauthenticated' && (
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Catalog
            </button>
          )}
        </div>

        {status === 'unauthenticated' && (
          <NoticeBanner title="Sign In to Query Verified Firestore Articles">
            Protected educational API endpoints require an authenticated session. Sign in to
            fetch verified Firestore awareness articles; Day 1 demonstration previews remain
            visible below.
          </NoticeBanner>
        )}

        {status === 'loading' && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            Loading verified awareness articles from the backend catalog...
          </div>
        )}

        {status === 'unavailable' && (
          <NoticeBanner title="Verified Firestore Catalog Unavailable (HTTP 503)">
            {errorMessage ||
              'Server-side Firestore credentials are not configured or Firestore is temporarily unreachable.'}{' '}
            Only verified backend records appear in this section.
          </NoticeBanner>
        )}

        {status === 'error' && (
          <NoticeBanner title="Unable to Load Verified Articles">
            {errorMessage || 'An error occurred while querying verified awareness articles.'}
          </NoticeBanner>
        )}

        {status === 'empty' && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            No published, verified awareness articles are currently stored in Firestore for
            this filter. Synthetic and unverified test documents (such as{' '}
            <code className="font-mono text-xs">demo_awareness_001</code>) are excluded by
            policy.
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
              {loadingMore ? 'Checking next page...' : 'Check next page of articles'}
            </button>
          </div>
        )}

        {status === 'ready' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {verifiedArticles.map((article) => (
                <article
                  key={article.id}
                  className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#5B4B9E]">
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
                    <h3 className="text-base font-bold text-[#101A33]">{article.title}</h3>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {article.summary}
                    </p>
                    {article.key_takeaways && article.key_takeaways.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {article.key_takeaways.map((point, idx) => (
                          <li
                            key={idx}
                            className="text-sm text-[#334155] flex items-start gap-2"
                          >
                            <span className="text-[#5B4B9E] font-bold" aria-hidden="true">
                              —
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#DDD5F2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span>
                      Verified: {article.source_name} ·{' '}
                      {new Date(article.last_verified_at).toLocaleDateString()}
                    </span>
                    <a
                      href={article.source_url}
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
            </div>

            {hasMore && (
              <div>
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
                >
                  {loadingMore ? 'Loading more...' : 'Load more verified articles'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Explicitly Separated Day 1 Static Demonstration Preview */}
      <section className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#64748B]">
            Day 1 Static Demonstration Preview (Placeholder UI Content — Not Live Firestore Data)
          </p>
          <h2 className="text-lg font-bold text-[#101A33]">
            Reference Educational Previews
          </h2>
        </div>

        {placeholderArticles.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 text-sm text-[#475569]">
            No Day 1 static preview cards match the selected topic filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {placeholderArticles.map((article) => (
              <article
                key={article.id}
                className="rounded-2xl bg-white border border-[#DDD5F2] p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-medium text-[#5B4B9E]">{article.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{article.readMinutes} min read</span>
                    <span aria-hidden="true">·</span>
                    <span>Day 1 Preview</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#101A33]">{article.title}</h3>
                  <p className="text-sm text-[#475569] leading-relaxed">{article.summary}</p>
                  <ul className="space-y-1.5 pt-1">
                    {article.keyTakeaways.map((point, idx) => (
                      <li key={idx} className="text-sm text-[#334155] flex items-start gap-2">
                        <span className="text-[#5B4B9E] font-bold" aria-hidden="true">
                          —
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#EFEBF9] flex items-center justify-between text-xs text-[#64748B]">
                  <span>Reference: {article.source.organization}</span>
                  <a
                    href={article.source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#5B4B9E] hover:text-[#483A84] underline underline-offset-2"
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
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#101A33]">
            Quick Knowledge Check: Device Privacy
          </h2>
          <p className="text-sm text-[#475569]">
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
                onClick={() => setQuizAnswer(idx)}
                className={`text-left p-3.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  selected
                    ? 'border-[#5B4B9E] bg-[#EFEBF9] text-[#101A33]'
                    : 'border-[#DDD5F2] bg-[#F8F6FC] text-[#334155] hover:border-[#5B4B9E]'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>

        {quizAnswer !== null && (
          <p className="text-sm text-[#334155]">
            {quizAnswer === 1 ? (
              <strong className="text-[#101A33]">
                Correct — browsers do not allow websites to delete local browser history.
                Use Private/Incognito browsing when privacy on a shared device is critical.
              </strong>
            ) : (
              <span>
                Not quite — a web page can clear its own in-memory inputs, but it{' '}
                <strong className="text-[#101A33]">cannot erase browser history</strong>.
              </span>
            )}
          </p>
        )}
      </section>

      <CitationList sources={GBV_SOURCES} />
    </div>
  );
}
