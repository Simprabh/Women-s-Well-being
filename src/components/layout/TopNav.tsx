import { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { QuickExitButton } from './QuickExitButton';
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
        { id: 'dashboard', label: 'Dashboard' },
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
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#EFEBF9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="text-xl font-bold tracking-tight text-[#101A33] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Safestride
        </button>

        {/* Zone 2: Concise single-line text links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
        >
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#101A33] font-semibold border-b-2 border-[#5B4B9E]'
                    : 'hover:text-[#101A33]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Auth shortcut (when signed in) + Quick Exit + Mobile Drawer Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          {session && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#475569] hover:text-[#101A33] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          )}
          <QuickExitButton onQuickExit={onQuickExit} />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#DDD5F2] text-[#101A33] hover:bg-[#F8F6FC]"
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
          className="md:hidden border-t border-[#EFEBF9] bg-white px-4 py-3 space-y-1"
        >
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#EFEBF9] text-[#101A33] font-semibold'
                    : 'text-[#334155] hover:bg-[#F8F6FC]'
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
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#B91C1C] hover:bg-red-50/60"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('register')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#5B4B9E] hover:bg-[#F8F6FC]"
            >
              Create Account
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
