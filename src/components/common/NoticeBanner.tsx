import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';

interface NoticeBannerProps {
  variant?: 'info' | 'demo-sos' | 'synthetic';
  title: string;
  children: ReactNode;
}

export function NoticeBanner({ variant = 'info', title, children }: NoticeBannerProps) {
  const styles =
    variant === 'demo-sos'
      ? 'bg-red-50 dark:bg-red-950/55 border-red-300 dark:border-red-700/80 text-[#7F1D1D] dark:text-[#FEE2E2]'
      : variant === 'synthetic'
        ? 'bg-amber-50/75 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700/70 text-[#451A03] dark:text-[#FEF3C7]'
        : 'bg-white dark:bg-[#23183A] border-[#C4B5FD] dark:border-[#4C3A75] text-[#1E293B] dark:text-[#F5F3FF]';

  const Icon =
    variant === 'demo-sos'
      ? ShieldAlert
      : variant === 'synthetic'
        ? AlertTriangle
        : Info;

  const iconColor =
    variant === 'demo-sos'
      ? 'text-[#DC2626] dark:text-red-400'
      : variant === 'synthetic'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-[#6D28D9] dark:text-[#C4B5FD]';

  return (
    <div
      role="status"
      className={`rounded-xl border px-4 py-3.5 text-sm leading-relaxed shadow-xs ${styles}`}
    >
      <div className="flex items-start gap-3">
        <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-[#1E293B] dark:text-white">{title}</p>
          <div className="text-[#334155] dark:text-[#E5DCFA]">{children}</div>
        </div>
      </div>
    </div>
  );
}
