import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Phone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { GBV_SOURCES, GBV_SUPPORT_RESOURCES } from '../../data/day1Placeholders';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { CitationList } from '../../components/common/CitationList';
import { useVerifiedResources } from '../../hooks/useVerifiedResources';
import type {
  GbvSupportCategory,
  HelplineCategory,
  VerifiedGbvSupportResource,
  VerifiedHelplineResource,
} from '../../types/safestride';

type ResourceCategory =
  | 'All'
  | 'National Hotline'
  | 'Counseling'
  | 'Legal Aid'
  | 'Medical & Shelter';

const FILTER_TO_GBV_CATEGORY: Record<ResourceCategory, GbvSupportCategory | null> = {
  All: null,
  'National Hotline': 'crisis_support',
  Counseling: 'counseling',
  'Legal Aid': 'legal_aid',
  'Medical & Shelter': 'medical_shelter',
};

const FILTER_TO_HELPLINE_CATEGORY: Record<ResourceCategory, HelplineCategory | null> = {
  All: null,
  'National Hotline': 'national_hotline',
  Counseling: 'domestic_violence',
  'Legal Aid': 'legal_aid',
  'Medical & Shelter': 'medical_emergency_referral',
};

const GBV_CATEGORY_LABELS: Record<GbvSupportCategory, string> = {
  crisis_support: 'Crisis Support',
  counseling: 'Counseling',
  legal_aid: 'Legal Aid',
  medical_shelter: 'Medical & Shelter',
  safety_planning: 'Safety Planning',
};

const HELPLINE_CATEGORY_LABELS: Record<HelplineCategory, string> = {
  national_hotline: 'National Hotline',
  sexual_assault_support: 'Sexual Assault Support',
  domestic_violence: 'Domestic Violence',
  legal_aid: 'Legal Aid',
  medical_emergency_referral: 'Medical Emergency Referral',
};

const EPHEMERAL_PLAN_ITEMS = [
  'Identify a trusted friend, relative, or neighbour and agree on a brief check-in phrase.',
  'Keep essential identification, prescription details, and emergency phone numbers accessible.',
  'Verify device location sharing and cloud account passwords on a safe device.',
  'Save local crisis hotline numbers under an ordinary contact name if device privacy is limited.',
];

