import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Monitor, Moon, RefreshCw, Sun } from 'lucide-react';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useAuth } from '../../context/AuthContext';
import { useTheme, type ThemePreference } from '../../context/ThemeContext';
import type { SupportedLanguage } from '../../types/safestride';

const LANGUAGE_OPTIONS: { value: SupportedLanguage; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'French' },
  { value: 'es', label: 'Spanish' },
  { value: 'sw', label: 'Swahili' },
];

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    value: 'system',
    label: 'System Default',
    description: 'Matches your device appearance automatically',
    icon: Monitor,
  },
  {
    value: 'light',
    label: 'Light Mode',
    description: 'Bright Pale Lavender and crisp White cards',
    icon: Sun,
  },
  {
    value: 'dark',
    label: 'Dark Mode',
    description: 'Midnight Plum canvas for calm low-light reading',
    icon: Moon,
  },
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
  const { preference, resolvedTheme, setThemePreference } = useTheme();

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

  const inputClass =
    'w-full min-h-[44px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-[#F5F3FF] focus:border-[#6D28D9] dark:focus:border-[#A78BFA] focus:outline-none disabled:opacity-60';

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B] dark:text-white">
            Profile, Privacy &amp; Appearance
          </h1>
          <p className="text-sm sm:text-base text-[#475569] dark:text-[#C4B5FD]">
            Customize your SafeStride display theme, language, discreet header preference,
            and privacy defaults.
          </p>
        </div>
        <button
          type="button"
          disabled={profileLoading}
          onClick={() => void refreshProfile()}
          className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white hover:border-[#6D28D9] dark:hover:border-[#A78BFA] disabled:opacity-60 self-start sm:self-center cursor-pointer"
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
        <div className="lg:col-span-7 space-y-6">
          {/* Appearance / Theme Selection Card */}
          <section id="appearance" style={{ scrollMarginTop: "12rem" }} className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
                  Appearance Theme
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                  Saved locally on this browser. Currently showing{' '}
                  <strong className="capitalize text-[#6D28D9] dark:text-[#A78BFA]">
                    {resolvedTheme} mode
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Choose appearance theme">
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = preference === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setThemePreference(opt.value)}
                    className={`min-h-[84px] text-left rounded-xl border p-3.5 space-y-1.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#6D28D9] dark:border-[#A78BFA] bg-[#F5F3FF] dark:bg-[#2D2047]'
                        : 'border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] hover:border-[#6D28D9] dark:hover:border-[#A78BFA]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`w-4 h-4 ${
                          selected
                            ? 'text-[#6D28D9] dark:text-[#A78BFA]'
                            : 'text-[#64748B] dark:text-[#A78BFA]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-[#1E293B] dark:text-white">
                        {opt.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-[#C4B5FD] leading-snug">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Account Details Form */}
          <form id="profile-details" style={{scrollMarginTop:"12rem"}}
            onSubmit={handleSaveProfile}
            className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
                Account Details
              </h2>
              {profileLoading && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#6D28D9] dark:text-[#A78BFA]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Loading profile...
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={120}
                disabled={profileLoading || saving}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-email"
                className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Account Email Address (Read-Only)
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full min-h-[44px] rounded-xl border border-[#EDE9FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] px-3.5 py-2.5 text-sm text-[#64748B] dark:text-[#A78BFA]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-lang"
                className="block text-sm font-medium text-[#1E293B] dark:text-[#F5F3FF]"
              >
                Preferred Language
              </label>
              <select
                id="profile-lang"
                disabled={profileLoading || saving}
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
                className={inputClass}
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-start justify-between gap-4 pt-3 border-t border-[#EDE9FE] dark:border-[#3B2B5E]">
              <div>
                <p className="text-sm font-medium text-[#1E293B] dark:text-white">
                  Discreet Mode (Low-Visibility Workspace Header)
                </p>
                <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                  Hides your display name on the dashboard and workspace headers on shared
                  screens.
                </p>
              </div>
              <input
                type="checkbox"
                aria-label="Enable low-visibility interface cue"
                disabled={profileLoading || saving}
                checked={discreetMode}
                onChange={(e) => setDiscreetMode(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#6D28D9] cursor-pointer"
              />
            </div>

            {errorMessage && (
              <p role="alert" className="text-sm font-medium text-[#DC2626] dark:text-red-400">
                {errorMessage}
              </p>
            )}

            {saveMessage && (
              <p role="status" className="text-sm font-medium text-[#15803D] dark:text-emerald-400">
                {saveMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={profileLoading || saving || !profile}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{saving ? 'Saving Preferences...' : 'Save Profile Preferences'}</span>
            </button>
          </form>
        </div>

        <aside id="privacy-settings" style={{scrollMarginTop:"12rem"}} className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 space-y-4 h-fit shadow-xs">
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Your Privacy Commitments
          </h2>
          <ul className="space-y-3 text-sm text-[#475569] dark:text-[#C4B5FD]">
            <li className="pb-3 border-b border-[#EDE9FE] dark:border-[#3B2B5E]">
              <strong className="block text-[#1E293B] dark:text-white">
                Private Account Isolation
              </strong>
              Your profile, trusted contacts, personal wellness entries and saved conversations are accessible through your authenticated account.
            </li>
            <li className="pb-3 border-b border-[#EDE9FE] dark:border-[#3B2B5E]">
              <strong className="block text-[#1E293B] dark:text-white">
                Private AI Conversations
              </strong>
              Unsaved chat messages are cleared on exit or refresh. Saved conversations and reusable prompts are stored privately when you choose to save them; you can delete them.
            </li>
            <li className="pb-3 border-b border-[#EDE9FE] dark:border-[#3B2B5E]">
              <strong className="block text-[#1E293B] dark:text-white">
                No Background GPS Tracking
              </strong>
              SafeStride never collects GPS in the background at any time outside an explicit tracking session. Coordinates
              are captured only during explicit-consent Personal Safety sessions.
            </li>
            <li className="pb-3 border-b border-[#EDE9FE] dark:border-[#3B2B5E]">
              <strong className="block text-[#1E293B] dark:text-white">
                Private Safety Plans
              </strong>
              Survivor checklists stay in memory by default. You can explicitly save or delete checked steps in GBV Support. Quick Exit clears the screen, not saved records.
            </li>
            <li>
              <strong className="block text-[#1E293B] dark:text-white">
                Trusted Institutional Content
              </strong>
              Educational health and crisis support libraries are separated from your
              private personal account records.
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
