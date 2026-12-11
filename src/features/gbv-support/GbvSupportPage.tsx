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
import { SafeImage } from '../../components/common/SafeImage';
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

  const referenceResources =
    category === 'All'
      ? GBV_SUPPORT_RESOURCES
      : GBV_SUPPORT_RESOURCES.filter((r) => r.category === category);

  const isAuthenticatedQuery =
    gbvResourcesQuery.status !== 'unauthenticated' ||
    helplinesQuery.status !== 'unauthenticated';

  return (
    <div className="space-y-8">
      {/* Editorial Website Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] text-white border border-[#3B2B5E] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-md">
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-4">
          <p className="text-xs font-semibold tracking-wide text-[#F9A8D4]">
            Confidential Helplines &amp; Safety Planning
          </p>
          <h1
            className="text-2xl sm:text-4xl font-bold text-white leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Gender-Based Violence Support Resources
          </h1>
          <p className="text-sm sm:text-base text-[#E2D9F3] leading-relaxed max-w-2xl">
            Verified crisis hotlines, medical care guidance, and legal-aid directories. If
            you are in immediate danger, contact local emergency responders directly or use{' '}
            <strong className="text-white">Quick Exit</strong> in the top bar at any time.
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[240px] bg-[#201633] relative">
          <SafeImage
            src="/src/assets/images/safestride_support_haven_1796832334599.jpg"
            alt="Two women in warm, trusting conversation inside a sunlit community support space"
            fallbackTitle="Gender-Based Violence Support"
            className="w-full h-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F24]/50 via-transparent to-transparent" />
        </div>
      </section>

      <NoticeBanner title="Not Saved on Your Account or Servers">
        To protect people using shared or monitored devices, survivor safety plan
        checklists stay <strong>strictly in your browser session</strong> and are{' '}
        <strong>never saved to your account or our servers</strong>.
      </NoticeBanner>

      {/* Filter */}
      <div
        role="tablist"
        aria-label="Filter support resources"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] w-fit shadow-xs"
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

      {/* Verified Helplines & Support Directory */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[#DDD6FE] dark:border-[#3B2B5E]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E84C88]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
                Verified Support Organizations &amp; Helplines
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#C4B5FD]">
              Verified support directories with confirmed phone numbers and regional
              coverage.
            </p>
          </div>
          {isAuthenticatedQuery && (
            <button
              type="button"
              onClick={() => {
                gbvResourcesQuery.reload();
                helplinesQuery.reload();
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Directory
            </button>
          )}
        </div>

        {!isAuthenticatedQuery && (
          <NoticeBanner title="Sign In for the Full Helpline Directory">
            Sign in to load your full verified crisis helpline and support organization
            directory. Essential support resources remain available below.
          </NoticeBanner>
        )}

        {(gbvResourcesQuery.status === 'loading' || helplinesQuery.status === 'loading') && (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
            Loading verified support organizations and crisis helplines...
          </div>
        )}

        {(gbvResourcesQuery.status === 'unavailable' ||
          helplinesQuery.status === 'unavailable') && (
          <NoticeBanner title="Verified Directory Temporarily Unavailable">
            {helplinesQuery.errorMessage ||
              gbvResourcesQuery.errorMessage ||
              'Additional support listings are temporarily unavailable. Please try again shortly.'}
          </NoticeBanner>
        )}

        {(gbvResourcesQuery.status === 'error' || helplinesQuery.status === 'error') && (
          <NoticeBanner title="Unable to Load Verified Directory">
            {helplinesQuery.errorMessage ||
              gbvResourcesQuery.errorMessage ||
              'An issue occurred while loading support directories.'}
          </NoticeBanner>
        )}

        {isAuthenticatedQuery &&
          gbvResourcesQuery.status === 'empty' &&
          helplinesQuery.status === 'empty' && (
            <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
              No verified helplines or support organizations match this filter right now.
            </div>
          )}

        {helplinesQuery.status === 'page_excluded_has_more' && helplinesQuery.hasMore && (
          <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-3 text-sm text-[#475569] dark:text-[#C4B5FD]">
            <p>Additional verified helplines are available to check.</p>
            <button
              type="button"
              onClick={helplinesQuery.loadMore}
              disabled={helplinesQuery.loadingMore}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
            >
              {helplinesQuery.loadingMore
                ? 'Checking next helpline page...'
                : 'Check next page of helplines'}
            </button>
          </div>
        )}

        {gbvResourcesQuery.status === 'page_excluded_has_more' &&
          gbvResourcesQuery.hasMore && (
            <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5 space-y-3 text-sm text-[#475569] dark:text-[#C4B5FD]">
              <p>Additional verified support organizations are available to check.</p>
              <button
                type="button"
                onClick={gbvResourcesQuery.loadMore}
                disabled={gbvResourcesQuery.loadingMore}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
              >
                {gbvResourcesQuery.loadingMore
                  ? 'Checking next support page...'
                  : 'Check next page of support organizations'}
              </button>
            </div>
          )}

        {helplinesQuery.status === 'ready' && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">
              Verified Helplines
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {helplinesQuery.items.map((helpline) => (
                <article
                  key={helpline.id}
                  className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 flex flex-col justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                      <span className="font-semibold text-[#581845] dark:text-[#E84C88]">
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
                    <h4 className="text-base font-bold text-[#1E293B] dark:text-white">
                      {helpline.title}
                    </h4>
                    <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                      {helpline.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EDE9FE] dark:border-[#3B2B5E] flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#1E293B] dark:text-white tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#E84C88] shrink-0" aria-hidden="true" />
                      {helpline.phone_number}
                      {helpline.text_line ? ` · Text: ${helpline.text_line}` : ''}
                    </span>
                    <a
                      href={helpline.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#6D28D9] dark:text-[#A78BFA] hover:underline underline-offset-2"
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
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
              >
                {helplinesQuery.loadingMore ? 'Loading more...' : 'Load more verified helplines'}
              </button>
            )}
          </div>
        )}

        {gbvResourcesQuery.status === 'ready' && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">
              Verified Support Organizations
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {gbvResourcesQuery.items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 flex flex-col justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                      <span className="font-semibold text-[#581845] dark:text-[#E84C88]">
                        {GBV_CATEGORY_LABELS[item.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.region}</span>
                    </div>
                    <h4 className="text-base font-bold text-[#1E293B] dark:text-white">
                      {item.title}
                    </h4>
                    <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                      {item.summary}
                    </p>
                    <p className="text-xs text-[#334155] dark:text-[#D8CEEE]">
                      Scope: {item.support_scope}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EDE9FE] dark:border-[#3B2B5E] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                    <span>
                      Verified: {item.source_name} ·{' '}
                      {new Date(item.last_verified_at).toLocaleDateString()}
                    </span>
                    <a
                      href={item.access_url ?? item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#6D28D9] dark:text-[#A78BFA] hover:underline underline-offset-2"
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
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-60 cursor-pointer"
              >
                {gbvResourcesQuery.loadingMore
                  ? 'Loading more...'
                  : 'Load more support organizations'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Essential Reference Directory */}
      <section className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#581845] dark:text-[#E84C88]">
            International &amp; National Support Contacts
          </p>
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Essential Helpline Directory
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {referenceResources.map((res) => (
            <article
              key={res.id}
              className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 flex flex-col justify-between gap-4 shadow-xs"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]">
                  <span className="font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
                    {res.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{res.region}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.availability}</span>
                </div>
                <h3 className="text-lg font-bold text-[#1E293B] dark:text-white">{res.name}</h3>
                <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                  {res.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[#EDE9FE] dark:border-[#3B2B5E] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#1E293B] dark:text-white tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#E84C88] shrink-0" aria-hidden="true" />
                  {res.contactLine}
                </span>
                <a
                  href={res.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6D28D9] dark:text-[#A78BFA] hover:underline underline-offset-2 shrink-0"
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
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
              Private Session Safety Checklist (Not Saved)
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
              Clears automatically when you close this tab or press Quick Exit.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPlanChecks({})}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-medium text-[#1E293B] dark:text-white hover:border-[#6D28D9] dark:hover:border-[#A78BFA] self-start sm:self-center cursor-pointer"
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
                aria-pressed={checked}
                onClick={() => setPlanChecks((prev) => ({ ...prev, [idx]: !prev[idx] }))}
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
                <span className="text-sm text-[#1E293B] dark:text-[#F5F3FF] leading-relaxed">
                  {item}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <CitationList heading="Verified Support & Clinical References" sources={GBV_SOURCES} />
    </div>
  );
}
