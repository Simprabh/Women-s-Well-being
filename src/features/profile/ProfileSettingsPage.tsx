import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useAuth } from '../../context/AuthContext';
import type { SupportedLanguage } from '../../types/safestride';

const LANGUAGE_OPTIONS: { value: SupportedLanguage; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'French' },
  { value: 'es', label: 'Spanish' },
  { value: 'sw', label: 'Swahili' },
];

export function ProfileSettingsPage() {
  const {
    user,
    profile,
    profileLoading,
    profileError,
    refreshProfile,
    updateProfile,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>('en');
  const [discreetMode, setDiscreetMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setPreferredLanguage(profile.preferred_language);
      setDiscreetMode(profile.discreet_mode_enabled);
    }
  }, [profile]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSaveMessage(null);

    const trimmedName = fullName.trim().replace(/\s+/g, ' ');
    if (!trimmedName) {
      setErrorMessage('Full name cannot be empty.');
      return;
    }
    if (trimmedName.length > 120) {
      setErrorMessage('Full name must be 120 characters or fewer.');
      return;
    }

    setSaving(true);
    try {
      const result = await updateProfile({
        full_name: trimmedName,
        preferred_language: preferredLanguage,
        discreet_mode_enabled: discreetMode,
      });

      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }

      setSaveMessage(result.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            Profile &amp; Privacy Settings
          </h1>
          <p className="text-sm sm:text-base text-[#475569]">
            Manage your PostgreSQL profile record under Row-Level Security and review
            Safestride&apos;s data-minimization defaults.
          </p>
        </div>
        <button
          type="button"
          disabled={profileLoading}
          onClick={() => void refreshProfile()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#DDD5F2] text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 self-start sm:self-center cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${profileLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh Profile</span>
        </button>
      </section>

      {profileError && (
        <NoticeBanner variant="demo-sos" title="Profile Sync Issue">
          {profileError}
        </NoticeBanner>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#101A33]">Account Details</h2>
            {profileLoading && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#5B4B9E]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Loading profile...
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="block text-sm font-medium text-[#101A33]">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              maxLength={120}
              disabled={profileLoading || saving}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] focus:border-[#5B4B9E] focus:outline-none disabled:bg-[#F8F6FC]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-email" className="block text-sm font-medium text-[#101A33]">
              Authenticated Email Address (Read-Only)
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full rounded-xl border border-[#EFEBF9] bg-[#F8F6FC] px-3.5 py-2.5 text-sm text-[#64748B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-lang" className="block text-sm font-medium text-[#101A33]">
              Preferred Language
            </label>
            <select
              id="profile-lang"
              disabled={profileLoading || saving}
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
              className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] focus:border-[#5B4B9E] focus:outline-none disabled:bg-[#F8F6FC]"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-start justify-between gap-4 pt-2 border-t border-[#EFEBF9]">
            <div>
              <p className="text-sm font-medium text-[#101A33]">
                Low-Visibility Interface Cue (Discreet Mode)
              </p>
              <p className="text-xs text-[#475569]">
                Hides your display name in workspace headers on shared screens.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Enable low-visibility interface cue"
              disabled={profileLoading || saving}
              checked={discreetMode}
              onChange={(e) => setDiscreetMode(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#5B4B9E] cursor-pointer"
            />
          </div>

          {errorMessage && (
            <p role="alert" className="text-sm font-medium text-[#B91C1C]">
              {errorMessage}
            </p>
          )}

          {saveMessage && (
            <p role="status" className="text-sm font-medium text-[#5B4B9E]">
              {saveMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={profileLoading || saving || !profile}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#101A33] text-white text-sm font-semibold hover:bg-[#1A294D] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{saving ? 'Saving Preferences...' : 'Save Profile Preferences'}</span>
          </button>
        </form>

        <aside className="lg:col-span-5 rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4 h-fit">
          <h2 className="text-lg font-bold text-[#101A33]">Privacy Architecture Defaults</h2>
          <ul className="space-y-3 text-sm text-[#475569]">
            <li className="pb-3 border-b border-[#EFEBF9]">
              <strong className="block text-[#101A33]">Row-Level Security Active</strong>
              Your profile record is scoped to your Supabase Auth user ID with column-level
              restrictions on system-managed flags.
            </li>
            <li className="pb-3 border-b border-[#EFEBF9]">
              <strong className="block text-[#101A33]">AI Conversations</strong>
              Not stored in PostgreSQL or Firestore by default.
            </li>
            <li className="pb-3 border-b border-[#EFEBF9]">
              <strong className="block text-[#101A33]">Precise GPS Coordinates</strong>
              Not persisted by default; SOS operates in Demonstration Mode.
            </li>
            <li className="pb-3 border-b border-[#EFEBF9]">
              <strong className="block text-[#101A33]">Survivor Safety Plans</strong>
              Ephemeral in browser memory only; cleared on Quick Exit or tab close.
            </li>
            <li>
              <strong className="block text-[#101A33]">Public vs. Private Data Split</strong>
              Public educational modules belong in Firestore (Option B); private user records
              live in Supabase PostgreSQL.
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
