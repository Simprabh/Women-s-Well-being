import { useState, type FormEvent } from 'react';
import { ExternalLink, Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { HEALTH_SOURCES, SYNTHETIC_PCOS_LOGS } from '../../data/day1Placeholders';
import type {
  PcosCategory,
  SyntheticPcosLog,
  VerifiedPcosResource,
} from '../../types/safestride';
import { SafeImage } from '../../components/common/SafeImage';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { CitationList } from '../../components/common/CitationList';
import { useVerifiedResources } from '../../hooks/useVerifiedResources';

const PCOS_CATEGORY_LABELS: Record<PcosCategory, string> = {
  overview: 'Overview',
  symptoms: 'Symptoms',
  diagnosis: 'Diagnosis',
  nutrition_lifestyle: 'Nutrition & Lifestyle',
  clinical_care: 'Clinical Care',
  mental_wellbeing: 'Mental Wellbeing',
};

export function HealthPcosPage() {
  const [logs, setLogs] = useState<SyntheticPcosLog[]>(SYNTHETIC_PCOS_LOGS);
  const [cycleDay, setCycleDay] = useState('15');
  const [painLevel, setPainLevel] = useState('2');
  const [fatigueLevel, setFatigueLevel] = useState('4');
  const [sleepHours, setSleepHours] = useState('7.5');
  const [mood, setMood] = useState('Steady');
  const [notes, setNotes] = useState('');
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  const {
    status: pcosResourceStatus,
    items: verifiedPcosResources,
    hasMore,
    loadingMore,
    errorMessage,
    reload,
    loadMore,
  } = useVerifiedResources<VerifiedPcosResource>({
    endpoint: '/api/resources/pcos',
    limit: 10,
  });

  const handleAddSyntheticLog = (e: FormEvent) => {
    e.preventDefault();
    const entry: SyntheticPcosLog = {
      id: `syn-preview-${Date.now()}`,
      logDate: new Date().toISOString().slice(0, 10),
      cycleDay: Math.max(1, Number(cycleDay) || 1),
      painLevel: Math.min(10, Math.max(0, Number(painLevel) || 0)),
      fatigueLevel: Math.min(10, Math.max(0, Number(fatigueLevel) || 0)),
      sleepHours: Math.min(24, Math.max(0, Number(sleepHours) || 0)),
      mood,
      notes: notes.trim() || 'Synthetic Day 1 UI preview entry.',
      isSyntheticTestRecord: true,
    };
    setLogs((prev) => [entry, ...prev]);
    setNotes('');
    setPreviewNotice(
      'Added to in-memory Day 1 synthetic preview only. Authenticated PCOS symptom persistence in PostgreSQL remains separate from Firestore educational guides.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Editorial Image */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-[#5B4B9E]">
            Educational Health Catalog (Firestore) · Synthetic Tracker Prototype
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            Women’s Health &amp; PCOS Support
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Polycystic Ovary Syndrome (PCOS) is a common hormonal condition affecting
            ovulation, metabolic health, energy, and skin. Explore evidence-based
            educational summaries and preview the structured symptom tracker using fictional
            test records.
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[220px] bg-[#EFEBF9]">
          <SafeImage
            src="/src/assets/images/safestride_pcos_wellness_1795993019483.jpg"
            alt="Minimalist wellness journal, herbal tea cup, and lavender sprig on stone surface"
            fallbackTitle="Women's Health & PCOS Wellness"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <NoticeBanner variant="synthetic" title="Synthetic Test Records & Medical Disclaimer">
        All symptom records displayed in the tracker below are{' '}
        <strong>fictional synthetic test data</strong> for IT505 prototype evaluation and
        are never stored in Firestore. Educational content summarizes published WHO,
        NIH/NICHD, NHS, and ACOG materials and does not constitute medical advice.
      </NoticeBanner>

      {/* Verified Firestore PCOS Educational Resources */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#101A33]">
                Verified PCOS Educational Guides (Firestore)
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#475569]">
              Fetched from <code className="font-mono text-xs">/api/resources/pcos</code>.
              Personal PCOS symptom logs are excluded from Firestore by architecture policy.
            </p>
          </div>
          {pcosResourceStatus !== 'unauthenticated' && (
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Guides
            </button>
          )}
        </div>

        {pcosResourceStatus === 'unauthenticated' && (
          <NoticeBanner title="Sign In to Query Verified PCOS Guides">
            Sign in to query verified PCOS educational documents from Firestore.
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'loading' && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            Loading verified PCOS educational guides from the backend catalog...
          </div>
        )}

        {pcosResourceStatus === 'unavailable' && (
          <NoticeBanner title="Verified PCOS Firestore Catalog Unavailable (HTTP 503)">
            {errorMessage ||
              'Server-side Firestore credentials are not configured or Firestore is temporarily unreachable.'}
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'error' && (
          <NoticeBanner title="Unable to Load Verified PCOS Guides">
            {errorMessage || 'An error occurred while loading verified PCOS guides.'}
          </NoticeBanner>
        )}

        {pcosResourceStatus === 'empty' && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-5 text-sm text-[#475569]">
            No published, verified PCOS educational guides are currently stored in Firestore.
          </div>
        )}

        {pcosResourceStatus === 'page_excluded_has_more' && hasMore && (
          <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 space-y-3 text-sm text-[#475569]">
            <p>
              No eligible records appeared on the current page after runtime verification
              filtering, but additional records remain in Firestore.
            </p>
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#EFEBF9]/40 disabled:opacity-60 cursor-pointer"
            >
              {loadingMore ? 'Checking next page...' : 'Check next page of PCOS guides'}
            </button>
          </div>
        )}

        {pcosResourceStatus === 'ready' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {verifiedPcosResources.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#5B4B9E]">
                        {PCOS_CATEGORY_LABELS[item.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{item.language}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#101A33]">{item.title}</h3>
                    <p className="text-sm text-[#475569] leading-relaxed">{item.summary}</p>
                    {item.key_points && item.key_points.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {item.key_points.map((pt, idx) => (
                          <li key={idx} className="text-sm text-[#334155] flex items-start gap-2">
                            <span className="text-[#5B4B9E] font-bold" aria-hidden="true">
                              —
                            </span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="text-xs text-[#475569] bg-white rounded-lg px-3 py-2 border border-[#DDD5F2]">
                      <strong className="text-[#101A33]">Medical disclaimer:</strong>{' '}
                      {item.medical_disclaimer}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#DDD5F2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span>
                      Verified: {item.source_name} ·{' '}
                      {new Date(item.last_verified_at).toLocaleDateString()}
                    </span>
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#5B4B9E] hover:text-[#483A84] underline underline-offset-2"
                    >
                      Source
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>

            {hasMore && (
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="px-4 py-2 rounded-xl border border-[#DDD5F2] bg-white text-xs font-semibold text-[#101A33] hover:bg-[#F8F6FC] disabled:opacity-60 cursor-pointer"
              >
                {loadingMore ? 'Loading more...' : 'Load more verified PCOS guides'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* PCOS Key Clinical Facts (Day 1 Static Overview Cards) */}
      <section className="space-y-3">
        <p className="text-xs font-semibold text-[#64748B]">
          Day 1 Static Reference Summary (Local UI Overview — Not Live Firestore Data)
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-2">
            <h2 className="text-base font-semibold text-[#101A33]">Common Signs</h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Irregular or absent periods, elevated androgen indicators (such as acne or
              excess facial/body hair), and polycystic ovarian morphology on ultrasound.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-2">
            <h2 className="text-base font-semibold text-[#101A33]">
              Why Structured Tracking Helps
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Consistent cycle, pain, fatigue, and sleep logs help clinicians evaluate
              patterns over 3–6 months rather than relying on memory alone.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#DDD5F2] p-5 space-y-2">
            <h2 className="text-base font-semibold text-[#101A33]">Care Pathways</h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Evidence-based management combines individualized nutrition, physical
              activity, sleep support, and targeted medical therapy guided by a clinician.
            </p>
          </div>
        </div>
      </section>

      {/* Synthetic Symptom Tracker Interface */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-[#101A33]">
              PCOS Symptom Tracker (Synthetic Prototype)
            </h2>
            <p className="text-sm text-[#475569]">
              Preview daily log capture and tabular history. Entries added here remain in
              local Day 1 state only.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLogs(SYNTHETIC_PCOS_LOGS);
              setPreviewNotice('Restored default synthetic test records.');
            }}
            className="px-3.5 py-2 rounded-lg border border-[#DDD5F2] text-xs font-medium text-[#101A33] hover:bg-[#F8F6FC] self-start sm:self-center cursor-pointer"
          >
            Reset Synthetic Data
          </button>
        </div>

        {/* Synthetic Summary Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5">
            <p className="text-xs text-[#64748B]">Synthetic Entries</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {logs.length}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5">
            <p className="text-xs text-[#64748B]">Avg Pain (Test)</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {(logs.reduce((sum, l) => sum + l.painLevel, 0) / logs.length).toFixed(1)}/10
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5">
            <p className="text-xs text-[#64748B]">Avg Fatigue (Test)</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {(logs.reduce((sum, l) => sum + l.fatigueLevel, 0) / logs.length).toFixed(1)}/10
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F6FC] border border-[#EFEBF9] p-3.5">
            <p className="text-xs text-[#64748B]">Avg Sleep (Test)</p>
            <p className="text-lg font-bold font-mono text-[#101A33] tabular-nums mt-0.5">
              {(logs.reduce((sum, l) => sum + l.sleepHours, 0) / logs.length).toFixed(1)}h
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddSyntheticLog}
          className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="space-y-1">
              <label htmlFor="pcos-cycle" className="block text-xs font-medium text-[#101A33]">
                Cycle Day
              </label>
              <input
                id="pcos-cycle"
                type="number"
                min={1}
                max={90}
                value={cycleDay}
                onChange={(e) => setCycleDay(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pcos-pain" className="block text-xs font-medium text-[#101A33]">
                Pain (0–10)
              </label>
              <input
                id="pcos-pain"
                type="number"
                min={0}
                max={10}
                value={painLevel}
                onChange={(e) => setPainLevel(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pcos-fatigue" className="block text-xs font-medium text-[#101A33]">
                Fatigue (0–10)
              </label>
              <input
                id="pcos-fatigue"
                type="number"
                min={0}
                max={10}
                value={fatigueLevel}
                onChange={(e) => setFatigueLevel(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pcos-sleep" className="block text-xs font-medium text-[#101A33]">
                Sleep (hrs)
              </label>
              <input
                id="pcos-sleep"
                type="number"
                step="0.5"
                min={0}
                max={24}
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#5B4B9E] focus:outline-none"
              />
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label htmlFor="pcos-mood" className="block text-xs font-medium text-[#101A33]">
                Mood
              </label>
              <select
                id="pcos-mood"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="w-full rounded-xl border border-[#DDD5F2] bg-white px-3 py-2 text-sm focus:border-[#5B4B9E] focus:outline-none"
              >
                <option value="Steady">Steady</option>
                <option value="Calm">Calm</option>
                <option value="Tired">Tired</option>
                <option value="Anxious">Anxious</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional synthetic test note..."
              aria-label="Optional synthetic test note"
              className="flex-1 rounded-xl border border-[#DDD5F2] bg-white px-3.5 py-2.5 text-sm text-[#101A33] placeholder:text-[#94A3B8] focus:border-[#5B4B9E] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#101A33] text-white text-sm font-semibold hover:bg-[#1A294D] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Synthetic Entry
            </button>
          </div>
          {previewNotice && <p className="text-xs text-[#475569]">{previewNotice}</p>}
        </form>

        {/* Tabular Synthetic Records */}
        <div className="overflow-x-auto border border-[#EFEBF9] rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#EFEBF9] bg-[#F8F6FC] text-xs font-semibold text-[#475569]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Cycle Day</th>
                <th className="py-3 px-4 text-right">Pain</th>
                <th className="py-3 px-4 text-right">Fatigue</th>
                <th className="py-3 px-4 text-right">Sleep</th>
                <th className="py-3 px-4">Mood</th>
                <th className="py-3 px-4">Synthetic Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBF9]">
              {logs.map((row) => (
                <tr key={row.id} className="hover:bg-[#F8F6FC]/60">
                  <td className="py-3 px-4 font-mono text-xs text-[#101A33] tabular-nums whitespace-nowrap">
                    {row.logDate}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {row.cycleDay}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {row.painLevel}/10
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {row.fatigueLevel}/10
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {row.sleepHours.toFixed(1)}h
                  </td>
                  <td className="py-3 px-4 text-[#334155]">{row.mood}</td>
                  <td className="py-3 px-4 text-[#475569]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CitationList heading="Verified Clinical Reference Sources (PCOS)" sources={HEALTH_SOURCES} />
    </div>
  );
}
