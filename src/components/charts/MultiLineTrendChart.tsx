import { useMemo, useState } from 'react';

export interface MultiLineSeries {
  id: string;
  label: string;
  subtitle?: string;
  color?: string;
  points: {
    xLabel: string;
    value: number | null;
  }[];
}

interface MultiLineTrendChartProps {
  title: string;
  subtitle?: string;
  yAxisLabel: string;
  unitSuffix?: string;
  series: MultiLineSeries[];
  xLabels: string[];
  fixedMaxY?: number;
  emptyMessage?: string;
  ariaLabel: string;
}

const SERIES_COLORS = [
  '#6D28D9',
  '#E84C88',
  '#0F766E',
  '#A78BFA',
  '#D97706',
  '#2563EB',
  '#DB2777',
  '#15803D',
  '#9333EA',
  '#0284C7',
  '#BE123C',
  '#64748B',
];

function computeNiceMaxY(maxVal: number, fixedMaxY?: number): number {
  if (fixedMaxY && fixedMaxY > 0) return fixedMaxY;
  if (maxVal <= 0) return 10;
  if (maxVal <= 10) return Math.ceil(maxVal);
  if (maxVal <= 100) return Math.ceil(maxVal / 10) * 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  return Math.ceil(maxVal / magnitude) * magnitude;
}

function formatTickValue(val: number): string {
  if (Math.abs(val) >= 1000) {
    return val.toLocaleString(undefined, { maximumFractionDigits: 0 });
  }
  if (Number.isInteger(val)) return String(val);
  return val.toFixed(1);
}

