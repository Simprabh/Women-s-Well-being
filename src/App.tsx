import { lazy, Suspense, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { FooterDialogId, PageId } from './types/safestride';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TopNav } from './components/layout/TopNav';
import { DashboardShell } from './components/layout/DashboardShell';
import { Footer } from './components/layout/Footer';
import { InfoModal } from './features/legal/InfoModal';
import { LandingPage } from './features/landing/LandingPage';

const RegisterPage = lazy(() =>
  import('./features/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const LoginPage = lazy(() =>
  import('./features/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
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

function RouteLoadingFallback() {
  return (
    <div className="flex items-center justify-center py-16 px-6">
      <div className="flex items-center gap-3 rounded-2xl bg-white border border-[#DDD5F2] px-6 py-4 text-sm font-medium text-[#475569]">
        <Loader2 className="w-4 h-4 animate-spin text-[#5B4B9E]" aria-hidden="true" />
        <span>Loading page...</span>
      </div>
    </div>
  );
}

// Private workspace pages strictly requiring an authenticated Supabase session
const PROTECTED_PAGES: Set<PageId> = new Set([
  'dashboard',
  'sos',
  'health',
  'gbv-analytics',
  'ai-assistant',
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
  sos: 'Emergency SOS (Demo)',
  'self-defence': 'Self-Defence Education',
  awareness: 'Women’s Awareness',
  health: 'Health & PCOS',
  'gbv-support': 'GBV Support',
  'gbv-analytics': 'GBV Analytics',
  'ai-assistant': 'Gemini AI Assistant',
  profile: 'Profile & Settings',
};

function SafestrideAppContent() {
  const { session, authLoading, passwordRecoveryMode, signOut } = useAuth();
  const [currentPage, setCurrentPage] = useState<PageId>('landing');
  const [intendedPage, setIntendedPage] = useState<PageId>('dashboard');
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
        'Please sign in to access your private Safestride workspace.'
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

  const handleNavigate = (page: PageId) => {
    if (PROTECTED_PAGES.has(page) && !session && !authLoading) {
      setIntendedPage(page);
      setAuthRouteNotice(
        'Please sign in to access your private Safestride workspace.'
      );
      setCurrentPage('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (page !== 'login') {
      setAuthRouteNotice(null);
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickExit = () => {
    setFooterDialog(null);
    setAuthRouteNotice(null);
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
      <div className="min-h-screen bg-white text-slate-900 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 p-6 space-y-4">
          <h1 className="text-xl font-bold text-slate-900">
            Quick Exit Activated — Neutral View
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Active Safestride screen state and session access have been cleared. Because
            this app is running inside a preview frame, a neutral view is shown here instead
            of navigating the outer frame.
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            Reminder: Quick Exit cannot erase your browser history or router logs. Use
            Private/Incognito mode or clear browser history manually if needed.
          </p>
          <button
            type="button"
            onClick={() => setQuickExited(false)}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Return to Safestride Preview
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
        return <AiAssistantPage />;
      case 'profile':
        return <ProfileSettingsPage />;
      default:
        return <DashboardPage onNavigate={handleNavigate} />;
    }
  };

  // While checking session on a protected route, show a loading state instead of protected content
  if (authLoading && PROTECTED_PAGES.has(currentPage)) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8F6FC] text-[#101A33]">
        <TopNav
          currentPage={currentPage}
          onNavigate={handleNavigate}
          onQuickExit={handleQuickExit}
        />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="flex items-center gap-3 rounded-2xl bg-white border border-[#DDD5F2] px-6 py-4 text-sm font-medium text-[#475569]">
            <Loader2 className="w-4 h-4 animate-spin text-[#5B4B9E]" aria-hidden="true" />
            <span>Verifying your Safestride session...</span>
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
    <div className="min-h-screen flex flex-col bg-white text-[#101A33]">
      {isAuthenticatedWorkspaceView ? (
        <DashboardShell
          currentPage={currentPage}
          onNavigate={handleNavigate}
          onQuickExit={handleQuickExit}
          pageTitle={PAGE_TITLES[currentPage]}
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
            <Suspense fallback={<RouteLoadingFallback />}>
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
    <AuthProvider>
      <SafestrideAppContent />
    </AuthProvider>
  );
}
