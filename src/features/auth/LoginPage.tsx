import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';

interface LoginPageProps {
  onNavigate: (page: PageId) => void;
}

export function LoginPage({ onNavigate }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [day1Notice, setDay1Notice] = useState<string | null>(null);

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    setDay1Notice(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setErrorMessage(null);
    setDay1Notice(
      'Authentication is not connected yet in Day 1. Live email login via Supabase Auth is scheduled for Day 3. Use "Open Workspace Preview" below to inspect the Day 1 dashboard UI.'
    );
  };

  const handleResetSubmit = (e: FormEvent) => {
    e.preventDefault();
    setDay1Notice(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setErrorMessage('Please enter a valid email address for password recovery.');
      return;
    }

    setErrorMessage(null);
    setDay1Notice(
      'Password recovery emails are not active in Day 1. This flow will connect to Supabase Auth on Day 3.'
    );
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-[#F8F6FC] py-12 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-6">
        {!forgotMode ? (
          <>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-[#101A33]">Sign in to Safestride</h1>
              <p className="text-sm text-[#475569]">
                Access your safety workspace, health logs, and verified support tools.
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-sm font-medium text-[#101A33]">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-[#101A33]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setErrorMessage(null);
                      setDay1Notice(null);
                    }}
                    className="text-xs font-medium text-[#5B4B9E] hover:text-[#483A84] cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 pr-10 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#101A33]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                  {errorMessage}
                </p>
              )}

              {day1Notice && (
                <NoticeBanner title="Authentication Not Connected (Day 1)">
                  {day1Notice}
                </NoticeBanner>
              )}

              <button
                type="submit"
                className="w-full rounded-xl bg-[#101A33] text-white py-3 px-4 text-sm font-semibold hover:bg-[#1A294D] transition-colors cursor-pointer"
              >
                Sign In
              </button>
            </form>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="w-full rounded-xl border border-[#DDD5F2] bg-[#F8F6FC] text-[#101A33] py-2.5 px-4 text-sm font-medium hover:bg-[#EFEBF9] transition-colors cursor-pointer"
              >
                Open Workspace Preview (No Login Required in Day 1)
              </button>
            </div>

            <div className="pt-4 border-t border-[#EFEBF9] flex items-center justify-between text-sm">
              <span className="text-[#475569]">New to Safestride?</span>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="font-semibold text-[#5B4B9E] hover:text-[#483A84] cursor-pointer"
              >
                Create Account
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setErrorMessage(null);
                setDay1Notice(null);
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B4B9E] hover:text-[#483A84] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back to Sign In
            </button>

            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-[#101A33]">Reset your password</h1>
              <p className="text-sm text-[#475569]">
                Enter your registered email address to request a password reset link once
                Day 3 authentication is active.
              </p>
            </div>

            <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="block text-sm font-medium text-[#101A33]">
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
                />
              </div>

              {errorMessage && (
                <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                  {errorMessage}
                </p>
              )}

              {day1Notice && (
                <NoticeBanner title="Password Reset Not Connected (Day 1)">
                  {day1Notice}
                </NoticeBanner>
              )}

              <button
                type="submit"
                className="w-full rounded-xl bg-[#101A33] text-white py-3 px-4 text-sm font-semibold hover:bg-[#1A294D] transition-colors cursor-pointer"
              >
                Request Reset Link
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
