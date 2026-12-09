import { useState } from 'react';
import type { PcosMoodCategory } from '../../types/safestride';

export interface CycleHistoryPoint {
  date: string;
  cycle_day: number | null;
  pain_level: number | null;
  mood_category: PcosMoodCategory | null;
}

interface CycleHistoryChartProps {
  points: CycleHistoryPoint[];
}

export function CycleHistoryChart({ points }: CycleHistoryChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const cycleValues = points
    .map((p) => p.cycle_day)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const maxCycleDay = Math.max(35, ...cycleValues);

  const width = 760;
  const height = 250;
  const padLeft = 52;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) =>
    points.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (points.length - 1)) * plotW;

  const getY = (cycleDay: number) =>
    padTop + plotH - (Math.min(maxCycleDay, Math.max(0, cycleDay)) / maxCycleDay) * plotH;

  const yTicks = [0, Math.round(maxCycleDay * 0.5), maxCycleDay];
  const labelStep = points.length > 10 ? Math.ceil(points.length / 7) : 1;

  return (
    <div className="rounded-2xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
            Menstrual Cycle Day History (Sample Wellness Logs)
          </h3>
          <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
            Tracks recorded cycle day progressions over time. Unlogged cycle days remain blank
            rather than zero.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#A78BFA] shrink-0">
          Scale: Day 1 – {maxCycleDay}
        </span>
      </div>

      {cycleValues.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#201633] border border-[#EDE9FE] dark:border-[#3B2B5E] p-6 text-sm text-[#475569] dark:text-[#C4B5FD] text-center">
          No cycle day measurements appear within the selected log range.
        </div>
      ) : (
        <>
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label="Menstrual cycle day history chart across sample PCOS wellness logs"
              className="w-full min-w-[520px] h-auto block select-none"
            >
              <rect
                x={0}
                y={0}
                width={width}
                height={height}
                rx={12}
                style={{ fill: 'var(--ss-surface)' }}
              />

              {yTicks.map((tick, idx) => {
                const y = getY(tick);
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      style={{
                        stroke: idx === 0 ? 'var(--ss-axis)' : 'var(--ss-grid)',
                      }}
                      strokeWidth={idx === 0 ? 1.25 : 1}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      style={{ fill: 'var(--ss-text-muted)' }}
                      className="font-mono"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {points.map((pt, idx) => {
                const x = getX(idx);
                const showLabel = idx % labelStep === 0 || idx === points.length - 1;
                const isSelected = selectedIdx === idx;
                if (pt.cycle_day === null) {
                  return (
                    <g key={pt.date}>
                      {showLabel && (
                        <text
                          x={x}
                          y={height - 14}
                          textAnchor="middle"
                          fontSize="10"
                          style={{ fill: 'var(--ss-text-muted)' }}
                          className="font-mono"
                        >
                          {pt.date.slice(5)}
                        </text>
                      )}
                    </g>
                  );
                }

                const y = getY(pt.cycle_day);
                const baseY = getY(0);
                const stemColor =
                  pt.pain_level !== null && pt.pain_level >= 7
                    ? '#DC2626'
                    : pt.pain_level !== null && pt.pain_level >= 4
                      ? '#E84C88'
                      : '#6D28D9';

                return (
                  <g
                    key={pt.date}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.date}: Cycle day ${pt.cycle_day}`}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onMouseLeave={() => setSelectedIdx(null)}
                    onFocus={() => setSelectedIdx(idx)}
                    onBlur={() => setSelectedIdx(null)}
                    className="cursor-pointer focus:outline-none"
                  >
                    <line
                      x1={x}
                      y1={baseY}
                      x2={x}
                      y2={y}
                      stroke={stemColor}
                      strokeWidth={isSelected ? 4 : 2.5}
                      strokeOpacity={0.35}
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 7 : 5}
                      fill={stemColor}
                      style={{ stroke: 'var(--ss-surface)' }}
                      strokeWidth={1.75}
                    />
                    {showLabel && (
                      <text
                        x={x}
                        y={height - 14}
                        textAnchor="middle"
                        fontSize="10"
                        style={{ fill: 'var(--ss-text-muted)' }}
                        className="font-mono"
                      >
                        {pt.date.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#201633] border border-[#EDE9FE] dark:border-[#3B2B5E] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            {selectedIdx !== null && points[selectedIdx] ? (
              <div className="flex flex-wrap items-center gap-3 text-[#1E293B] dark:text-white">
                <span className="font-mono font-semibold">{points[selectedIdx].date}</span>
                <span>
                  Cycle Day:{' '}
                  <strong className="font-mono tabular-nums">
                    {points[selectedIdx].cycle_day ?? 'Not logged (null)'}
                  </strong>
                </span>
                <span>
                  Pain:{' '}
                  <strong className="font-mono tabular-nums">
                    {points[selectedIdx].pain_level !== null
                      ? `${points[selectedIdx].pain_level}/10`
                      : 'Not logged (null)'}
                  </strong>
                </span>
                <span>
                  Mood:{' '}
                  <strong className="capitalize">
                    {points[selectedIdx].mood_category ?? 'Not logged'}
                  </strong>
                </span>
              </div>
            ) : (
              <span className="text-[#64748B] dark:text-[#C4B5FD]">
                Marker colour reflects recorded pain level: Royal Purple (0–3 / unlogged), Rose
                Pink (4–6), Red (7–10).
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
