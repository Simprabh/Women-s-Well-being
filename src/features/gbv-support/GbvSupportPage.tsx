import { useState } from 'react';
import { CheckCircle2, Circle, ExternalLink, Phone } from 'lucide-react';
import { GBV_SOURCES, GBV_SUPPORT_RESOURCES } from '../../data/day1Placeholders';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { CitationList } from '../../components/common/CitationList';

type ResourceCategory =
  | 'All'
  | 'National Hotline'
  | 'Counseling'
  | 'Legal Aid'
  | 'Medical & Shelter';

const EPHEMERAL_PLAN_ITEMS = [
  'Identify a trusted friend, relative, or neighbour and agree on a brief check-in phrase.',
  'Keep essential identification, prescription details, and emergency phone numbers accessible.',
  'Verify device location sharing and cloud account passwords on a safe device.',
  'Save local crisis hotline numbers under an ordinary contact name if device privacy is limited.',
];

export function GbvSupportPage() {
  const [category, setCategory] = useState<ResourceCategory>('All');
  const [planChecks, setPlanChecks] = useState<Record<number, boolean>>({});

  const categories: ResourceCategory[] = [
    'All',
    'National Hotline',
    'Counseling',
    'Legal Aid',
    'Medical & Shelter',
  ];

  const resources =
    category === 'All'
      ? GBV_SUPPORT_RESOURCES
      : GBV_SUPPORT_RESOURCES.filter((r) => r.category === category);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-2">
        <p className="text-xs font-semibold text-[#5B4B9E]">
          Confidential Support Directory &amp; Ephemeral Checklist
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
          Gender-Based Violence Support Resources
        </h1>
        <p className="text-sm sm:text-base text-[#475569] max-w-2xl leading-relaxed">
          Verified crisis hotlines, medical care guidance, and legal-aid directories. If
          you are in immediate danger, contact local emergency responders directly or use{' '}
          <strong className="text-[#101A33]">Quick Exit</strong> in the top bar at any
          time.
        </p>
      </section>

      <NoticeBanner title="Zero Default Server Retention for Safety Plans">
        To protect people using shared or monitored devices, survivor safety plan
        checklists remain <strong>strictly in-memory in your browser session</strong> and
        are never saved to PostgreSQL or Firestore by default.
      </NoticeBanner>

      {/* Filter */}
      <div
        role="tablist"
        aria-label="Filter support resources"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white border border-[#DDD5F2] w-fit"
      >
        {categories.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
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

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {resources.map((res) => (
          <article
            key={res.id}
            className="rounded-2xl bg-white border border-[#DDD5F2] p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span className="font-medium text-[#5B4B9E]">{res.category}</span>
                <span aria-hidden="true">·</span>
                <span>{res.region}</span>
                <span aria-hidden="true">·</span>
                <span>{res.availability}</span>
              </div>
              <h2 className="text-lg font-bold text-[#101A33]">{res.name}</h2>
              <p className="text-sm text-[#475569] leading-relaxed">{res.description}</p>
            </div>

            <div className="pt-3 border-t border-[#EFEBF9] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#101A33] tabular-nums">
                <Phone className="w-3.5 h-3.5 text-[#5B4B9E] shrink-0" aria-hidden="true" />
                {res.contactLine}
              </span>
              <a
                href={res.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5B4B9E] hover:text-[#483A84] underline underline-offset-2 shrink-0"
              >
                Verified Source
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}
      </div>

      {/* Ephemeral In-Session Safety Plan */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#101A33]">
              Ephemeral Safety Planning Checklist (Not Saved)
            </h2>
            <p className="text-sm text-[#475569]">
              Clears automatically when you close this tab or press Quick Exit.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPlanChecks({})}
            className="px-3.5 py-2 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] self-start sm:self-center cursor-pointer"
          >
            Clear Checklist
          </button>
        </div>

        <div className="space-y-2">
          {EPHEMERAL_PLAN_ITEMS.map((item, idx) => {
            const checked = Boolean(planChecks[idx]);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setPlanChecks((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                className="w-full text-left flex items-start gap-3 p-3.5 rounded-xl border border-[#EFEBF9] hover:bg-[#F8F6FC] transition-colors cursor-pointer"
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
                <span className="text-sm text-[#101A33] leading-relaxed">{item}</span>
              </button>
            );
          })}
        </div>
      </section>

      <CitationList heading="Verified Support & Clinical References" sources={GBV_SOURCES} />
    </div>
  );
}
