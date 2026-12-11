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
      ? 'bg-red-50/70 dark:bg-red-950/35 border-red-200 dark:border-red-900/70 text-[#101A33] dark:text-[#F5F3FF]'
      : variant === 'synthetic'
        ? 'bg-[#F8F6FC] dark:bg-[#201633] border-[#DDD5F2] dark:border-[#3B2B5E] text-[#101A33] dark:text-[#F5F3FF]'
        : 'bg-[#F8F6FC] dark:bg-[#201633] border-[#DDD5F2] dark:border-[#3B2B5E] text-[#101A33] dark:text-[#F5F3FF]';

  const Icon =
    variant === 'demo-sos'
      ? ShieldAlert
      : variant === 'synthetic'
        ? AlertTriangle
        : Info;

  const iconColor =
    variant === 'demo-sos'
      ? 'text-[#DC2626] dark:text-red-400'
      : 'text-[#5B4B9E] dark:text-[#A78BFA]';

  return (
    <div
      role="status"
      className={`rounded-xl border px-4 py-3.5 text-sm leading-relaxed ${styles}`}
    >
      <div className="flex items-start gap-3">
        <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-[#101A33] dark:text-white">{title}</p>
          <div className="text-[#334155] dark:text-[#D8CEEE]">{children}</div>
        </div>
      </div>
    </div>
  );
}
