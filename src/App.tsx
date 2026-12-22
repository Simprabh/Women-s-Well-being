import { lazy, Suspense, useEffect, useState } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import type { FooterDialogId, PageId } from './types/safestride';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { TopNav } from './components/layout/TopNav';
import { DashboardShell } from './components/layout/DashboardShell';
import { Footer } from './components/layout/Footer';
import { InfoModal } from './features/legal/InfoModal';
import { LandingPage } from './features/landing/LandingPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { LoginPage } from './features/auth/LoginPage';

const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const SosPage = lazy(() =>
  import('./features/sos/SosPage').then((m) => ({ default: m.SosPage }))
);
const SelfDefencePage = lazy(() =>
  import('./features/self-defence/SelfDefencePage').then((m) => ({
    default: m.SelfDefencePage,
  }))
);
const AwarenessPage = lazy(() =>
  import('./features/awareness/AwarenessPage').then((m) => ({ default: m.AwarenessPage }))
);
const HealthPcosPage = lazy(() =>
  import('./features/health/HealthPcosPage').then((m) => ({ default: m.HealthPcosPage }))
);
const GbvSupportPage = lazy(() =>
  import('./features/gbv-support/GbvSupportPage').then((m) => ({
    default: m.GbvSupportPage,
  }))
);
const GbvAnalyticsPage = lazy(() =>
  import('./features/gbv-analytics/GbvAnalyticsPage').then((m) => ({
    default: m.GbvAnalyticsPage,
  }))
);
const AiAssistantPage = lazy(() =>
  import('./features/ai-assistant/AiAssistantPage').then((m) => ({
    default: m.AiAssistantPage,
  }))
);
const ProfileSettingsPage = lazy(() =>
  import('./features/profile/ProfileSettingsPage').then((m) => ({
    default: m.ProfileSettingsPage,
  }))
);
const RecipientSharePage = lazy(() =>
  import('./features/sos/RecipientSharePage').then((m) => ({
    default: m.RecipientSharePage,
  }))
);
const RecipientInvitePage = lazy(() =>
  import('./features/sos/RecipientInvitePage').then((m) => ({
    default: m.RecipientInvitePage,
  }))
);
const SafeRidePage = lazy(() =>
  import('./features/saferide/SafeRidePage').then((m) => ({
    default: m.SafeRidePage,
  }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex items-center justify-center py-16 px-6">
      <div className="flex items-center gap-3 rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] px-6 py-4 text-sm font-medium text-[#475569] dark:text-[#C4B5FD] shadow-sm">
        <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
        <span>Loading resources...</span>
      </div>
    </div>
  );
}

// Private workspace pages strictly requiring an authenticated session
const PROTECTED_PAGES: Set<PageId> = new Set([
  'dashboard',
  'sos',
  'health',
  'gbv-analytics',
  'ai-assistant',
  'saferide',
  'profile',
]);

// Approved public educational resources accessible without authentication
const PUBLIC_EDUCATIONAL_PAGES: Set<PageId> = new Set([
  'self-defence',
  'awareness',
  'gbv-support',
]);

const PAGE_TITLES: Record<PageId, string> = {
  landing: 'Home',
  register: 'Create Account',
  login: 'Sign In',
  dashboard: 'Dashboard',
  sos: 'Emergency SOS',
  'self-defence': 'Self-Defence Education',
  awareness: 'Women’s Awareness',
  health: 'Health & PCOS',
  'gbv-support': 'GBV Support',
  'gbv-analytics': 'Global GBV Insights',
  'ai-assistant': 'AI Safety Assistant',
  saferide: 'SafeRide Shared Mobility',
  profile: 'Profile & Settings',
};

function readInitialQueryParam(key: 'share' | 'invite' | 'withdraw'): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get(key);
  return raw && raw.trim().length > 0 ? raw.trim() : null;
}

