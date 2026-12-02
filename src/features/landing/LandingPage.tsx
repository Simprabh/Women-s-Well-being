import { ArrowRight, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { SafeImage } from '../../components/common/SafeImage';
import { useAuth } from '../../context/AuthContext';

interface LandingPageProps {
  onNavigate: (page: PageId) => void;
}

const CAPABILITY_LIST: {
  number: string;
  title: string;
  description: string;
  target: PageId;
}[] = [
  {
    number: '01',
    title: 'Email Registration & Account Privacy',
    description:
      'Email sign-up with confirmation, secure login, password recovery, and private profile isolation enforced by Supabase Row-Level Security.',
    target: 'register',
  },
  {
    number: '02',
    title: 'Emergency SOS & Trusted Contacts',
    description:
      'High-contrast emergency alert workspace with prioritized contact management (clearly labelled Demonstration Mode until verified dispatch integration).',
    target: 'sos',
  },
  {
    number: '03',
    title: 'Self-Defence Education',
    description:
      'Structured situational awareness, assertive verbal boundary setting, and escape mechanics taught calmly with safety-first principles.',
    target: 'self-defence',
  },
  {
    number: '04',
    title: 'Women’s Education & Awareness',
    description:
      'Evidence-grounded modules on digital privacy hygiene, workplace and campus rights, active bystander action, and financial autonomy.',
    target: 'awareness',
  },
  {
    number: '05',
    title: 'Women’s Health & PCOS Tracking',
    description:
      'Verified clinical guidance from WHO, NIH, NHS, and ACOG paired with a structured symptom tracker tested using synthetic health records.',
    target: 'health',
  },
  {
    number: '06',
    title: 'Gender-Based Violence Support',
    description:
      'Verified 24/7 crisis hotlines, legal-aid directories, and an ephemeral in-browser safety plan checklist that avoids leaving server trails.',
    target: 'gbv-support',
  },
  {
    number: '07',
    title: 'Gemini AI Support Assistant',
    description:
      'Topic-focused assistant interface designed for grounded server-side AI guidance with zero default conversation storage.',
    target: 'ai-assistant',
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { session } = useAuth();

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-[#F8F6FC] to-white border-b border-[#EFEBF9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-semibold tracking-wide text-[#5B4B9E]">
                Women’s Safety, Health &amp; Wellbeing Platform
              </p>
              <h1
                className="text-4xl sm:text-5xl font-bold tracking-tight text-[#101A33] leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Practical safety tools and verified health knowledge in one calm space.
              </h1>
              <p className="text-base sm:text-lg text-[#334155] leading-relaxed max-w-xl">
                Safestride brings together personal safety planning, self-defence literacy,
                PCOS health education, and trauma-informed support—built with strict data
                minimization so sensitive information stays protected.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {session ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#101A33] text-white text-sm font-semibold hover:bg-[#1A294D] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Open Dashboard</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#101A33] text-white text-sm font-semibold hover:bg-[#1A294D] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Create Account</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(session ? 'profile' : 'gbv-support')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-[#DDD5F2] bg-white text-[#101A33] text-sm font-semibold hover:bg-[#F8F6FC] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {session ? 'Manage Profile' : 'Public Support Resources'}
                </button>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                <span>Privacy-first defaults</span>
                <span aria-hidden="true">·</span>
                <span>WHO / NIH / UN Women cited</span>
                <span aria-hidden="true">·</span>
                <span>Quick-Exit enabled</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full rounded-2xl overflow-hidden border border-[#DDD5F2] bg-[#EFEBF9] min-h-[280px]">
                <SafeImage
                  src="/src/assets/images/safestride_hero_banner_1795993019867.jpg"
                  alt="Warm, sunlit women's community resource and wellness studio with dark navy armchairs and soft lavender accents"
                  fallbackTitle="Safestride Community & Safety Platform"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Societal Purpose & Privacy Principles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
              Built for safety, dignity, and clinical clarity
            </h2>
            <p className="text-base text-[#334155] leading-relaxed">
              Women often have to piece together fragmented emergency contacts, unverified
              health advice, and complex support directories during stressful moments.
              Safestride unifies these resources while minimizing digital footprints.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-[#DDD5F2] bg-[#F8F6FC] p-5 space-y-2.5">
              <Lock className="w-5 h-5 text-[#5B4B9E]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#101A33]">Minimal Retention</h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                AI chats, precise GPS coordinates, and survivor safety plans are not stored
                on servers by default.
              </p>
            </div>
            <div className="rounded-2xl border border-[#DDD5F2] bg-[#F8F6FC] p-5 space-y-2.5">
              <ShieldCheck className="w-5 h-5 text-[#5B4B9E]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#101A33]">Verified Sources</h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                PCOS and support guides reference WHO, NIH, NHS, ACOG, and UN Women
                publications.
              </p>
            </div>
            <div className="rounded-2xl border border-[#DDD5F2] bg-[#F8F6FC] p-5 space-y-2.5">
              <Sparkles className="w-5 h-5 text-[#5B4B9E]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#101A33]">Dual-DB Design</h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                Private user records belong in PostgreSQL; public educational catalogs live
                in Firestore.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules Overview */}
      <section className="bg-[#F8F6FC] border-t border-[#EFEBF9] py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
                Seven integrated modules across safety, education, and health
              </h2>
              <p className="text-sm sm:text-base text-[#475569]">
                Preview each interface from Day 1. Live database persistence and Gemini AI
                integration are added incrementally across Days 3–7.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-sm font-semibold hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Emergency SOS (Demo)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {CAPABILITY_LIST.map((item) => (
              <button
                key={item.number}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="text-left rounded-2xl border border-[#DDD5F2] bg-white p-6 hover:border-[#5B4B9E] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="space-y-2">
                  <span className="font-mono text-xs font-semibold text-[#5B4B9E] tabular-nums">
                    {item.number}
                  </span>
                  <h3 className="text-lg font-semibold text-[#101A33] group-hover:text-[#5B4B9E] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#101A33]">
                  Open module
                  <ArrowRight className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
