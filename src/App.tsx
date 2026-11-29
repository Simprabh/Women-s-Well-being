import { useState } from 'react';
import type { FooterDialogId, PageId } from './types/safestride';
import { TopNav } from './components/layout/TopNav';
import { DashboardShell } from './components/layout/DashboardShell';
import { Footer } from './components/layout/Footer';
import { InfoModal } from './features/legal/InfoModal';
import { LandingPage } from './features/landing/LandingPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { LoginPage } from './features/auth/LoginPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { SosPage } from './features/sos/SosPage';
import { SelfDefencePage } from './features/self-defence/SelfDefencePage';
import { AwarenessPage } from './features/awareness/AwarenessPage';
import { HealthPcosPage } from './features/health/HealthPcosPage';
import { GbvSupportPage } from './features/gbv-support/GbvSupportPage';
import { AiAssistantPage } from './features/ai-assistant/AiAssistantPage';
import { ProfileSettingsPage } from './features/profile/ProfileSettingsPage';

const WORKSPACE_PAGES: Set<PageId> = new Set([
  'dashboard',
  'sos',
  'self-defence',
  'awareness',
  'health',
  'gbv-support',
  'ai-assistant',
  'profile',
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
  'ai-assistant': 'Gemini AI Assistant',
  profile: 'Profile & Settings',
};

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('landing');
  const [footerDialog, setFooterDialog] = useState<FooterDialogId>(null);
  const [quickExited, setQuickExited] = useState(false);

  const handleNavigate = (page: PageId) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickExit = () => {
    setFooterDialog(null);
    setCurrentPage('landing');
    setQuickExited(true);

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
            Active Safestride screen state has been cleared. Because this app is running
            inside a preview frame, a neutral view is shown here instead of navigating the
            outer frame.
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

  const renderWorkspaceContent = () => {
    switch (currentPage) {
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
      case 'ai-assistant':
        return <AiAssistantPage />;
      case 'profile':
        return <ProfileSettingsPage />;
      default:
        return <DashboardPage onNavigate={handleNavigate} />;
    }
  };

  const isWorkspace = WORKSPACE_PAGES.has(currentPage);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#101A33]">
      {isWorkspace ? (
        <DashboardShell
          currentPage={currentPage}
          onNavigate={handleNavigate}
          onQuickExit={handleQuickExit}
          pageTitle={PAGE_TITLES[currentPage]}
        >
          {renderWorkspaceContent()}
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
            {currentPage === 'login' && <LoginPage onNavigate={handleNavigate} />}
          </main>
        </>
      )}

      <Footer onOpenDialog={setFooterDialog} onNavigate={handleNavigate} />
      <InfoModal dialogId={footerDialog} onClose={() => setFooterDialog(null)} />
    </div>
  );
}
