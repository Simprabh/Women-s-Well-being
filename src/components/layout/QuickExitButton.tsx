import { useState } from 'react';
import { HelpCircle, LogOut, X } from 'lucide-react';

interface QuickExitButtonProps {
  onQuickExit: () => void;
  compact?: boolean;
}

export function QuickExitButton({ onQuickExit, compact = false }: QuickExitButtonProps) {
  const [showInfo, setShowInfo] = useState(false);

  return (
    <>
      <div className="inline-flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setShowInfo(true)}
          aria-label="How Quick Exit works and browser history limitation"
          title="About Quick Exit & browser history"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#DDD5F2] bg-white text-[#101A33] hover:bg-[#F8F6FC] transition-colors"
        >
          <HelpCircle className="w-4 h-4 text-[#5B4B9E]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onQuickExit}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#101A33] text-white text-sm font-medium hover:bg-[#1A294D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1124]/60 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#DDD5F2] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <h2
                id="quick-exit-dialog-title"
                className="text-lg font-bold text-[#101A33]"
              >
                About Quick Exit &amp; Browser Privacy
              </h2>
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                aria-label="Close Quick Exit information"
                className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F8F6FC] hover:text-[#101A33]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-[#334155] leading-relaxed">
              <p>
                <strong className="text-[#101A33]">What Quick Exit does:</strong> Pressing{' '}
                <strong className="text-[#101A33]">Quick Exit</strong> immediately clears your
                active in-memory Safestride screen state and switches your view to a neutral
                reference screen (or redirects to a neutral website when opened outside an
                embedded preview).
              </p>
              <div className="rounded-xl border border-[#DDD5F2] bg-[#F8F6FC] p-4">
                <p className="font-semibold text-[#101A33] mb-1">
                  Important Limitation: Does Not Erase Browser History
                </p>
                <p>
                  Web applications cannot delete entries from your browser&apos;s history,
                  autofill cache, or router logs. If someone else checks this device, visits to
                  Safestride may still appear in your browser history.
                </p>
              </div>
              <p className="text-xs text-[#475569]">
                For stronger device privacy, use Private / Incognito browsing mode or clear
                your browser history manually from your browser settings after leaving.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                className="px-4 py-2 rounded-lg border border-[#DDD5F2] text-sm font-medium text-[#101A33] hover:bg-[#F8F6FC] whitespace-nowrap"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowInfo(false);
                  onQuickExit();
                }}
                className="px-4 py-2 rounded-lg bg-[#101A33] text-white text-sm font-medium hover:bg-[#1A294D] whitespace-nowrap"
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