export function GbvSupportPage() {
  const [category, setCategory] = useState<ResourceCategory>('All');
  const [planChecks, setPlanChecks] = useState<Record<number, boolean>>({});

  const gbvResourcesQuery = useVerifiedResources<VerifiedGbvSupportResource>({
    endpoint: '/api/resources/gbv-support',
    category: FILTER_TO_GBV_CATEGORY[category],
    limit: 10,
  });

  const helplinesQuery = useVerifiedResources<VerifiedHelplineResource>({
    endpoint: '/api/resources/helplines',
    category: FILTER_TO_HELPLINE_CATEGORY[category],
    limit: 10,
  });

  const categories: ResourceCategory[] = [
    'All',
    'National Hotline',
    'Counseling',
    'Legal Aid',
    'Medical & Shelter',
  ];

  const placeholderResources =
    category === 'All'
      ? GBV_SUPPORT_RESOURCES
      : GBV_SUPPORT_RESOURCES.filter((r) => r.category === category);

  const isAuthenticatedQuery =
    gbvResourcesQuery.status !== 'unauthenticated' ||
    helplinesQuery.status !== 'unauthenticated';

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-2">
        <p className="text-xs font-semibold text-[#5B4B9E]">
          Confidential Support Directory (Firestore) &amp; Ephemeral Checklist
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

      {/* Verified Firestore GBV Support & Helplines */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#101A33]">
                Verified Support Organizations &amp; Helplines (Firestore)
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569]">
              Queried via <code className="font-mono text-xs">/api/resources/gbv-support</code>{' '}
              and <code className="font-mono text-xs">/api/resources/helplines</code>. Only
              verified records with real contact numbers and countries/regions are shown.
            </p>
          </div>
          {isAuthenticatedQuery && (
            <button
              type="button"
              onClick={() => {
                gbvResourcesQuery.reload();
                helplinesQuery.reload();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Directory
            </button>
          )}
        </div>

        {!isAuthenticatedQuery && (
          <NoticeBanner title="Sign In to Query Verified Helplines &amp; Support Directories">
            Sign in to load verified Firestore support resources and helpline records. Day 1
            demonstration reference cards remain visible below.
          </NoticeBanner>
        )}

        {(gbvResourcesQuery.status === 'loading' || helplinesQuery.status === 'loading') && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            Loading verified GBV support directories and helplines from Firestore...
          </div>
        )}

        {(gbvResourcesQuery.status === 'unavailable' ||
          helplinesQuery.status === 'unavailable') && (
          <NoticeBanner title="Verified Support Directory Unavailable (HTTP 503)">
            {helplinesQuery.errorMessage ||
              gbvResourcesQuery.errorMessage ||
              'Server-side Firestore credentials are not configured or Firestore is temporarily unreachable.'}
          </NoticeBanner>
        )}

        {(gbvResourcesQuery.status === 'error' || helplinesQuery.status === 'error') && (
          <NoticeBanner title="Unable to Load Verified Support Directory">
            {helplinesQuery.errorMessage ||
              gbvResourcesQuery.errorMessage ||
              'An error occurred while loading verified support resources.'}
          </NoticeBanner>
        )}

        {isAuthenticatedQuery &&
          gbvResourcesQuery.status === 'empty' &&
          helplinesQuery.status === 'empty' && (
            <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
              No published, verified helplines or GBV support documents are currently
              stored in Firestore for this filter.
            </div>
          )}

        {helplinesQuery.status === 'page_excluded_has_more' && helplinesQuery.hasMore && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 space-y-3 text-sm text-[#475569]">
            <p>
              No eligible helplines appeared on the current page after runtime verification
              filtering, but additional helpline records remain in Firestore.
            </p>
            <button
              type="button"
              onClick={helplinesQuery.loadMore}
              disabled={helplinesQuery.loadingMore}
              className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#EFEBF9]/40 disabled:opacity-60 cursor-pointer"
            >
              {helplinesQuery.loadingMore
                ? 'Checking next helpline page...'
                : 'Check next page of helplines'}
            </button>
          </div>
        )}

        {gbvResourcesQuery.status === 'page_excluded_has_more' &&
          gbvResourcesQuery.hasMore && (
            <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 space-y-3 text-sm text-[#475569]">
              <p>
                No eligible support organizations appeared on the current page after runtime
                verification filtering, but additional records remain in Firestore.
              </p>
              <button
                type="button"
                onClick={gbvResourcesQuery.loadMore}
                disabled={gbvResourcesQuery.loadingMore}
                className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#EFEBF9]/40 disabled:opacity-60 cursor-pointer"
              >
                {gbvResourcesQuery.loadingMore
                  ? 'Checking next support page...'
                  : 'Check next page of support organizations'}
              </button>
            </div>
          )}

        {helplinesQuery.status === 'ready' && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#101A33]">Verified Helplines</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {helplinesQuery.items.map((helpline) => (
                <article
                  key={helpline.id}
                  className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#5B4B9E]">
                        {HELPLINE_CATEGORY_LABELS[helpline.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{helpline.country_or_region}</span>
                      <span aria-hidden="true">·</span>
                      <span>{helpline.availability}</span>
                      {helpline.is_toll_free && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Toll-Free</span>
                        </>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-[#101A33]">{helpline.title}</h4>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {helpline.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#DDD5F2] flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#101A33] tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#5B4B9E] shrink-0" aria-hidden="true" />
                      {helpline.phone_number}
                      {helpline.text_line ? ` · Text: ${helpline.text_line}` : ''}
                    </span>
                    <a
                      href={helpline.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#5B4B9E] hover:text-[#483A84] underline underline-offset-2"
                    >
                      {helpline.source_name}
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
            {helplinesQuery.hasMore && (
              <button
                type="button"
                onClick={helplinesQuery.loadMore}
                disabled={helplinesQuery.loadingMore}
                className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
              >
                {helplinesQuery.loadingMore ? 'Loading more...' : 'Load more verified helplines'}
              </button>
            )}
          </div>
        )}

        {gbvResourcesQuery.status === 'ready' && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#101A33]">
              Verified Support Organizations
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {gbvResourcesQuery.items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#5B4B9E]">
                        {GBV_CATEGORY_LABELS[item.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.region}</span>
                    </div>
                    <h4 className="text-base font-bold text-[#101A33]">{item.title}</h4>
                    <p className="text-sm text-[#475569] leading-relaxed">{item.summary}</p>
                    <p className="text-xs text-[#334155]">Scope: {item.support_scope}</p>
                  </div>

                  <div className="pt-3 border-t border-[#DDD5F2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span>
                      Verified: {item.source_name} ·{' '}
                      {new Date(item.last_verified_at).toLocaleDateString()}
                    </span>
                    <a
                      href={item.access_url ?? item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#5B4B9E] hover:text-[#483A84] underline underline-offset-2"
                    >
                      Official Source
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
            {gbvResourcesQuery.hasMore && (
              <button
                type="button"
                onClick={gbvResourcesQuery.loadMore}
                disabled={gbvResourcesQuery.loadingMore}
                className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
              >
                {gbvResourcesQuery.loadingMore
                  ? 'Loading more...'
                  : 'Load more verified support resources'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Explicitly Separated Day 1 Static Reference Previews */}
      <section className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#64748B]">
            Day 1 Static Demonstration Preview (Placeholder UI Content — Not Live Firestore Data)
          </p>
          <h2 className="text-lg font-bold text-[#101A33]">
            Reference Directory Previews
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {placeholderResources.map((res) => (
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
                  <span aria-hidden="true">·</span>
                  <span>Day 1 Preview</span>
                </div>
                <h3 className="text-lg font-bold text-[#101A33]">{res.name}</h3>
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
                  Reference Source
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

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
