import { useEffect, useState } from 'react';
import { HelpCircle, LogOut, X } from 'lucide-react';

interface QuickExitButtonProps {
  onQuickExit: () => void;
  compact?: boolean;
}

export function QuickExitButton({ onQuickExit, compact = false }: QuickExitButtonProps) {
  const [showInfo, setShowInfo] = useState(false);

  useEffect(() => {
    if (!showInfo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowInfo(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInfo]);

  return (
    <>
      <div className="inline-flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setShowInfo(true)}
          aria-label="How Quick Exit works and browser history limitation"
          title="About Quick Exit & browser history"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#DDD5F2] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-[#101A33] dark:text-[#F5F3FF] hover:bg-[#F8F6FC] dark:hover:bg-[#2D2047] transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-[#5B4B9E] dark:text-[#A78BFA]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onQuickExit}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#101A33] dark:bg-[#2D2047] text-white text-sm font-medium hover:bg-[#1A294D] dark:hover:bg-[#3B2B5E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>{compact ? 'Exit' : 'Quick Exit'}</span>
        </button>
      </div>

      {showInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-exit-dialog-title"
          onClick={() => setShowInfo(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1124]/70 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD5F2] dark:border-[#3B2B5E] p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <h2
                id="quick-exit-dialog-title"
                className="text-lg font-bold text-[#101A33] dark:text-white"
              >
                About Quick Exit &amp; Browser Privacy
              </h2>
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                aria-label="Close Quick Exit information"
                className="p-1.5 rounded-lg text-[#475569] dark:text-[#C4B5FD] hover:bg-[#F8F6FC] dark:hover:bg-[#2D2047] hover:text-[#101A33] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-[#334155] dark:text-[#E2D9F3] leading-relaxed">
              <p>
                <strong className="text-[#101A33] dark:text-white">What Quick Exit does:</strong>{' '}
                Pressing <strong className="text-[#101A33] dark:text-white">Quick Exit</strong>{' '}
                immediately clears your active in-memory SafeStride screen state and switches your
                view to a neutral reference screen (or redirects to a neutral website when opened
                outside an embedded preview).
              </p>
              <div className="rounded-xl border border-[#DDD5F2] dark:border-[#3B2B5E] bg-[#F8F6FC] dark:bg-[#160F24] p-4">
                <p className="font-semibold text-[#101A33] dark:text-white mb-1">
                  Important Limitation: Does Not Erase Browser History
                </p>
                <p>
                  Web applications cannot delete entries from your browser&apos;s history,
                  autofill cache, or router logs. If someone else checks this device, visits to
                  SafeStride may still appear in your browser history. Quick Exit does not delete saved conversations, wellness entries, or saved safety plans.
                </p>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                For stronger device privacy, use Private / Incognito browsing mode or clear
                your browser history manually from your browser settings after leaving.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-[#DDD5F2] dark:border-[#3B2B5E] text-sm font-medium text-[#101A33] dark:text-white hover:bg-[#F8F6FC] dark:hover:bg-[#2D2047] whitespace-nowrap cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowInfo(false);
                  onQuickExit();
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#101A33] dark:bg-[#6D28D9] text-white text-sm font-medium hover:bg-[#1A294D] dark:hover:bg-[#5B21B6] whitespace-nowrap cursor-pointer"
              >
                Activate Quick Exit Now
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
