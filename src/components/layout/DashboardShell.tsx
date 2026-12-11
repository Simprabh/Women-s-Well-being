import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  X,
} from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { QuickExitButton } from './QuickExitButton';
import { ThemeToggleButton } from '../common/ThemeToggleButton';
import { useAuth } from '../../context/AuthContext';

interface DashboardShellProps {
  currentPage: PageId;
  assistantTab?: 'chat' | 'monitoring' | 'benchmarks';
  onNavigate: (
    page: PageId,
    options?: { assistantTab?: 'chat' | 'monitoring' | 'benchmarks' }
  ) => void;
  onQuickExit: () => void;
  pageTitle: string;
  children: ReactNode;
}

const WORKSPACE_ITEMS: {
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
  isEmergency?: boolean;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'sos', label: 'Emergency SOS', icon: ShieldAlert, isEmergency: true },
  { id: 'self-defence', label: 'Self-Defence', icon: Shield },
  { id: 'awareness', label: 'Women’s Awareness', icon: BookOpen },
  { id: 'health', label: 'Health & PCOS', icon: Activity },
  { id: 'gbv-support', label: 'GBV Support', icon: HeartHandshake },
  { id: 'gbv-analytics', label: 'Global GBV Insights', icon: BarChart3 },
  { id: 'ai-assistant', label: 'AI Safety Assistant', icon: MessageSquare },
  { id: 'profile', label: 'Profile & Settings', icon: UserCog },
];