function SafestrideAppContent() {
  const { session, authLoading, passwordRecoveryMode, signOut } = useAuth();
  const [shareToken, setShareToken] = useState<string | null>(() =>
    readInitialQueryParam('share')
  );
  const [inviteToken, setInviteToken] = useState<string | null>(() =>
    readInitialQueryParam('invite')
  );
  const [withdrawToken, setWithdrawToken] = useState<string | null>(() =>
    readInitialQueryParam('withdraw')
  );
  const [currentPage, setCurrentPage] = useState<PageId>('landing');
  const [intendedPage, setIntendedPage] = useState<PageId>('dashboard');
  const [assistantTab, setAssistantTab] = useState<
    'chat' | 'saved' | 'monitoring' | 'benchmarks'
  >('chat');
  const [authRouteNotice, setAuthRouteNotice] = useState<string | null>(null);
  const [footerDialog, setFooterDialog] = useState<FooterDialogId>(null);
  const [quickExited, setQuickExited] = useState(false);

  // Enforce protected route redirection and post-login/recovery redirects
  useEffect(() => {
    if (authLoading) return;

    if (passwordRecoveryMode && currentPage !== 'login') {
      setCurrentPage('login');
      return;
    }

    if (!session && PROTECTED_PAGES.has(currentPage)) {
      setIntendedPage(currentPage);
      setAuthRouteNotice(
        'Please sign in to access your private SafeStride workspace.'
      );
      setCurrentPage('login');
      return;
    }

    if (
      session &&
      !passwordRecoveryMode &&
      (currentPage === 'login' || currentPage === 'register')
    ) {
      setAuthRouteNotice(null);
      setCurrentPage(intendedPage);
    }
  }, [authLoading, currentPage, intendedPage, passwordRecoveryMode, session]);

  const handleNavigate = (
    page: PageId,
    options?: { assistantTab?: 'chat' | 'saved' | 'monitoring' | 'benchmarks' }
  ) => {
    if (options?.assistantTab) {
      setAssistantTab(options.assistantTab);
    } else if (page === 'ai-assistant') {
      setAssistantTab('chat');
    }

    if (PROTECTED_PAGES.has(page) && !session && !authLoading) {
      setIntendedPage(page);
      setAuthRouteNotice(
        'Please sign in to access your private SafeStride workspace.'
      );
      setCurrentPage('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (page !== 'login') {
      setAuthRouteNotice(null);
    }
    setShareToken(null);
    setInviteToken(null);
    setWithdrawToken(null);
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickExit = () => {
    setFooterDialog(null);
    setAuthRouteNotice(null);
    setShareToken(null);
    setInviteToken(null);
    setWithdrawToken(null);
    setCurrentPage('landing');
    setQuickExited(true);
    void signOut();

    // If running as top-level browser tab (not inside embedded preview iframe), replace URL immediately
    if (window.top === window.self) {
      window.location.replace('https://www.google.com');
    }
  };

  if (quickExited) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#160F24] text-[#1E293B] dark:text-[#F5F3FF] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-[#3B2B5E] bg-white dark:bg-[#201633] p-6 sm:p-8 space-y-4 shadow-sm">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#F5F3FF] dark:bg-[#2D2047] text-[#6D28D9] dark:text-[#A78BFA]">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[#1E293B] dark:text-white">
            Quick Exit Activated — Neutral View
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
            Active SafeStride screen state and session access have been cleared. Because
            this preview runs inside an embedded frame, a neutral screen is displayed here
            instead of leaving the preview frame.
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#A78BFA] leading-relaxed">
            Reminder: Quick Exit cannot erase your browser history or network logs. Use
            Private/Incognito browsing or clear browser history manually if needed.
          </p>
          <button
            type="button"
            onClick={() => setQuickExited(false)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] text-sm font-semibold text-[#1E293B] dark:text-[#F5F3FF] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047] transition-colors cursor-pointer"
          >
            Return to SafeStride
          </button>
        </div>
      </div>
    );
  }

  const renderPageContent = (page: PageId) => {
    switch (page) {
      case 'dashboard':
        return <DashboardPage onNavigate={handleNavigate} />;
      case 'sos':
        return <SosPage />;
      case 'self-defence':
        return <SelfDefencePage />;
      case 'awareness':
        return <AwarenessPage />;
      case 'health':
        return <HealthPcosPage />;
      case 'gbv-support':
        return <GbvSupportPage />;
      case 'gbv-analytics':
        return <GbvAnalyticsPage />;
      case 'ai-assistant':
        return (
          <AiAssistantPage
            key={assistantTab}
            initialTab={assistantTab}
          />
        );
      case 'saferide':
        return <SafeRidePage />;
      case 'profile':
        return <ProfileSettingsPage />;
      default:
        return <DashboardPage onNavigate={handleNavigate} />;
    }
  };

  if (shareToken) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F5F3FF] dark:bg-[#160F24] text-[#1E293B] dark:text-[#F5F3FF]">
        <TopNav
          currentPage="landing"
          onNavigate={handleNavigate}
          onQuickExit={handleQuickExit}
        />
        <main className="flex-1">
          <Suspense fallback={<RouteLoadingFallback />}>
            <RecipientSharePage
              shareToken={shareToken}
              onExitShareView={() => {
                setShareToken(null);
                if (typeof window !== 'undefined' && window.history?.replaceState) {
                  window.history.replaceState({}, '', '/');
                }
                setCurrentPage('landing');
              }}
            />
          </Suspense>
        </main>
        <Footer onOpenDialog={setFooterDialog} onNavigate={handleNavigate} />
        <InfoModal dialogId={footerDialog} onClose={() => setFooterDialog(null)} />
      </div>
    );
  }

  if (inviteToken || withdrawToken) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F5F3FF] dark:bg-[#160F24] text-[#1E293B] dark:text-[#F5F3FF]">
        <TopNav
          currentPage="landing"
          onNavigate={handleNavigate}
          onQuickExit={handleQuickExit}
        />
        <main className="flex-1">
          <Suspense fallback={<RouteLoadingFallback />}>
            <RecipientInvitePage
              mode={withdrawToken ? 'withdraw' : 'invite'}
              token={(withdrawToken || inviteToken)!}
              onExitView={() => {
                setInviteToken(null);
                setWithdrawToken(null);
                if (typeof window !== 'undefined' && window.history?.replaceState) {
                  window.history.replaceState({}, '', '/');
                }
                setCurrentPage('landing');
              }}
            />
          </Suspense>
        </main>
        <Footer onOpenDialog={setFooterDialog} onNavigate={handleNavigate} />
        <InfoModal dialogId={footerDialog} onClose={() => setFooterDialog(null)} />
      </div>
    );
  }

  // While checking session on a protected route, show a loading state instead of protected content
  if (authLoading && PROTECTED_PAGES.has(currentPage)) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F5F3FF] dark:bg-[#160F24] text-[#1E293B] dark:text-[#F5F3FF]">
        <TopNav
          currentPage={currentPage}
          onNavigate={handleNavigate}
          onQuickExit={handleQuickExit}
        />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="flex items-center gap-3 rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] px-6 py-4 text-sm font-medium text-[#475569] dark:text-[#C4B5FD]">
            <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
            <span>Signing you in...</span>
          </div>
        </main>
        <Footer onOpenDialog={setFooterDialog} onNavigate={handleNavigate} />
        <InfoModal dialogId={footerDialog} onClose={() => setFooterDialog(null)} />
      </div>
    );
  }

  const isAuthenticatedWorkspaceView =
    Boolean(session) &&
    (PROTECTED_PAGES.has(currentPage) || PUBLIC_EDUCATIONAL_PAGES.has(currentPage));

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3FF] dark:bg-[#160F24] text-[#1E293B] dark:text-[#F5F3FF]">
      {isAuthenticatedWorkspaceView ? (
        <DashboardShell
          currentPage={currentPage}
          assistantTab={assistantTab}
          onNavigate={handleNavigate}
          onQuickExit={handleQuickExit}
          pageTitle={
            currentPage === 'ai-assistant' && assistantTab !== 'chat'
              ? 'Technical & AI Evaluation'
              : PAGE_TITLES[currentPage]
          }
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            {renderPageContent(currentPage)}
          </Suspense>
        </DashboardShell>
      ) : (
        <>
          <TopNav
            currentPage={currentPage}
            onNavigate={handleNavigate}
            onQuickExit={handleQuickExit}
          />
          <main className="flex-1">
            {currentPage === 'landing' && <LandingPage onNavigate={handleNavigate} />}
            {currentPage === 'register' && <RegisterPage onNavigate={handleNavigate} />}
            {currentPage === 'login' && (
              <LoginPage
                onNavigate={handleNavigate}
                routeNotice={authRouteNotice}
                onAuthenticated={() => {
                  setAuthRouteNotice(null);
                  handleNavigate(intendedPage);
                }}
              />
            )}
            <Suspense fallback={<RouteLoadingFallback />}>
              {currentPage === 'self-defence' && (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                  <SelfDefencePage />
                </div>
              )}
              {currentPage === 'awareness' && (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                  <AwarenessPage />
                </div>
              )}
              {currentPage === 'gbv-support' && (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                  <GbvSupportPage />
                </div>
              )}
            </Suspense>
          </main>
        </>
      )}

      <Footer onOpenDialog={setFooterDialog} onNavigate={handleNavigate} />
      <InfoModal dialogId={footerDialog} onClose={() => setFooterDialog(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SafestrideAppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}
