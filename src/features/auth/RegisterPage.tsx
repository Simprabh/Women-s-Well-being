import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Shield } from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useAuth } from '../../context/AuthContext';

interface RegisterPageProps {
  onNavigate: (page: PageId) => void;
}

export function RegisterPage({ onNavigate }: RegisterPageProps) {
  const { isConfigured, configMessage, signUpWithEmail } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSuccessNotice(null);

    const trimmedName = fullName.trim().replace(/\s+/g, ' ');
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setValidationError('Please enter your full name.');
      return;
    }
    if (trimmedName.length > 120) {
      setValidationError('Full name must be 120 characters or fewer.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setValidationError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setValidationError(
        'Password must be at least 8 characters and include at least one letter and one number.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setValidationError('Password and confirmation do not match.');
      return;
    }

    setValidationError(null);
    setSubmitting(true);

    try {
      const result = await signUpWithEmail(trimmedName, trimmedEmail, password);
      if (!result.ok) {
        setValidationError(result.message);
        return;
      }

      if (result.requiresEmailConfirmation) {
        setSuccessNotice(result.message);
        setPassword('');
        setConfirmPassword('');
      } else {
        onNavigate('dashboard');
      }
    } finally {
      setSubmitting(false);
    }
  };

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

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">
            Create your SafeStride account
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
            Set up your private safety workspace, trusted contacts, and health preferences.
          </p>
        </div>

        {!isConfigured && configMessage && (
          <NoticeBanner title="Account Service Unavailable">
            {configMessage}
          </NoticeBanner>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="reg-fullname"
              className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
            >
              Full Name
            </label>
            <input
              id="reg-fullname"
              type="text"
              autoComplete="name"
              required
              disabled={submitting}
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Nadia Mensah"
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-email"
              className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
            >
              Email Address
            </label>
            <input
              id="reg-email"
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
            <label
              htmlFor="reg-password"
              className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                disabled={submitting}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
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
            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">
              Minimum 8 characters, including at least one letter and one number.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-confirm"
              className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
            >
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={submitting}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className={inputClass}
            />
          </div>

          {validationError && (
            <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3">
              <p className="text-sm font-medium text-[#DC2626] dark:text-red-300">
                {validationError}
              </p>
            </div>
          )}

          {successNotice && (
            <NoticeBanner title="Check Your Email to Confirm">
              <div className="space-y-2">
                <p>{successNotice}</p>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA] underline underline-offset-2 cursor-pointer"
                >
                  Go to Sign In
                </button>
              </div>
            </NoticeBanner>
          )}

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white py-3 px-4 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-[#DDD6FE] dark:border-[#3B2B5E] flex items-center justify-between text-sm">
          <span className="text-[#475569] dark:text-[#C4B5FD]">Already have an account?</span>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="min-h-[44px] px-2 font-semibold text-[#6D28D9] dark:text-[#A78BFA] hover:underline cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