export function DashboardShell({
  currentPage,
  assistantTab = 'chat',
  onNavigate,
  onQuickExit,
  pageTitle,
  children,
}: DashboardShellProps) {
  const { profile, signOut } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const selectPage = (
    id: PageId,
    options?: { assistantTab?: 'chat' | 'monitoring' | 'benchmarks' }
  ) => {
    onNavigate(id, options);
    setMobileNavOpen(false);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setMobileNavOpen(false);
    try {
      await signOut();
      onNavigate('landing');
    } finally {
      setSigningOut(false);
    }
  };

  const displayIdentity = profile?.discreet_mode_enabled
    ? 'Private Session'
    : profile?.full_name || 'Signed In';

  const isEvaluationView =
    currentPage === 'ai-assistant' &&
    (assistantTab === 'monitoring' || assistantTab === 'benchmarks');

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3FF] dark:bg-[#160F24] transition-colors">
      {/* Workspace Top Bar (Compact <= 56px on mobile) */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-white/95 dark:bg-[#1C132E]/95 backdrop-blur-md border-b border-[#DDD6FE] dark:border-[#3B2B5E]">
        <div className="h-full max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle workspace menu"
              aria-expanded={mobileNavOpen}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047] cursor-pointer"
            >
              {mobileNavOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => selectPage('landing')}
              className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-[#1E293B] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-[#581845] via-[#6D28D9] to-[#E84C88] text-white shadow-xs">
                <ShieldCheck className="w-4 h-4 text-[#F5F3FF]" aria-hidden="true" />
              </span>
              <span>{profile?.discreet_mode_enabled ? 'Workspace' : 'SafeStride'}</span>
            </button>
            <span className="hidden sm:inline text-[#CBD5E1] dark:text-[#4C3A75]" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-sm font-medium text-[#475569] dark:text-[#C4B5FD] truncate">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden md:inline text-xs font-medium text-[#475569] dark:text-[#C4B5FD] truncate max-w-[160px]">
              {displayIdentity}
            </span>
            <ThemeToggleButton />
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-sm font-medium text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
            <QuickExitButton onQuickExit={onQuickExit} compact />
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Slide Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden bg-white dark:bg-[#201633] border-b border-[#DDD6FE] dark:border-[#3B2B5E] px-4 py-3 shadow-md">
          <nav aria-label="Workspace mobile navigation" className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {WORKSPACE_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                currentPage === item.id &&
                !(item.id === 'ai-assistant' && isEvaluationView);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    selectPage(
                      item.id,
                      item.id === 'ai-assistant' ? { assistantTab: 'chat' } : undefined
                    )
                  }
                  className={`flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? item.isEmergency
                        ? 'bg-[#DC2626] text-white font-semibold'
                        : 'bg-[#581845] dark:bg-[#6D28D9] text-white font-semibold'
                      : item.isEmergency
                        ? 'text-[#DC2626] dark:text-[#FCA5A5] bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100/80'
                        : 'text-[#1E293B] dark:text-[#E2D9F3] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => selectPage('ai-assistant', { assistantTab: 'monitoring' })}
              className={`flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                isEvaluationView
                  ? 'bg-[#581845] text-white font-semibold'
                  : 'text-[#475569] dark:text-[#C4B5FD] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047]'
              }`}
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Technical Evaluation</span>
            </button>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#475569] dark:text-[#C4B5FD] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047] cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
          </nav>
        </div>
      )}

      {/* Desktop Sidebar + Main Canvas */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 lg:py-8 pb-24 lg:pb-10 flex gap-8">
        <aside className="hidden lg:block w-68 shrink-0">
          <div className="sticky top-24 rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] overflow-hidden shadow-xs">
            {/* Compact Identity Crest */}
            <div className="bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] px-4 py-4 text-white space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#F9A8D4]">
                <span>{profile?.discreet_mode_enabled ? 'Discreet Mode' : 'Private Account'}</span>
                <Lock className="w-3.5 h-3.5 text-[#F9A8D4]" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold truncate">{displayIdentity}</p>
            </div>

            <div className="p-3.5 space-y-4">
              <nav aria-label="Workspace navigation" className="space-y-1">
                {WORKSPACE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    currentPage === item.id &&
                    !(item.id === 'ai-assistant' && isEvaluationView);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        selectPage(
                          item.id,
                          item.id === 'ai-assistant' ? { assistantTab: 'chat' } : undefined
                        )
                      }
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? item.isEmergency
                            ? 'bg-[#DC2626] text-white font-semibold shadow-xs'
                            : 'bg-[#581845] dark:bg-[#6D28D9] text-white font-semibold shadow-xs'
                          : item.isEmergency
                            ? 'text-[#DC2626] dark:text-[#FCA5A5] bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100/80 dark:hover:bg-red-950/50'
                            : 'text-[#1E293B] dark:text-[#E2D9F3] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="pt-3 border-t border-[#EDE9FE] dark:border-[#3B2B5E] space-y-2">
                <p className="px-2 text-[11px] font-semibold tracking-wide text-[#64748B] dark:text-[#A78BFA]">
                  Academic &amp; System Review
                </p>
                <button
                  type="button"
                  onClick={() => selectPage('ai-assistant', { assistantTab: 'monitoring' })}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isEvaluationView
                      ? 'bg-[#581845] text-white font-semibold'
                      : 'text-[#475569] dark:text-[#C4B5FD] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047]'
                  }`}
                >
                  <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Technical Evaluation</span>
                </button>
                <p className="px-2 text-xs text-[#64748B] dark:text-[#A78BFA]/80 leading-relaxed">
                  SOS supports Demonstration and consent-based Personal Safety modes without
                  dispatching responders.
                </p>
              </div>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 space-y-6">{children}</main>
      </div>

      {/* Fixed Compact Mobile Bottom Navigation Bar (<= 15% mobile viewport height) */}
      <nav
        aria-label="Quick mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-[#201633]/95 backdrop-blur-md border-t border-[#DDD6FE] dark:border-[#3B2B5E] px-2 grid grid-cols-5 items-center"
      >
        {[
          { id: 'dashboard' as PageId, label: 'Home', icon: LayoutDashboard },
          { id: 'sos' as PageId, label: 'SOS', icon: ShieldAlert, emergency: true },
          { id: 'health' as PageId, label: 'Health', icon: Activity },
          { id: 'ai-assistant' as PageId, label: 'Assistant', icon: MessageSquare },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = currentPage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                selectPage(
                  tab.id,
                  tab.id === 'ai-assistant' ? { assistantTab: 'chat' } : undefined
                )
              }
              className={`flex flex-col items-center justify-center min-h-[44px] rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                tab.emergency
                  ? active
                    ? 'bg-[#DC2626] text-white font-semibold mx-1'
                    : 'text-[#DC2626] dark:text-[#FCA5A5] bg-red-50/70 dark:bg-red-950/30 mx-1'
                  : active
                    ? 'text-[#581845] dark:text-[#A78BFA] font-semibold'
                    : 'text-[#475569] dark:text-[#C4B5FD]'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          aria-expanded={mobileNavOpen}
          className="flex flex-col items-center justify-center min-h-[44px] rounded-xl text-[11px] font-medium text-[#475569] dark:text-[#C4B5FD] cursor-pointer"
        >
          <Menu className="w-4 h-4 mb-0.5" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
