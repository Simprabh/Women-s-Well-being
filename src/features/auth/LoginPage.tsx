import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, Shield } from 'lucide-react';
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

  const inputClass =
    'w-full min-h-[44px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-[#F5F3FF] placeholder:text-[#94A3B8] dark:placeholder:text-[#7E6BA8] focus:border-[#6D28D9] dark:focus:border-[#A78BFA] focus:outline-none disabled:opacity-60';

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-[#F5F3FF] dark:bg-[#160F24] py-12 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#581845] to-[#6D28D9] flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <span className="text-sm font-bold tracking-tight text-[#581845] dark:text-[#F5F3FF]">
            SafeStride
          </span>
        </div>

        {passwordRecoveryMode ? (
          <>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">
                Set a new password
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
                Choose a new password for your SafeStride account to complete password
                recovery.
              </p>
            </div>

            <form onSubmit={handleCompleteRecoverySubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="recovery-password"
                  className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
                >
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
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="recovery-confirm"
                  className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
                >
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
                  className={inputClass}
                />
              </div>

              {errorMessage && (
                <p role="alert" className="text-sm font-medium text-[#DC2626] dark:text-red-400">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white py-3 px-4 text-sm font-semibold disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{submitting ? 'Updating Password...' : 'Update Password'}</span>
              </button>

              <button
                type="button"
                onClick={clearPasswordRecoveryMode}
                className="w-full min-h-[44px] text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:underline cursor-pointer"
              >
                Continue to workspace instead
              </button>
            </form>
          </>
        ) : !forgotMode ? (
          <>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">
                Welcome back
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
                Sign in to access your private SafeStride safety tools, contacts, and
                health insights.
              </p>
            </div>

            {!isConfigured && configMessage && (
              <NoticeBanner title="Account Service Unavailable">
                {configMessage}
              </NoticeBanner>
            )}

            {activeBannerNotice && (
              <NoticeBanner title="Sign In Required">
                {activeBannerNotice}
              </NoticeBanner>
            )}

            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
                >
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
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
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
                    className="text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:underline cursor-pointer py-1"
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
                    className={`${inputClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#A78BFA] hover:text-[#1E293B] dark:hover:text-white cursor-pointer"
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
                <div role="alert" className="space-y-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3">
                  <p className="text-sm font-medium text-[#DC2626] dark:text-red-300">
                    {errorMessage}
                  </p>
                  {unconfirmedEmail && (
                    <button
                      type="button"
                      disabled={resendingConfirmation}
                      onClick={handleResendConfirmation}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA] underline underline-offset-2 disabled:opacity-60 cursor-pointer"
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
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white py-3 px-4 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
              </button>
            </form>

            <div className="pt-4 border-t border-[#DDD6FE] dark:border-[#3B2B5E] flex items-center justify-between text-sm">
              <span className="text-[#475569] dark:text-[#C4B5FD]">New to SafeStride?</span>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="min-h-[44px] px-2 font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:underline cursor-pointer"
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
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back to Sign In
            </button>

            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">
                Reset your password
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
                Enter your registered email address to receive a password recovery link.
              </p>
            </div>

            {!isConfigured && configMessage && (
              <NoticeBanner title="Account Service Unavailable">
                {configMessage}
              </NoticeBanner>
            )}

            <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-email"
                  className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
                >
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
                  className={inputClass}
                />
              </div>

              {errorMessage && (
                <p role="alert" className="text-sm font-medium text-[#DC2626] dark:text-red-400">
                  {errorMessage}
                </p>
              )}

              {statusNotice && (
                <NoticeBanner title="Password Recovery">{statusNotice}</NoticeBanner>
              )}

              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white py-3 px-4 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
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
