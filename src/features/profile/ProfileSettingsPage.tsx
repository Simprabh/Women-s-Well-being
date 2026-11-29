import { useState, type FormEvent } from 'react';
import { NoticeBanner } from '../../components/common/NoticeBanner';

export function ProfileSettingsPage() {
  const [displayName, setDisplayName] = useState('Sample User (Preview)');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [discreetMode, setDiscreetMode] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const handleSavePreview = (e: FormEvent) => {
    e.preventDefault();
    setSaveMessage(
      'Preferences updated in local Day 1 preview state only. Persistent PostgreSQL profile updates will be enabled on Day 3.'
    );
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
          Profile &amp; Privacy Settings
        </h1>
        <p className="text-sm sm:text-base text-[#475569]">
          Manage account details and inspect Safestride&apos;s data-minimization defaults.
        </p>
      </section>

      <NoticeBanner title="Day 1 Profile Preview">
        No database session is active yet. Changes made here apply only to your current
        browser view.
      </NoticeBanner>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSavePreview}
          className="lg:col-span-7 rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-5"
        >
          <h2 className="text-lg font-bold text-[#101A33]">Account Details</h2>

          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="block text-sm font-medium text-[#101A33]">
              Display Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] focus:border-[#5B4B9E] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-email" className="block text-sm font-medium text-[#101A33]">
              Email Address (Connected on Day 3)
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value="not-connected-day1@example.test"
              className="w-full rounded-xl border border-[#EFEBF9] bg-[#F8F6FC] px-3.5 py-2.5 text-sm text-[#64748B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-lang" className="block text-sm font-medium text-[#101A33]">
              Preferred Language
            </label>
            <select
              id="profile-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] focus:border-[#5B4B9E] focus:outline-none"
            >
              <option value="English">English</option>
              <option value="French">French</option>
              <option value="Spanish">Spanish</option>
              <option value="Swahili">Swahili</option>
            </select>
          </div>

          <div className="flex items-start justify-between gap-4 pt-2 border-t border-[#EFEBF9]">
            <div>
              <p className="text-sm font-medium text-[#101A33]">
                Low-Visibility Interface Cue
              </p>
              <p className="text-xs text-[#475569]">
                Preview preference for muted workspace headings on shared screens.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Enable low-visibility interface cue"
              checked={discreetMode}
              onChange={(e) => setDiscreetMode(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#5B4B9E] cursor-pointer"
            />
          </div>

          {saveMessage && <p className="text-xs text-[#475569]">{saveMessage}</p>}

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#101A33] text-white text-sm font-semibold hover:bg-[#1A294D] transition-colors cursor-pointer"
          >
            Save Preview Preferences
          </button>
        </form>

        <aside className="lg:col-span-5 rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4 h-fit">
          <h2 className="text-lg font-bold text-[#101A33]">Privacy Architecture Defaults</h2>
          <ul className="space-y-3 text-sm text-[#475569]">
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
              Public educational modules in Firestore (Option B); private user records in
              Supabase PostgreSQL.
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
