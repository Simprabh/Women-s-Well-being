import { useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { SELF_DEFENCE_MODULES } from '../../data/day1Placeholders';
import { SafeImage } from '../../components/common/SafeImage';
import { NoticeBanner } from '../../components/common/NoticeBanner';

type CategoryFilter = 'All' | 'Situational Awareness' | 'Verbal Boundaries' | 'Physical Escape';

export function SelfDefencePage() {
  const [filter, setFilter] = useState<CategoryFilter>('All');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const categories: CategoryFilter[] = [
    'All',
    'Situational Awareness',
    'Verbal Boundaries',
    'Physical Escape',
  ];

  const visibleModules =
    filter === 'All'
      ? SELF_DEFENCE_MODULES
      : SELF_DEFENCE_MODULES.filter((m) => m.category === filter);

  const toggleStep = (key: string) => {
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#DDD5F2] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-[#5B4B9E]">
            Public Educational Catalog (Firestore Scheduled Day 5)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101A33]">
            Self-Defence Education &amp; Boundary Readiness
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Calm, prevention-centered guidance covering situational scanning, assertive
            verbal boundaries, and mechanical escape principles designed to help you reach
            safety quickly.
          </p>
        </div>
        <div className="lg:col-span-5 min-h-[220px] bg-[#EFEBF9]">
          <SafeImage
            src="/src/assets/images/safestride_self_defence_1795993020253.jpg"
            alt="Instructor demonstrating balanced defensive stance and verbal boundary posture in a calm studio"
            fallbackTitle="Self-Defence & Situational Awareness"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <NoticeBanner title="Educational Safety Principle">
        Self-defence training prioritizes awareness, de-escalation, and safe distance
        creation. Practice physical drills only in a supervised, padded environment.
      </NoticeBanner>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter self-defence modules"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white border border-[#DDD5F2] w-fit"
      >
        {categories.map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#101A33] text-white'
                  : 'text-[#475569] hover:text-[#101A33] hover:bg-[#F8F6FC]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Module Cards */}
      <div className="space-y-5">
        {visibleModules.map((mod) => (
          <article
            key={mod.id}
            className="rounded-2xl bg-white border border-[#DDD5F2] p-6 space-y-4"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span className="font-medium text-[#5B4B9E]">{mod.category}</span>
                <span aria-hidden="true">·</span>
                <span>{mod.level}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{mod.durationMinutes} min drill</span>
              </div>
              <h2 className="text-xl font-bold text-[#101A33]">{mod.title}</h2>
              <p className="text-sm text-[#475569] leading-relaxed">{mod.summary}</p>
            </div>

            <div className="border-t border-[#EFEBF9] pt-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#101A33]">Practice Checklist</p>
              {mod.steps.map((step, idx) => {
                const key = `${mod.id}-${idx}`;
                const checked = Boolean(checkedSteps[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleStep(key)}
                    className="w-full text-left flex items-start gap-3 p-3 rounded-xl border border-[#EFEBF9] hover:bg-[#F8F6FC] transition-colors cursor-pointer"
                  >
                    {checked ? (
                      <CheckCircle2
                        className="w-5 h-5 text-[#5B4B9E] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-5 h-5 text-[#94A3B8] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`text-sm leading-relaxed ${
                        checked ? 'text-[#64748B] line-through' : 'text-[#101A33]'
                      }`}
                    >
                      {step}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#475569] bg-[#F8F6FC] rounded-xl px-4 py-3 border border-[#EFEBF9]">
              <strong className="text-[#101A33]">Safety note:</strong> {mod.safetyNote}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
