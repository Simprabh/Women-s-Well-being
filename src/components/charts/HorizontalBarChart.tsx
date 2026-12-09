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
    <div className="rounded-2xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-base font-bold text-[#1E293B] dark:text-white">{title}</h3>
          {subtitle && (
            <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">{subtitle}</p>
          )}
        </div>
        <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#A78BFA] shrink-0">
          Scale: 0 – {maxValue.toLocaleString()} {unitLabel}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#201633] border border-[#EDE9FE] dark:border-[#3B2B5E] p-6 text-sm text-[#475569] dark:text-[#C4B5FD] text-center">
          {emptyMessage}
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#201633] border border-[#EDE9FE] dark:border-[#3B2B5E] p-4 space-y-2.5">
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
                className={`rounded-xl p-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[#6D28D9] dark:focus:ring-[#A78BFA] ${
                  isHovered ? 'bg-[#F5F3FF] dark:bg-[#2A1D42]' : ''
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                  <div className="min-w-0">
                    <span className="text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-white">
                      {item.label}
                    </span>
                    {item.secondaryLabel && (
                      <span className="ml-2 text-xs text-[#64748B] dark:text-[#C4B5FD]">
                        {item.secondaryLabel}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono font-semibold tabular-nums text-[#1E293B] dark:text-[#F5F3FF]">
                    {hasValue
                      ? `${(item.value as number).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unitLabel}`
                      : 'Unavailable (null)'}
                  </span>
                </div>

                {hasValue ? (
                  <div
                    className="w-full h-3 rounded-full bg-[#EDE9FE] dark:bg-[#2D2047] overflow-hidden"
                    role="progressbar"
                    aria-label={`${item.label}: ${item.value} ${unitLabel}`}
                    aria-valuemin={0}
                    aria-valuemax={maxValue}
                    aria-valuenow={item.value as number}
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#E84C88] dark:from-[#A78BFA] dark:to-[#E84C88] transition-all duration-300"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                ) : (
                  <div className="w-full h-3 rounded-full border border-dashed border-[#CBD5E1] dark:border-[#4C3A75] bg-slate-50 dark:bg-[#160F24]" />
                )}

                {isHovered && item.tooltipDetail && (
                  <p className="mt-1.5 text-xs text-[#475569] dark:text-[#E2D9F3]">
                    {item.tooltipDetail}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {footerNote && (
        <p className="text-xs text-[#64748B] dark:text-[#C4B5FD] leading-relaxed">{footerNote}</p>
      )}
    </div>
  );
}
