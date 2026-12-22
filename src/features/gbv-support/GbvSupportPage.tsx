import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabaseClient';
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

const PLAN_ITEMS = [
  'Identify a trusted friend, relative, or neighbour and agree on a brief check-in phrase.',
  'Keep essential identification, prescription details, and emergency phone numbers accessible.',
  'Verify device location sharing and cloud account passwords on a safe device.',
  'Save local crisis hotline numbers under an ordinary contact name if device privacy is limited.',
];

export function GbvSupportPage() {
  const { session } = useAuth();
  return <GbvSupportContent key={session?.user?.id ?? "guest"} />;
}

function GbvSupportContent() {
  const { session } = useAuth();
  const [category, setCategory] = useState<ResourceCategory>('All');
  const [planChecks, setPlanChecks] = useState<Record<number, boolean>>({});

  const [planBusy, setPlanBusy] = useState(false);
  const [planFeedback, setPlanFeedback] = useState('');
  const [saveConsent, setSaveConsent] = useState(false);
  const completedCount = PLAN_ITEMS.filter((_, idx) => planChecks[idx]).length;

  // Explicit actions only. No localStorage, private notes, or automatic rehydration.
  // This uses the existing signed-in Supabase browser client with owner-only RLS.
  async function changeSavedPlan(action: 'load' | 'save' | 'delete') {
    if (!session?.user?.id || !supabase || planBusy || (action === 'save' && !saveConsent)) return;
    if (action === 'delete' && !window.confirm('Delete your saved safety checklist from your account?')) return;
    setPlanBusy(true);
    setPlanFeedback('');
    try {
      const userId = session.user.id;
      if (action === 'load') {
        const { data, error } = await supabase.from('survivor_safety_plans')
          .select('completed_items').eq('user_id', userId).maybeSingle();
        if (error) throw error;
        const checks: Record<number, boolean> = {};
        for (const index of (Array.isArray(data?.completed_items) ? data.completed_items : [])) {
          if (Number.isInteger(index) && index >= 0 && index < PLAN_ITEMS.length) checks[index] = true;
        }
        setPlanChecks(checks);
        setPlanFeedback(data ? 'Your saved checklist has been restored.' : 'No saved checklist yet.');
      } else if (action === 'save') {
        const { error } = await supabase.from('survivor_safety_plans').upsert({
          user_id: userId, completed_items: PLAN_ITEMS.flatMap((_, idx) => planChecks[idx] ? [idx] : []),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });
        if (error) throw error;
        setPlanFeedback('Checklist saved privately to your account.');
        setSaveConsent(false);
      } else {
        const { error } = await supabase.from('survivor_safety_plans').delete().eq('user_id', userId);
        if (error) throw error;
        setPlanChecks({});
        setSaveConsent(false);
        setPlanFeedback('Saved checklist deleted.');
      }
    } catch {
      setPlanFeedback('Unable to access the saved checklist. Your changes have not been confirmed. Please try again.');
    } finally { setPlanBusy(false); }
  }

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

      <NoticeBanner title="Private safety planning">
        By default your checklist remains in this session. You may explicitly save only checked item IDs to your private account.
        On a shared or monitored device, consider leaving it unsaved. Quick Exit does not delete information you have chosen to save.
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
      <section id="gbv-directory" style={{ scrollMarginTop: "12rem" }} className="space-y-5">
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
      <section id="gbv-resources" style={{ scrollMarginTop: "12rem" }} className="space-y-4">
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
      <section id="survivor-checklist" style={{ scrollMarginTop: "12rem" }} className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
              Survivor Safety Plan Checklist
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
              {completedCount} of {PLAN_ITEMS.length} steps completed. Save explicitly if it is safe to do so.
            </p>
          </div>
          <button
            type="button"
            disabled={planBusy}
            onClick={() => { setPlanChecks({}); setPlanFeedback("Current checklist cleared. Any saved copy is unchanged."); }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-medium text-[#1E293B] dark:text-white hover:border-[#6D28D9] dark:hover:border-[#A78BFA] self-start sm:self-center cursor-pointer"
          >
            Clear Current Checklist
          </button>
        </div>

        <div className="space-y-2">
          {PLAN_ITEMS.map((item, idx) => {
            const checked = Boolean(planChecks[idx]);
            return (
              <button
                key={idx}
                type="button"
                aria-pressed={checked}
                disabled={planBusy}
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
        <div role="progressbar" aria-label="Safety checklist completion" aria-valuenow={completedCount} aria-valuemax={PLAN_ITEMS.length} aria-valuemin={0} className="h-2.5 rounded-full bg-[#EDE9FE] dark:bg-[#382650] overflow-hidden">
          <div className="h-full bg-[#15803D] dark:bg-emerald-500" style={{width: `${100 * completedCount / PLAN_ITEMS.length}%`}} />
        </div>
        {session ? (
          <div className="border-t border-[#DDD6FE] dark:border-[#4C3A75] pt-4 space-y-3">
            <label className="flex items-start gap-2 text-sm text-[#334155] dark:text-[#E2D9F3]">
              <input type="checkbox" checked={saveConsent} disabled={planBusy} onChange={e => setSaveConsent(e.target.checked)} className="mt-1 accent-violet-700" />
              I choose to save my checked steps in my account. I understand the saved copy remains until I delete it.
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!saveConsent || planBusy} onClick={() => void changeSavedPlan('save')} className="px-4 py-2.5 rounded-lg bg-[#6D28D9] text-white text-sm font-semibold disabled:opacity-50">Save checklist privately</button>
              <button type="button" disabled={planBusy} onClick={() => void changeSavedPlan('load')} className="px-4 py-2.5 rounded-lg border border-[#C4B5FD] text-sm text-[#1E293B] dark:text-white">Load saved checklist</button>
              <button type="button" disabled={planBusy} onClick={() => void changeSavedPlan('delete')} className="px-4 py-2.5 rounded-lg border border-red-300 text-red-700 dark:text-red-300 text-sm">Delete saved checklist</button>
            </div>
          </div>
        ) : <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">Sign in if you want to save your checklist privately.</p>}
        {planFeedback && <p role="status" className="text-sm text-[#334155] dark:text-[#E2D9F3]">{planFeedback}</p>}
      </section>

      <CitationList heading="Verified Support & Clinical References" sources={GBV_SOURCES} />
    </div>
  );
}
