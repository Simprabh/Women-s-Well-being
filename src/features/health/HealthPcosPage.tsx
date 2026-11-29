import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { HEALTH_SOURCES, SYNTHETIC_PCOS_LOGS } from '../../data/day1Placeholders';
import type { SyntheticPcosLog } from '../../types/safestride';
import { SafeImage } from '../../components/common/SafeImage';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { CitationList } from '../../components/common/CitationList';

export function HealthPcosPage() {
  const [logs, setLogs] = useState<SyntheticPcosLog[]>(SYNTHETIC_PCOS_LOGS);
  const [cycleDay, setCycleDay] = useState('15');
  const [painLevel, setPainLevel] = useState('2');
  const [fatigueLevel, setFatigueLevel] = useState('4');
  const [sleepHours, setSleepHours] = useState('7.5');
  const [mood, setMood] = useState('Steady');
  const [notes, setNotes] = useState('');
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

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
      'Added to in-memory Day 1 synthetic preview only. PostgreSQL health-log persistence will be implemented in Days 3–5.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Editorial Image */}
      <section className="rounded-2xl bg-white border border-[#DDD5F2] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-[#5B4B9E]">
            Educational Health Resource · Synthetic Tracker Prototype
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            Women’s Health &amp; PCOS Support
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Polycystic Ovary Syndrome (PCOS) is a common hormonal condition affecting
            ovulation, metabolic health, energy, and skin. Explore evidence-based
            summaries and preview the structured symptom tracker using fictional test
            records.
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
        All symptom records displayed below are <strong>fictional synthetic test data</strong>{' '}
        for IT505 prototype evaluation. Educational content summarizes published WHO,
        NIH/NICHD, NHS, and ACOG materials and does not constitute medical advice.
      </NoticeBanner>

      {/* PCOS Key Clinical Facts */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
