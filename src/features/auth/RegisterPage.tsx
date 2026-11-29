import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { PageId } from '../../types/safestride';
import { NoticeBanner } from '../../components/common/NoticeBanner';

interface RegisterPageProps {
  onNavigate: (page: PageId) => void;
}

export function RegisterPage({ onNavigate }: RegisterPageProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [day1Notice, setDay1Notice] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setDay1Notice(null);

    if (!fullName.trim()) {
      setValidationError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setValidationError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setValidationError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setValidationError('Password and confirmation do not match.');
      return;
    }

    setValidationError(null);
    setDay1Notice(
      'Validation passed. Account registration is not active yet in Day 1—Supabase authentication and PostgreSQL persistence will be connected on Day 3. No account was created.'
    );
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-[#F8F6FC] py-12 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#101A33]">Create your Safestride account</h1>
          <p className="text-sm text-[#475569]">
            Day 1 registration interface preview. Private user data will be stored in
            PostgreSQL starting Day 3.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reg-fullname" className="block text-sm font-medium text-[#101A33]">
              Full Name
            </label>
            <input
              id="reg-fullname"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Nadia Mensah"
              className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="block text-sm font-medium text-[#101A33]">
              Email Address
            </label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password" className="block text-sm font-medium text-[#101A33]">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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

          <div className="space-y-1.5">
            <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#101A33]">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
            />
          </div>

          {validationError && (
            <p role="alert" className="text-sm font-medium text-[#B91C1C]">
              {validationError}
            </p>
          )}

          {day1Notice && (
            <NoticeBanner title="Backend Not Connected (Day 1)">
              {day1Notice}
            </NoticeBanner>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#101A33] text-white py-3 px-4 text-sm font-semibold hover:bg-[#1A294D] transition-colors cursor-pointer"
          >
            Create Account
          </button>
        </form>

        <div className="pt-4 border-t border-[#EFEBF9] flex items-center justify-between text-sm">
          <span className="text-[#475569]">Already have an account?</span>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="font-semibold text-[#5B4B9E] hover:text-[#483A84] cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
