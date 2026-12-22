import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Car,
  HeartHandshake,
  Lock,
  MessageSquareHeart,
  Shield,
  ShieldAlert,
  UserCog,
  Users,
} from 'lucide-react';
import type { EmergencyContact, PageId } from '../../types/safestride';
import { SafeImage } from '../../components/common/SafeImage';
import { useAuth } from '../../context/AuthContext';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
}

const EXPLORE_SPACES: {
  id: PageId;
  title: string;
  subtitle: string;
  icon: typeof Shield;
}[] = [
  {
    id: 'self-defence',
    title: 'Self-Defence Education',
    subtitle: 'Situational awareness, verbal boundaries, and escape checklists.',
    icon: Shield,
  },
  {
    id: 'awareness',
    title: 'Women’s Awareness & My Learning',
    subtitle: 'Self-paced safety & health modules, progress tracking, and verified guides.',
    icon: BookOpen,
  },
  {
    id: 'gbv-support',
    title: 'GBV Crisis Support',
    subtitle: 'Verified helplines, legal-aid directories, and session-only checklists.',
    icon: HeartHandshake,
  },
  {
    id: 'gbv-analytics',
    title: 'Global GBV Insights',
    subtitle: 'Verified multi-country indicators from WHO, UN Women, and World Bank.',
    icon: BarChart3,
  },
  {
    id: 'saferide',
    title: 'SafeRide Shared Mobility',
    subtitle: 'Opt-in women-focused community carpooling prototype with safety guidelines.',
    icon: Car,
  },
  {
    id: 'profile',
    title: 'Profile & Appearance',
    subtitle: 'Language settings, discreet mode toggle, and light or dark display theme.',
    icon: UserCog,
  },
];

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { session, profile } = useAuth();
  const [activeContactsCount, setActiveContactsCount] = useState<number | null>(null);
  const [totalContactsCount, setTotalContactsCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const token = session?.access_token;
    if (!token || typeof fetch !== 'function') {
      return;
    }

    fetch('/api/contacts', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { contacts?: EmergencyContact[] } | null) => {
        if (!active || !data?.contacts) return;
        setTotalContactsCount(data.contacts.length);
        setActiveContactsCount(data.contacts.filter((c) => c.is_active).length);
      })
      .catch(() => {
        // Silent degradation if offline or unavailable
      });

    return () => {
      active = false;
    };
  }, [session?.access_token]);

  const greetingName =
    profile && !profile.discreet_mode_enabled ? profile.full_name : null;

  return (
    <div className="space-y-6">
      {/* Command Center Split Hero: Safety Overview + Circular SOS Trigger */}
      <section id="overview" style={{ scrollMarginTop: "12rem" }} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Welcome & Personal Safety Overview */}
        <div className="xl:col-span-7 rounded-2xl bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] text-white border border-[#3B2B5E] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-md">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wide text-[#F9A8D4]">
              Personal Safety &amp; Wellbeing Workspace
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              {greetingName ? `Welcome, ${greetingName}` : 'SafeStride Workspace'}
            </h1>
            <p className="text-sm sm:text-base text-[#E2D9F3] leading-relaxed max-w-xl">
              Your calm workspace for simulated and consent-based emergency readiness, verified
              trusted circle management, health literacy, and support guidance.
            </p>
          </div>

          {/* Unboxed Status Metrics Strip separated by hairline border */}
          <div className="pt-5 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#C4B5FD]">
                <Users className="w-3.5 h-3.5 text-[#E84C88]" aria-hidden="true" />
                <span>Trusted Contacts</span>
              </div>
              <p className="text-sm font-semibold text-white tabular-nums">
                {activeContactsCount !== null && totalContactsCount !== null
                  ? `${activeContactsCount} active of ${totalContactsCount}`
                  : 'Up to 5 private contacts'}
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#C4B5FD]">
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                <span>SOS Alert Mode</span>
              </div>
              <p className="text-sm font-semibold text-white">Consent-Based Personal Safety</p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#C4B5FD]">
                <Lock className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Session Privacy</span>
              </div>
              <p className="text-sm font-semibold text-white">
                {profile?.discreet_mode_enabled ? 'Discreet Header On' : 'Quick Exit Ready'}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Focal Circular Emergency SOS Quick-Launch Card */}
        <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 flex flex-col items-center justify-between text-center gap-4 shadow-xs">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#DC2626] dark:text-red-400">
              Consent-Based Personal Safety
            </p>
            <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
              Emergency SOS &amp; Trusted Circle
            </h2>
          </div>

          <div className="relative flex items-center justify-center py-1">
            <span
              aria-hidden="true"
              className="sos-trigger-ring absolute w-36 h-36 rounded-full bg-[#DC2626]/20 pointer-events-none"
            />
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="relative w-32 h-32 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] text-white shadow-lg flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:ring-4 focus-visible:ring-red-300"
            >
              <ShieldAlert className="w-8 h-8" aria-hidden="true" />
              <span className="text-sm font-bold tracking-tight">Open SOS</span>
            </button>
          </div>

          <p className="text-xs text-[#475569] dark:text-[#C4B5FD] leading-relaxed max-w-xs">
            Activate consent-based alerts for verified trusted contacts. Never contacts live emergency responders.
          </p>
        </div>
      </section>

      {/* Featured Interactive Tools (Health & PCOS + AI Assistant) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <button
          type="button"
          onClick={() => onNavigate('health')}
          className="lg:col-span-7 text-left rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] hover:border-[#E84C88] dark:hover:border-[#E84C88] overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch transition-colors cursor-pointer group shadow-xs"
        >
          <div className="sm:col-span-5 min-h-[160px] bg-[#EDE9FE] dark:bg-[#2D2047]">
            <SafeImage
              src="/src/assets/images/safestride_pcos_wellness_1795993019483.jpg"
              alt="Wellness journal with lavender sprigs and herbal tea"
              fallbackTitle="Women’s Health & PCOS"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E84C88]">
                <Activity className="w-4 h-4" aria-hidden="true" />
                <span>Women’s Health &amp; PCOS</span>
              </div>
              <h2 className="text-lg font-bold text-[#1E293B] dark:text-white group-hover:text-[#581845] dark:group-hover:text-[#F9A8D4] transition-colors">
                Symptom Trends &amp; Clinical Literacy
              </h2>
              <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                Explore WHO, NIH, NHS, and ACOG guidance alongside interactive cycle and pain
                charts using sample records.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#581845] dark:text-[#F9A8D4]">
              Open Health &amp; PCOS
              <ArrowRight
                className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ai-assistant')}
          className="lg:col-span-5 text-left rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] p-6 flex flex-col justify-between gap-5 transition-colors cursor-pointer group shadow-xs"
        >
          <div className="space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] dark:bg-[#2D2047] text-[#6D28D9] dark:text-[#A78BFA] flex items-center justify-center">
              <MessageSquareHeart className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
              Private Educational Assistant
            </p>
            <h2 className="text-lg font-bold text-[#1E293B] dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-[#A78BFA] transition-colors">
              Ask the AI Safety &amp; Wellbeing Guide
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
              Get grounded answers from verified support directories and clinical resources — with
              zero chat history saved by default.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
            Start a private question
            <ArrowRight
              className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </button>
      </section>

      {/* Supporting Knowledge & Account Spaces */}
      <section id="dashboard-features" style={{ scrollMarginTop: "12rem" }} className="space-y-3">
        <h2 className="text-sm font-semibold text-[#581845] dark:text-[#E84C88]">
          Education, Support &amp; Settings
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXPLORE_SPACES.map((space) => {
            const Icon = space.icon;
            return (
              <button
                key={space.id}
                type="button"
                onClick={() => onNavigate(space.id)}
                className="text-left rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] p-5 flex items-start justify-between gap-3 transition-colors cursor-pointer group"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F5F3FF] dark:bg-[#2D2047] text-[#6D28D9] dark:text-[#A78BFA] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[#1E293B] dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-[#A78BFA] transition-colors">
                      {space.title}
                    </h3>
                    <p className="text-xs text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                      {space.subtitle}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="w-4 h-4 shrink-0 mt-0.5 text-[#6D28D9] dark:text-[#A78BFA] transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
