import { useState, type ReactNode } from 'react';
import { Activity, BarChart3, BookOpen, Car, HeartHandshake, LayoutDashboard, LogOut, MessageSquare, Shield, ShieldAlert, ShieldCheck, UserCog } from 'lucide-react';
import { ModuleSidebarContext, ModuleNavButton } from './ModuleSidebar';
import type { PageId } from '../../types/safestride';
import { QuickExitButton } from './QuickExitButton';
import { ThemeToggleButton } from '../common/ThemeToggleButton';
import { useAuth } from '../../context/AuthContext';

interface DashboardShellProps {
  currentPage: PageId;
  assistantTab?: 'chat' | 'saved' | 'monitoring' | 'benchmarks';
  onNavigate: (
    page: PageId,
    options?: { assistantTab?: 'chat' | 'saved' | 'monitoring' | 'benchmarks' }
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
  { id: 'awareness', label: 'Education', icon: BookOpen },
  { id: 'health', label: 'Health & PCOS', icon: Activity },
  { id: 'gbv-support', label: 'GBV Support', icon: HeartHandshake },
  { id: 'gbv-analytics', label: 'Global GBV Insights', icon: BarChart3 },
  { id: 'ai-assistant', label: 'AI Safety Assistant', icon: MessageSquare },
  { id: 'saferide', label: 'SafeRide Mobility', icon: Car },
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
  const [sidebarTarget, setSidebarTarget] = useState<HTMLDivElement | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const selectPage = (
    id: PageId,
    options?: { assistantTab?: 'chat' | 'saved' | 'monitoring' | 'benchmarks' }
  ) => {
    onNavigate(id, options);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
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

  const sections: Partial<Record<PageId, { id: string; label: string }[]>> = {
    dashboard: [{id:'overview',label:'Overview'}, {id:'dashboard-features',label:'Explore features'}],
    sos: [{id:'emergency-calls',label:'Emergency numbers'}, {id:'activate-sos',label:'Activate SOS'}, {id:'emergency-channels',label:'Email, WhatsApp & SMS'}, {id:'live-location',label:'Live location & nearby help'}, {id:'trusted-contacts',label:'Trusted contacts'}, {id:'sos-history',label:'Alert history'}],
    'self-defence': [{id:'self-defence-guides',label:'Verified guides'}, {id:'self-defence-practice',label:'Practice checklists'}],
    awareness: [{id:'my-learning',label:'My Learning & progress'}, {id:'awareness-guides',label:'Verified articles'}, {id:'awareness-resources',label:'Awareness resources'}, {id:'awareness-quiz',label:'Knowledge check'}],
    health: [{id:'pcos-guides',label:'Health education'}, {id:'pcos-logs',label:'Wellness logs & charts'}, {id:'pcos-resources',label:'Support resources'}],
    'gbv-support': [{id:'gbv-directory',label:'Support directory'}, {id:'gbv-resources',label:'Reference resources'}, {id:'survivor-checklist',label:'Survivor safety checklist'}],
    'gbv-analytics': [{id:'analytics-overview',label:'Dataset overview'}, {id:'analytics-filters',label:'Explore data'}, {id:'analytics-results',label:'Charts & results'}, {id:'analytics-sources',label:'Source references'}],
    profile: [{id:'appearance',label:'Appearance theme'}, {id:'profile-details',label:'Account profile'}, {id:'privacy-settings',label:'Privacy settings'}],
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3FF] dark:bg-[#160F24] transition-colors">
      <header className="sticky top-0 z-40 bg-white dark:bg-[#1C1330] border-b border-[#C4B5FD] dark:border-[#4C3A75] shadow-sm">
        <div className="h-14 sm:h-16 max-w-[1600px] mx-auto px-3 sm:px-6 flex items-center justify-between gap-3">
          <button type="button" onClick={() => selectPage('dashboard')} className="inline-flex items-center gap-2 text-lg font-bold text-[#1E293B] dark:text-white cursor-pointer">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-[#581845] to-[#6D28D9] text-white"><ShieldCheck className="w-5 h-5" /></span>
            {profile?.discreet_mode_enabled ? 'Workspace' : 'SafeStride'}
          </button>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden md:inline text-xs text-[#475569] dark:text-[#C4B5FD]">{displayIdentity}</span>
            <ThemeToggleButton />
            <button type="button" aria-label="Sign Out" disabled={signingOut} onClick={() => void handleSignOut()} className="inline-flex items-center gap-1 px-2 py-2 text-sm text-[#475569] dark:text-[#C4B5FD] cursor-pointer">
              <LogOut className="w-4 h-4" /><span className="hidden sm:inline">{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
            <QuickExitButton onQuickExit={onQuickExit} compact />
          </div>
        </div>
        <nav aria-label="Workspace navigation" className="max-w-[1600px] mx-auto flex gap-1 px-3 sm:px-6 pb-2 overflow-x-auto lg:flex-wrap">
          {WORKSPACE_ITEMS.map(({id, label, icon: Icon, isEmergency}) => (
            <button key={id} type="button" aria-current={currentPage === id ? 'page' : undefined}
              onClick={() => selectPage(id, id === 'ai-assistant' ? {assistantTab:'chat'} : undefined)}
              className={`shrink-0 flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${currentPage === id ? (isEmergency ? 'bg-red-600 text-white' : 'bg-[#581845] dark:bg-[#6D28D9] text-white') : isEmergency ? 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30' : 'text-[#334155] dark:text-[#E2D9F3] hover:bg-[#EDE9FE] dark:hover:bg-[#30234A]'}`}>
              <Icon className="w-4 h-4" aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
      </header>
      <div className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-6 py-5 flex flex-col lg:flex-row gap-5">
        <aside className="w-full lg:w-60 shrink-0">
          <div className="lg:sticky lg:top-44 lg:max-h-[calc(100vh-12rem)] overflow-y-auto rounded-xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-3 space-y-3">
            <p className="text-sm font-bold text-[#581845] dark:text-[#F9A8D4] px-3 py-1">{currentPage === 'awareness' ? 'Education' : pageTitle}</p>
            <nav aria-label="Module features" className="space-y-1">
              {(sections[currentPage] ?? []).map(({id,label}) => (
                <ModuleNavButton key={id} onClick={() => document.getElementById(id)?.scrollIntoView({block:'start', behavior:'smooth'})}>{label}</ModuleNavButton>
              ))}
              {['self-defence','health','gbv-support'].includes(currentPage) && <ModuleNavButton onClick={() => selectPage('awareness')}>Learning modules & progress</ModuleNavButton>}
              {currentPage === 'dashboard' && <ModuleNavButton onClick={() => selectPage('ai-assistant', {assistantTab:'monitoring'})}>Technical Evaluation</ModuleNavButton>}
            </nav>
            <div ref={setSidebarTarget} />
          </div>
        </aside>
        <main className="flex-1 min-w-0 space-y-6"><ModuleSidebarContext.Provider value={sidebarTarget}>{children}</ModuleSidebarContext.Provider></main>
      </div>
    </div>
  );
}
