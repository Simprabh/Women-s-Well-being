import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  HeartHandshake,
  Lock,
  MessageSquareHeart,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { SafeImage } from '../../components/common/SafeImage';
import { useAuth } from '../../context/AuthContext';

interface LandingPageProps {
  onNavigate: (page: PageId) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { session } = useAuth();

  return (
    <div className="bg-[#F5F3FF] dark:bg-[#160F24] text-[#1E293B] dark:text-[#F5F3FF]">
      {/* 1. Editorial Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] text-white border-b border-[#3B2B5E]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 w-[420px] h-[420px] rounded-full bg-[#E84C88]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 w-[380px] h-[380px] rounded-full bg-[#6D28D9]/25 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Editorial Headline Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#F9A8D4]">
                <ShieldCheck className="w-4 h-4 text-[#E84C88]" aria-hidden="true" />
                <span>Women’s Safety, Health &amp; Wellbeing Platform</span>
              </div>

              <div className="space-y-4">
                <h1
                  className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]"
                  style={{ textWrap: 'balance' }}
                >
                  SafeStride — Your Safety. Your Strength. Your Journey.
                </h1>
                <p className="text-lg sm:text-2xl font-semibold text-[#C4B5FD]">
                  Stay connected. Stay informed. Stay empowered.
                </p>
              </div>

              <p className="text-base text-[#E2D9F3] leading-relaxed max-w-xl">
                A dedicated women’s safety and health companion uniting emergency alert
                practice, trusted contacts, self-defence literacy, clinically cited PCOS
                education, and confidential support directories — built around strict privacy.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                {session ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="min-h-[46px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E84C88] hover:bg-[#D63372] text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Open Your Workspace</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="min-h-[46px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E84C88] hover:bg-[#D63372] text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Get Started Free</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate(session ? 'sos' : 'gbv-support')}
                  className={`min-h-[46px] inline-flex items-center gap-2 px-6 py-3 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    session
                      ? 'border-[#DC2626] bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                      : 'border-[#A78BFA]/40 bg-white/10 hover:bg-white/15 text-white'
                  }`}
                >
                  {session ? 'Emergency SOS (Demo)' : 'Explore Support Resources'}
                </button>
              </div>

              <div className="pt-3 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#DDD6FE]">
                <span>Consent-only safety sharing</span>
                <span aria-hidden="true">·</span>
                <span>WHO, NIH, NHS &amp; UN Women cited</span>
                <span aria-hidden="true">·</span>
                <span>One-click Quick Exit</span>
              </div>
            </div>

            {/* Editorial Photography Frame */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-[#A78BFA]/30 bg-[#201633] shadow-2xl aspect-[16/10] sm:aspect-[16/9]">
                <SafeImage
                  src="/src/assets/images/safestride_hero_stride_1796832334631.jpg"
                  alt="Diverse women walking side by side with calm confidence along a twilight urban boulevard"
                  fallbackTitle="SafeStride — Confidence & Personal Safety"
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F24]/75 via-[#160F24]/15 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-2 text-xs text-[#F5F3FF]">
                  <span className="font-medium">
                    Public Educational Guides + Private Safety Workspace
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('self-defence')}
                    className="inline-flex items-center gap-1 font-semibold text-[#F9A8D4] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Browse Public Guides</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Personal Safety, Emergency Assistance & Trusted Contacts (Alternating Editorial Split) */}
      <section className="bg-white dark:bg-[#1B122C] border-b border-[#DDD6FE] dark:border-[#3B2B5E] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#EDE9FE] dark:bg-[#201633] shadow-md aspect-[4/3]">
                <SafeImage
                  src="/src/assets/images/safestride_connected_trust_1796832335668.jpg"
                  alt="Woman standing calmly in a well-lit twilight courtyard holding her phone"
                  fallbackTitle="Personal Safety & Trusted Contacts"
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F24]/55 via-transparent to-transparent" />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-[#581845] dark:text-[#E84C88]">
                  Personal Safety &amp; Trusted Circle
                </p>
                <h2
                  className="text-2xl sm:text-4xl font-bold text-[#1E293B] dark:text-white leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Emergency SOS practice and prioritized trusted contacts
                </h2>
                <p className="text-base text-[#475569] dark:text-[#D8CEEE] leading-relaxed">
                  Prepare calmly inside a private workspace. Practice alert workflows in
                  Demonstration Mode, or opt into consent-based Personal Safety check-ins with
                  your verified trusted contacts.
                </p>
              </div>

              <div className="divide-y divide-[#EDE9FE] dark:divide-[#3B2B5E] border-y border-[#EDE9FE] dark:border-[#3B2B5E]">
                <div className="py-4 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-[#1E293B] dark:text-white">
                      Personal Safety &amp; Emergency SOS (Demonstration Mode)
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                      Switch between risk-free Demonstration Mode (simulated events with zero GPS
                      or real emails) and consent-based Personal Safety Mode (live GPS mapping,
                      automatic alerts, and temporary share links for verified contacts—without
                      dispatching official responders).
                    </p>
                  </div>
                </div>

                <div className="py-4 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] dark:bg-[#2D2047] text-[#6D28D9] dark:text-[#A78BFA] flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-[#1E293B] dark:text-white">
                      Up to 5 Prioritized Trusted Contacts
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                      Organize contacts from Priority 1 to 5, send email verification invitations
                      for explicit recipient consent, and manage active readiness at any time.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(session ? 'sos' : 'register')}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{session ? 'Open Emergency SOS (Demo)' : 'Set Up Your Safety Workspace'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Women's Health & PCOS + Self-Defence Education (Asymmetric Dual Editorial Band) */}
      <section className="py-16 lg:py-20 border-b border-[#DDD6FE] dark:border-[#3B2B5E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wide text-[#581845] dark:text-[#E84C88]">
              Knowledge &amp; Everyday Strength
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold text-[#1E293B] dark:text-white">
              Health literacy and practical self-defence education
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* PCOS & Women's Health Feature */}
            <article className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] overflow-hidden flex flex-col shadow-xs">
              <div className="aspect-[4/3] bg-[#EDE9FE] dark:bg-[#2D2047] overflow-hidden">
                <SafeImage
                  src="/src/assets/images/safestride_pcos_wellness_1795993019483.jpg"
                  alt="Open wellness journal with dried lavender and herbal tea on pale stone surface"
                  fallbackTitle="Women’s Health & PCOS Literacy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#E84C88]">
                    <Activity className="w-4 h-4" aria-hidden="true" />
                    <span>Women’s Health &amp; PCOS</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-white">
                    Verified PCOS guides &amp; sample symptom trends
                  </h3>
                  <p className="text-sm sm:text-base text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                    Read evidence-based information from WHO, NIH, NHS, and ACOG alongside
                    interactive pain, fatigue, and cycle-length trend charts powered by clearly
                    labeled synthetic sample data. Health content supports education only and never
                    replaces clinical diagnosis.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(session ? 'health' : 'register')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:text-[#581845] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span>{session ? 'Open Health & PCOS Workspace' : 'Create Account to Explore Health Charts'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>

            {/* Self-Defence Feature */}
            <article className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] overflow-hidden flex flex-col shadow-xs">
              <div className="aspect-[4/3] bg-[#EDE9FE] dark:bg-[#2D2047] overflow-hidden">
                <SafeImage
                  src="/src/assets/images/safestride_self_defence_1795993020253.jpg"
                  alt="Women practicing balanced verbal boundary stance on padded training mats"
                  fallbackTitle="Self-Defence Education"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
                    <Shield className="w-4 h-4" aria-hidden="true" />
                    <span>Public Resource · Always Accessible</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-white">
                    Self-defence awareness &amp; boundary scripts
                  </h3>
                  <p className="text-sm sm:text-base text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                    Browse calm, structured modules on situational awareness, confident verbal
                    boundary setting, escape fundamentals, and personal safety planning — accessible
                    publicly without signing in.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('self-defence')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:text-[#581845] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Explore Self-Defence Guides</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 4. GBV Awareness & Support + AI-Powered Guidance */}
      <section className="bg-white dark:bg-[#1B122C] border-b border-[#DDD6FE] dark:border-[#3B2B5E] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-[#581845] dark:text-[#E84C88]">
                  Gender-Based Violence Awareness &amp; Support
                </p>
                <h2
                  className="text-2xl sm:text-4xl font-bold text-[#1E293B] dark:text-white leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Verified support directories, rights education, and global context
                </h2>
                <p className="text-base text-[#475569] dark:text-[#D8CEEE] leading-relaxed">
                  Access crisis hotlines, counseling referrals, legal-aid directories, and
                  non-ranking global GBV context published by UN Women, WHO, and World Bank
                  institutions.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('gbv-support')}
                  className="text-left rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF]/70 dark:bg-[#201633] p-5 space-y-2 hover:border-[#581845] dark:hover:border-[#E84C88] transition-colors cursor-pointer group"
                >
                  <HeartHandshake className="w-5 h-5 text-[#E84C88]" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-[#1E293B] dark:text-white group-hover:text-[#581845] dark:group-hover:text-[#F9A8D4]">
                    GBV Support &amp; Helplines
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                    Public hotline directories and session-only safety checklists never stored on
                    servers.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('awareness')}
                  className="text-left rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF]/70 dark:bg-[#201633] p-5 space-y-2 hover:border-[#6D28D9] dark:hover:border-[#A78BFA] transition-colors cursor-pointer group"
                >
                  <BookOpen className="w-5 h-5 text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-[#1E293B] dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-[#A78BFA]">
                    Rights &amp; Digital Safety
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                    Digital privacy steps, workplace and campus rights, and active bystander guides.
                  </p>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('gbv-analytics')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:text-[#581845] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                  <span>Explore Global GBV Insights</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Dual Visual Stack for Support + Awareness */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl overflow-hidden border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#EDE9FE] dark:bg-[#201633] aspect-[4/3] sm:aspect-[3/4]">
                <SafeImage
                  src="/src/assets/images/safestride_support_haven_1796832334599.jpg"
                  alt="Two women in warm, trusting conversation inside a calm support room"
                  fallbackTitle="Confidential Support Guidance"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="rounded-2xl overflow-hidden border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#EDE9FE] dark:bg-[#201633] aspect-[4/3] sm:aspect-[3/4]">
                <SafeImage
                  src="/src/assets/images/safestride_awareness_studio_1796832336180.jpg"
                  alt="Diverse women reading rights and education guides together in a modern library"
                  fallbackTitle="Women's Education & Awareness"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* AI-Powered Guidance Banner Card */}
          <div className="rounded-2xl bg-[#F5F3FF] dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
                <MessageSquareHeart className="w-4 h-4 text-[#E84C88]" aria-hidden="true" />
                <span>AI-Powered Educational Guidance</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-white">
                Calm, grounded Q&amp;A with strict privacy and safety boundaries
              </h3>
              <p className="text-sm sm:text-base text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
                Ask questions about personal safety planning, PCOS literacy, or verified regional
                support services inside your signed-in workspace. Questions are checked for immediate
                crisis escalation and medical boundaries, grounded strictly in verified institutional
                resources, and never persisted to a chat log by default.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <button
                type="button"
                onClick={() => onNavigate(session ? 'ai-assistant' : 'register')}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{session ? 'Open AI Safety Assistant' : 'Sign Up to Ask the Assistant'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Privacy & Responsible Technology Commitment */}
      <section className="bg-[#160F24] text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold tracking-wide text-[#F9A8D4]">
                Privacy &amp; Responsible Technology
              </p>
              <h2
                className="text-2xl sm:text-4xl font-bold text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Thoughtful safeguards designed for real-world discretion
              </h2>
            </div>
            <div className="lg:col-span-5 flex lg:justify-end">
              <button
                type="button"
                onClick={() => onNavigate(session ? 'dashboard' : 'register')}
                className="min-h-[44px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E84C88] hover:bg-[#D63372] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{session ? 'Go to Workspace' : 'Create Free Account'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-[#3B2B5E] bg-[#201633] p-6 space-y-3">
              <Lock className="w-5 h-5 text-[#A78BFA]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-white">Data Minimization Defaults</h3>
              <p className="text-sm text-[#C4B5FD] leading-relaxed">
                AI assistant conversations and survivor safety checklists are not saved on our
                servers. Device coordinates are recorded only during explicit-consent Personal
                Safety sessions with automatic expiration and instant revocation.
              </p>
            </div>

            <div className="rounded-2xl border border-[#3B2B5E] bg-[#201633] p-6 space-y-3">
              <ShieldAlert className="w-5 h-5 text-[#E84C88]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-white">Honest Safety Boundaries</h3>
              <p className="text-sm text-[#C4B5FD] leading-relaxed">
                Emergency SOS separates Demonstration Mode from consent-based Personal Safety Mode,
                and never dispatches official responders. Quick Exit clears active screen state
                immediately, while reminding you it cannot erase browser history.
              </p>
            </div>

            <div className="rounded-2xl border border-[#3B2B5E] bg-[#201633] p-6 space-y-3">
              <ShieldCheck className="w-5 h-5 text-[#A78BFA]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-white">Cited Institutional Sources</h3>
              <p className="text-sm text-[#C4B5FD] leading-relaxed">
                Health literacy, GBV support directories, and global trend summaries reference
                publications from WHO, NIH, NHS, ACOG, UN Women, and World Bank without fabricated
                statistics.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
