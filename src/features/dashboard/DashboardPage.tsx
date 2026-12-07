import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  HeartHandshake,
  MessageSquare,
  Shield,
  ShieldAlert,
  UserCog,
} from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useAuth } from '../../context/AuthContext';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
}

const MODULES: {
  id: PageId;
  title: string;
  subtitle: string;
  icon: typeof Shield;
  emergency?: boolean;
}[] = [
  {
    id: 'sos',
    title: 'Emergency SOS (Demonstration Mode)',
    subtitle:
      'PostgreSQL emergency contacts and atomic simulated SOS history (no real alerts or GPS).',
    icon: ShieldAlert,
    emergency: true,
  },
  {
    id: 'self-defence',
    title: 'Self-Defence Education',
    subtitle: 'Situational awareness, verbal boundary scripts, and escape mechanics.',
    icon: Shield,
  },
  {
    id: 'awareness',
    title: 'Women’s Education & Awareness',
    subtitle: 'Digital privacy, campus/workplace rights, and bystander action.',
    icon: BookOpen,
  },
  {
    id: 'health',
    title: 'Women’s Health & PCOS',
    subtitle: 'Verified PCOS education and synthetic PostgreSQL symptom analytics.',
    icon: Activity,
  },
  {
    id: 'gbv-support',
    title: 'GBV Victim Support',
    subtitle: 'Verified support directories and non-persisted safety checklist.',
    icon: HeartHandshake,
  },
  {
    id: 'gbv-analytics',
    title: 'GBV Indicator Analytics',
    subtitle: 'Interactive World Bank & verified institutional statistics from PostgreSQL.',
    icon: BarChart3,
  },
  {
    id: 'ai-assistant',
    title: 'Gemini AI Assistant',
    subtitle: 'Chat UI preview (live Gemini API connection scheduled next).',
    icon: MessageSquare,
  },
  {
    id: 'profile',
    title: 'Profile & Privacy Settings',
    subtitle: 'Manage your PostgreSQL user profile and data-minimization preferences.',
    icon: UserCog,
  },
];

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { profile } = useAuth();
  const greetingName =
    profile && !profile.discreet_mode_enabled ? profile.full_name : null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            {greetingName ? `Welcome, ${greetingName}` : 'Safestride Workspace'}
          </h1>
          <p className="text-sm sm:text-base text-[#475569] max-w-2xl">
            Navigate calmly across safety tools, verified education modules, and synthetic
            health tracking previews.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('sos')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] text-white text-sm font-semibold hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          <span>Emergency SOS (Demo)</span>
        </button>
      </div>

      <NoticeBanner title="Day 6 Integration Status — Interactive GBV &amp; PCOS Analytics">
        Supabase authentication, PostgreSQL user profiles, emergency contacts, atomic
        Demonstration Mode SOS, server-mediated Firestore resource APIs, PostgreSQL GBV
        analytics, and synthetic PCOS symptom analytics are integrated. Gemini AI assistant
        integration proceeds next.
      </NoticeBanner>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onNavigate(mod.id)}
              className={`text-left rounded-2xl border p-5 transition-colors flex items-start justify-between gap-4 cursor-pointer ${
                mod.emergency
                  ? 'bg-red-50/50 border-red-200 hover:border-[#DC2626]'
                  : 'bg-white border-[#DDD5F2] hover:border-[#5B4B9E]'
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    mod.emergency
                      ? 'bg-red-100 text-[#DC2626]'
                      : 'bg-[#EFEBF9] text-[#5B4B9E]'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[#101A33]">{mod.title}</h2>
                  <p className="text-sm text-[#475569] leading-relaxed">{mod.subtitle}</p>
                </div>
              </div>
              <ArrowRight
                className={`w-4 h-4 shrink-0 mt-1 ${
                  mod.emergency ? 'text-[#DC2626]' : 'text-[#5B4B9E]'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
