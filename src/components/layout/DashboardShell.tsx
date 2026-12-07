import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  ShieldAlert,
  UserCog,
  X,
} from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { QuickExitButton } from './QuickExitButton';
import { useAuth } from '../../context/AuthContext';

interface DashboardShellProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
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
  { id: 'gbv-analytics', label: 'GBV Analytics', icon: BarChart3 },
  { id: 'ai-assistant', label: 'Gemini Assistant', icon: MessageSquare },
  { id: 'profile', label: 'Profile & Settings', icon: UserCog },
];

export function DashboardShell({
  currentPage,
  onNavigate,
  onQuickExit,
  pageTitle,
  children,
}: DashboardShellProps) {
  const { profile, signOut } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const selectPage = (id: PageId) => {
    onNavigate(id);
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

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6FC]">
      {/* Workspace Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white border-b border-[#DDD5F2]">
        <div className="h-full max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle workspace menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#DDD5F2] text-[#101A33] hover:bg-[#F8F6FC]"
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
              className="text-lg font-bold tracking-tight text-[#101A33] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {profile?.discreet_mode_enabled ? 'Workspace' : 'Safestride'}
            </button>
            <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-sm font-medium text-[#475569] truncate">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs font-medium text-[#475569] truncate max-w-[160px]">
              {displayIdentity}
            </span>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-[#475569] hover:text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
            <QuickExitButton onQuickExit={onQuickExit} />
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden bg-white border-b border-[#DDD5F2] px-4 py-3">
          <nav aria-label="Workspace mobile navigation" className="grid grid-cols-1 gap-1">
            {WORKSPACE_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPage(item.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? item.isEmergency
                        ? 'bg-red-50 text-[#B91C1C] font-semibold'
                        : 'bg-[#EFEBF9] text-[#101A33] font-semibold'
                      : item.isEmergency
                        ? 'text-[#DC2626] hover:bg-red-50/70'
                        : 'text-[#334155] hover:bg-[#F8F6FC]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#475569] hover:bg-[#F8F6FC]"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
          </nav>
        </div>
      )}

      {/* Desktop Sidebar + Main Canvas */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 lg:py-8 flex gap-8">
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-24 rounded-2xl bg-white border border-[#DDD5F2] p-3">
            <nav aria-label="Workspace navigation" className="space-y-1">
              {WORKSPACE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectPage(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? item.isEmergency
                          ? 'bg-red-50 text-[#B91C1C] font-semibold'
                          : 'bg-[#EFEBF9] text-[#101A33] font-semibold'
                        : item.isEmergency
                          ? 'text-[#DC2626] hover:bg-red-50/60'
                          : 'text-[#334155] hover:bg-[#F8F6FC] hover:text-[#101A33]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-4 pt-4 border-t border-[#EFEBF9] px-2 space-y-2">
              <p className="text-xs font-medium text-[#475569]">
                Day 6: PostgreSQL GBV &amp; PCOS Analytics
              </p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Auth, contacts, Demo SOS, Firestore resources, GBV analytics, and synthetic
                PCOS charts are active. Gemini AI proceeds next.
              </p>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 space-y-6">{children}</main>
      </div>
    </div>
  );
}
