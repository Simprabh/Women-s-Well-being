import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AWARENESS_ARTICLES, GBV_SOURCES } from '../../data/day1Placeholders';
import { CitationList } from '../../components/common/CitationList';

type TopicFilter =
  | 'All'
  | 'Digital Safety'
  | 'Legal Rights'
  | 'Bystander Action'
  | 'Financial Autonomy';

export function AwarenessPage() {
  const [topic, setTopic] = useState<TopicFilter>('All');
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);

  const topics: TopicFilter[] = [
    'All',
    'Digital Safety',
    'Legal Rights',
    'Bystander Action',
    'Financial Autonomy',
  ];

  const articles =
    topic === 'All'
      ? AWARENESS_ARTICLES
      : AWARENESS_ARTICLES.filter((a) => a.topic === topic);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-2">
        <p className="text-xs font-semibold text-[#5B4B9E]">
          Public Educational Catalog (Firestore Scheduled Day 5)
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {articles.map((article) => (
          <article
            key={article.id}
            className="rounded-2xl bg-white border border-[#DDD5F2] p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <span className="font-medium text-[#5B4B9E]">{article.topic}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{article.readMinutes} min read</span>
              </div>
              <h2 className="text-lg font-bold text-[#101A33]">{article.title}</h2>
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
              <span>Source: {article.source.organization}</span>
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
