import { ExternalLink } from 'lucide-react';
import type { SourceReference } from '../../types/safestride';

interface CitationListProps {
  heading?: string;
  sources: SourceReference[];
}

export function CitationList({
  heading = 'Verified Reference Sources',
  sources,
}: CitationListProps) {
  return (
    <section
      aria-label={heading}
      className="rounded-xl border border-[#DDD5F2] dark:border-[#3B2B5E] bg-[#F8F6FC] dark:bg-[#201633] p-5"
    >
      <h3 className="text-sm font-semibold text-[#101A33] dark:text-white mb-3">{heading}</h3>
      <ul className="space-y-2.5 text-sm">
        {sources.map((src) => (
          <li
            key={src.id}
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-[#EFEBF9] dark:border-[#3B2B5E] last:border-b-0 pb-2.5 last:pb-0"
          >
            <div>
              <span className="font-medium text-[#101A33] dark:text-white">{src.organization}</span>
              <span className="text-[#64748B] dark:text-[#7E6BA8] mx-2" aria-hidden="true">
                ·
              </span>
              <span className="text-[#334155] dark:text-[#D8CEEE]">{src.title}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0 text-xs text-[#64748B] dark:text-[#A78BFA]">
              <span className="tabular-nums">Verified {src.lastVerified}</span>
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#5B4B9E] dark:text-[#A78BFA] hover:text-[#483A84] dark:hover:text-white underline underline-offset-2"
              >
                Source
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
