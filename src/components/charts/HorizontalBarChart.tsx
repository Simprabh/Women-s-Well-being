import { useMemo, useState } from 'react';

export interface HorizontalBarDatum {
  id: string;
  label: string;
  value: number | null;
  secondaryLabel?: string;
  tooltipDetail?: string;
}

interface HorizontalBarChartProps {
  title: string;
  subtitle?: string;
  unitLabel: string;
  items: HorizontalBarDatum[];
  fixedMaxValue?: number;
  emptyMessage?: string;
  footerNote?: string;
}

export function HorizontalBarChart({
  title,
  subtitle,
  unitLabel,
  items,
  fixedMaxValue,
  emptyMessage = 'No comparison observations are available for this selection.',
  footerNote,
}: HorizontalBarChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const maxValue = useMemo(() => {
    if (fixedMaxValue && fixedMaxValue > 0) return fixedMaxValue;
    let highest = 0;
    for (const item of items) {
      if (item.value !== null && Number.isFinite(item.value) && item.value > highest) {
        highest = item.value;
      }
    }
    if (highest <= 0) return 10;
    if (highest <= 10) return Math.ceil(highest);
    if (highest <= 100) return Math.ceil(highest / 10) * 10;
    const mag = Math.pow(10, Math.floor(Math.log10(highest)));
    return Math.ceil(highest / mag) * mag;
  }, [fixedMaxValue, items]);

  return (
    <div className="rounded-xl bg-[#F8F6FC] border border-[#DDD5F2] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-base font-bold text-[#101A33]">{title}</h3>
          {subtitle && <p className="text-xs text-[#475569]">{subtitle}</p>}
        </div>
        <span className="text-xs font-mono text-[#64748B] shrink-0">
          Baseline: 0 – {maxValue.toLocaleString()} {unitLabel}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg bg-white border border-[#EFEBF9] p-6 text-sm text-[#475569] text-center">
          {emptyMessage}
        </div>
      ) : (
        <div className="rounded-lg bg-white border border-[#EFEBF9] p-4 space-y-3">
          {items.map((item) => {
            const hasValue = item.value !== null && Number.isFinite(item.value);
            const widthPct = hasValue
              ? Math.max(0, Math.min(100, ((item.value as number) / maxValue) * 100))
              : 0;
            const isHovered = hoveredId === item.id;

            return (
              <div
                key={item.id}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(item.id)}
                onBlur={() => setHoveredId(null)}
                tabIndex={0}
                className={`rounded-lg p-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[#5B4B9E] ${
                  isHovered ? 'bg-[#F8F6FC]' : ''
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                  <div className="min-w-0">
                    <span className="text-xs sm:text-sm font-semibold text-[#101A33]">
                      {item.label}
                    </span>
                    {item.secondaryLabel && (
                      <span className="ml-2 text-xs text-[#64748B]">
                        {item.secondaryLabel}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono font-semibold tabular-nums text-[#101A33]">
                    {hasValue
                      ? `${(item.value as number).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unitLabel}`
                      : 'Unavailable (null)'}
                  </span>
                </div>

                {hasValue ? (
                  <div
                    className="w-full h-3 rounded-full bg-[#EFEBF9] overflow-hidden"
                    role="progressbar"
                    aria-label={`${item.label}: ${item.value} ${unitLabel}`}
                    aria-valuemin={0}
                    aria-valuemax={maxValue}
                    aria-valuenow={item.value as number}
                  >
                    <div
                      className="h-full rounded-full bg-[#5B4B9E] transition-all duration-300"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                ) : (
                  <div className="w-full h-3 rounded-full border border-dashed border-[#CBD5E1] bg-slate-50" />
                )}

                {isHovered && item.tooltipDetail && (
                  <p className="mt-1.5 text-xs text-[#475569]">{item.tooltipDetail}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {footerNote && <p className="text-xs text-[#64748B] leading-relaxed">{footerNote}</p>}
    </div>
  );
}
