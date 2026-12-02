import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useAuth } from '../../context/AuthContext';

interface LoginPageProps {
  onNavigate: (page: PageId) => void;
  onAuthenticated?: () => void;
  routeNotice?: string | null;
}

export function LoginPage({
  onNavigate,
  onAuthenticated,
  routeNotice,
}: LoginPageProps) {
  const {
    isConfigured,
    configMessage,
    sessionExpiredMessage,
    passwordRecoveryMode,
    clearSessionExpiredMessage,
    clearPasswordRecoveryMode,
    signInWithEmail,
    resendConfirmationEmail,
    requestPasswordReset,
    completePasswordReset,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatusNotice(null);
    setUnconfirmedEmail(false);
    clearSessionExpiredMessage();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);

    try {
      const result = await signInWithEmail(email, password);
      if (!result.ok) {
        setErrorMessage(result.message);
        setUnconfirmedEmail(Boolean(result.unconfirmedEmail));
        return;
      }

      if (onAuthenticated) {
        onAuthenticated();
      } else {
        onNavigate('dashboard');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Enter your registered email address first.');
      return;
    }
    setResendingConfirmation(true);
    setErrorMessage(null);
    try {
      const result = await resendConfirmationEmail(email);
      if (!result.ok) {
        setErrorMessage(result.message);
      } else {
        setStatusNotice(result.message);
      }
    } finally {
      setResendingConfirmation(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatusNotice(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setErrorMessage('Please enter a valid email address for password recovery.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await requestPasswordReset(resetEmail);
      if (!result.ok) {
        setErrorMessage(result.message);
      } else {
        setStatusNotice(result.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteRecoverySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatusNotice(null);

    if (
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      setErrorMessage(
        'New password must be at least 8 characters and include at least one letter and one number.'
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await completePasswordReset(newPassword);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }
      setNewPassword('');
      setConfirmNewPassword('');
      if (onAuthenticated) {
        onAuthenticated();
      } else {
        onNavigate('dashboard');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeBannerNotice = sessionExpiredMessage || routeNotice;

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-[#F8F6FC] py-12 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-6">
        {passwordRecoveryMode ? (
          <>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-[#101A33]">Set a new password</h1>
              <p className="text-sm text-[#475569]">
                Choose a new password for your Safestride account to finish password
                recovery.
              </p>
            </div>

            <form onSubmit={handleCompleteRecoverySubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="recovery-password" className="block text-sm font-medium text-[#101A33]">
                  New Password
                </label>
                <input
                  id="recovery-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="recovery-confirm" className="block text-sm font-medium text-[#101A33]">
                  Confirm New Password
                </label>
                <input
                  id="recovery-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
                />
              </div>

              {errorMessage && (
                <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#101A33] text-white py-3 px-4 text-sm font-semibold hover:bg-[#1A294D] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{submitting ? 'Updating Password...' : 'Update Password'}</span>
              </button>

              <button
                type="button"
                onClick={clearPasswordRecoveryMode}
                className="w-full text-xs font-medium text-[#5B4B9E] hover:text-[#483A84] cursor-pointer"
              >
                Continue to workspace instead
              </button>
            </form>
          </>
        ) : !forgotMode ? (
          <>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-[#101A33]">Sign in to Safestride</h1>
              <p className="text-sm text-[#475569]">
                Access your protected safety workspace, profile preferences, and support
                tools.
              </p>
            </div>

            {!isConfigured && configMessage && (
              <NoticeBanner title="Supabase Configuration Required">
                {configMessage}
              </NoticeBanner>
            )}

            {activeBannerNotice && (
              <NoticeBanner title="Authentication Required">
                {activeBannerNotice}
              </NoticeBanner>
            )}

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
                  disabled={submitting}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none disabled:bg-[#F8F6FC]"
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
                      setStatusNotice(null);
                      setUnconfirmedEmail(false);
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
                    disabled={submitting}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 pr-10 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none disabled:bg-[#F8F6FC]"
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
                <div role="alert" className="space-y-2">
                  <p className="text-sm font-medium text-[#B91C1C]">{errorMessage}</p>
                  {unconfirmedEmail && (
                    <button
                      type="button"
                      disabled={resendingConfirmation}
                      onClick={handleResendConfirmation}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B4B9E] hover:text-[#483A84] underline underline-offset-2 disabled:opacity-60 cursor-pointer"
                    >
                      {resendingConfirmation && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      )}
                      <span>
                        {resendingConfirmation
                          ? 'Sending confirmation email...'
                          : 'Resend confirmation email'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {statusNotice && (
                <NoticeBanner title="Email Confirmation">{statusNotice}</NoticeBanner>
              )}

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#101A33] text-white py-3 px-4 text-sm font-semibold hover:bg-[#1A294D] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
              </button>
            </form>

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
                setStatusNotice(null);
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B4B9E] hover:text-[#483A84] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back to Sign In
            </button>

            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-[#101A33]">Reset your password</h1>
              <p className="text-sm text-[#475569]">
                Enter your registered email address to receive a password recovery link.
              </p>
            </div>

            {!isConfigured && configMessage && (
              <NoticeBanner title="Supabase Configuration Required">
                {configMessage}
              </NoticeBanner>
            )}

            <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="block text-sm font-medium text-[#101A33]">
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  disabled={submitting}
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none disabled:bg-[#F8F6FC]"
                />
              </div>

              {errorMessage && (
                <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                  {errorMessage}
                </p>
              )}

              {statusNotice && (
                <NoticeBanner title="Password Recovery">{statusNotice}</NoticeBanner>
              )}

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#101A33] text-white py-3 px-4 text-sm font-semibold hover:bg-[#1A294D] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{submitting ? 'Sending Reset Link...' : 'Request Reset Link'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
