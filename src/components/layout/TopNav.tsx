import { useState } from 'react';
import { LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { QuickExitButton } from './QuickExitButton';
import { ThemeToggleButton } from '../common/ThemeToggleButton';
import { useAuth } from '../../context/AuthContext';

interface TopNavProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  onQuickExit: () => void;
}

export function TopNav({ currentPage, onNavigate, onQuickExit }: TopNavProps) {
  const { session, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: PageId; label: string }[] = session
    ? [
        { id: 'landing', label: 'Home' },
        { id: 'dashboard', label: 'Workspace' },
        { id: 'self-defence', label: 'Self-Defence' },
        { id: 'awareness', label: 'Awareness' },
        { id: 'gbv-support', label: 'GBV Support' },
      ]
    : [
        { id: 'landing', label: 'Home' },
        { id: 'self-defence', label: 'Self-Defence' },
        { id: 'awareness', label: 'Awareness' },
        { id: 'gbv-support', label: 'GBV Support' },
        { id: 'login', label: 'Sign In' },
      ];

  const handleNav = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    await signOut();
    onNavigate('landing');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#1C1330]/95 backdrop-blur-md border-b border-[#C4B5FD] dark:border-[#4C3A75] shadow-xs transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#1E293B] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-[#581845] via-[#6D28D9] to-[#E84C88] text-white shadow-xs">
            <ShieldCheck className="w-4 h-4 text-[#F5F3FF]" aria-hidden="true" />
          </span>
          <span>SafeStride</span>
        </button>

        {/* Zone 2: Concise single-line editorial links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569] dark:text-[#C4B5FD]"
        >
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer relative ${
                  active
                    ? 'text-[#581845] dark:text-white font-semibold'
                    : 'hover:text-[#1E293B] dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-0.5 rounded-full bg-[#E84C88]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle + Auth CTA + Quick Exit + Mobile Drawer */}
        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggleButton />
          {session ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="hidden md:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-sm font-medium text-[#475569] dark:text-[#C4B5FD] hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F5F3FF] dark:hover:bg-[#201633] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('register')}
              className="hidden lg:inline-flex items-center min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#581845] to-[#6D28D9] hover:from-[#6E2257] hover:to-[#5B21B6] text-white text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              Get Started
            </button>
          )}
          <QuickExitButton onQuickExit={onQuickExit} />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#1E293B] dark:text-[#F5F3FF] hover:bg-[#F5F3FF] dark:hover:bg-[#201633] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Panel */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#C4B5FD] dark:border-[#4C3A75] bg-white dark:bg-[#23183A] px-4 py-3 space-y-1.5 shadow-md"
        >
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F5F3FF] dark:bg-[#2D2047] text-[#581845] dark:text-white font-semibold'
                    : 'text-[#1E293B] dark:text-[#E2D9F3] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {session ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#DC2626] dark:text-[#FCA5A5] hover:bg-red-50/70 dark:hover:bg-red-950/30 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('register')}
              className="w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#581845] to-[#6D28D9] text-white cursor-pointer"
            >
              Create Account
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