export function MultiLineTrendChart({
  title,
  subtitle,
  yAxisLabel,
  unitSuffix = '',
  series,
  xLabels,
  fixedMaxY,
  emptyMessage = 'No observations available for the selected filters.',
  ariaLabel,
}: MultiLineTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 760;
  const height = 300;
  const padLeft = 58;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { maxY, ticks, hasAnyValue } = useMemo(() => {
    let highest = 0;
    let found = false;
    for (const s of series) {
      for (const p of s.points) {
        if (p.value !== null && Number.isFinite(p.value)) {
          found = true;
          if (p.value > highest) highest = p.value;
        }
      }
    }
    const ceiling = computeNiceMaxY(highest, fixedMaxY);
    const tickValues = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ceiling * ratio);
    return { maxY: ceiling, ticks: tickValues, hasAnyValue: found };
  }, [fixedMaxY, series]);

  const xCount = xLabels.length;
  const getX = (idx: number) => {
    if (xCount <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (xCount - 1)) * plotW;
  };
  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(maxY, val));
    return padTop + plotH - (clamped / maxY) * plotH;
  };

  const labelStep = xCount > 12 ? Math.ceil(xCount / 8) : xCount > 7 ? 2 : 1;

  return (
    <div className="rounded-2xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-base font-bold text-[#1E293B] dark:text-white">{title}</h3>
          {subtitle && (
            <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">{subtitle}</p>
          )}
        </div>
        <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#A78BFA] shrink-0">
          Y-axis: 0 – {formatTickValue(maxY)} {yAxisLabel}
        </span>
      </div>

      {!hasAnyValue || xCount === 0 || series.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#201633] border border-[#EDE9FE] dark:border-[#3B2B5E] p-6 text-sm text-[#475569] dark:text-[#C4B5FD] text-center">
          {emptyMessage}
        </div>
      ) : (
        <>
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={ariaLabel}
              className="w-full min-w-[540px] h-auto block select-none"
            >
              <rect
                x={0}
                y={0}
                width={width}
                height={height}
                rx={12}
                style={{ fill: 'var(--ss-surface)' }}
              />

              {/* Zero-baseline horizontal gridlines */}
              {ticks.map((tickVal, idx) => {
                const y = getY(tickVal);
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
                      {formatTickValue(tickVal)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical hover guide */}
              {hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < xCount && (
                <line
                  x1={getX(hoveredIdx)}
                  y1={padTop}
                  x2={getX(hoveredIdx)}
                  y2={padTop + plotH}
                  style={{ stroke: 'var(--ss-border)' }}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                />
              )}

              {/* X-axis labels */}
              {xLabels.map((lbl, idx) => {
                if (idx % labelStep !== 0 && idx !== xCount - 1) return null;
                return (
                  <text
                    key={`${lbl}-${idx}`}
                    x={getX(idx)}
                    y={height - 16}
                    textAnchor="middle"
                    fontSize="11"
                    style={{ fill: 'var(--ss-text-muted)' }}
                    className="font-mono"
                  >
                    {lbl}
                  </text>
                );
              })}

              {/* Series paths — broken whenever value === null so gaps are never coerced to 0 or bridged across missing periods */}
              {series.map((s, sIdx) => {
                const color = s.color ?? SERIES_COLORS[sIdx % SERIES_COLORS.length];
                const segments: string[] = [];
                let currentSegment: string[] = [];
                let validPointCount = 0;

                s.points.forEach((pt, pIdx) => {
                  if (pt.value === null || !Number.isFinite(pt.value)) {
                    if (currentSegment.length > 1) {
                      segments.push(currentSegment.join(' '));
                    }
                    currentSegment = [];
                    return;
                  }
                  validPointCount += 1;
                  const cmd = currentSegment.length === 0 ? 'M' : 'L';
                  currentSegment.push(
                    `${cmd} ${getX(pIdx).toFixed(1)} ${getY(pt.value).toFixed(1)}`
                  );
                });
                if (currentSegment.length > 1) {
                  segments.push(currentSegment.join(' '));
                }

                const isSingleObservation = validPointCount === 1;

                return (
                  <g key={s.id}>
                    {segments.map((d, segIdx) => (
                      <path
                        key={segIdx}
                        d={d}
                        fill="none"
                        stroke={color}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                    {s.points.map((pt, pIdx) => {
                      if (pt.value === null || !Number.isFinite(pt.value)) return null;
                      const cx = getX(pIdx);
                      const cy = getY(pt.value);
                      const isActive = hoveredIdx === pIdx;
                      return (
                        <g key={`${s.id}-${pIdx}`}>
                          {isSingleObservation && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={isActive ? 10 : 8}
                              fill={color}
                              fillOpacity={0.18}
                            />
                          )}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isActive ? 6 : isSingleObservation ? 5 : 3.75}
                            fill={color}
                            style={{ stroke: 'var(--ss-surface)' }}
                            strokeWidth={1.75}
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Transparent vertical interaction slices for smooth mouse & keyboard inspection */}
              {xLabels.map((lbl, idx) => {
                const sliceWidth = xCount > 1 ? plotW / xCount : plotW;
                const xStart =
                  xCount > 1
                    ? getX(idx) - sliceWidth / 2
                    : padLeft;
                return (
                  <rect
                    key={`hit-${lbl}-${idx}`}
                    x={Math.max(padLeft, xStart)}
                    y={padTop}
                    width={sliceWidth}
                    height={plotH}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect ${lbl}`}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    className="cursor-pointer focus:outline-none"
                  />
                );
              })}
            </svg>
          </div>

          {/* Interactive Readout Panel */}
          <div className="rounded-xl bg-white dark:bg-[#201633] border border-[#EDE9FE] dark:border-[#3B2B5E] px-3.5 py-2.5 text-xs">
            {hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < xCount ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="font-mono font-semibold text-[#1E293B] dark:text-white">
                  Period: {xLabels[hoveredIdx]}
                </span>
                {series.map((s, idx) => {
                  const pt = s.points[hoveredIdx];
                  const color = s.color ?? SERIES_COLORS[idx % SERIES_COLORS.length];
                  return (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1.5 text-[#475569] dark:text-[#E2D9F3]"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium">{s.label}:</span>
                      <span className="font-mono tabular-nums text-[#1E293B] dark:text-white">
                        {pt?.value !== null && pt?.value !== undefined
                          ? `${pt.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}${unitSuffix}`
                          : 'Unavailable (null)'}
                      </span>
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="text-[#64748B] dark:text-[#C4B5FD]">
                Hover or tab across data points to inspect values. Gaps indicate missing
                observations (<span className="font-mono">null</span>), which are never
                plotted as zero.
              </p>
            )}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            {series.map((s, idx) => (
              <div
                key={s.id}
                className="inline-flex items-center gap-1.5 text-[#475569] dark:text-[#E2D9F3]"
              >
                <span
                  className="w-3 h-1 rounded-full shrink-0"
                  style={{ backgroundColor: s.color ?? SERIES_COLORS[idx % SERIES_COLORS.length] }}
                  aria-hidden="true"
                />
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
