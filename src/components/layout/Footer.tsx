import { ShieldCheck } from 'lucide-react';
import type { FooterDialogId, PageId } from '../../types/safestride';

interface FooterProps {
  onOpenDialog: (dialog: FooterDialogId) => void;
  onNavigate: (page: PageId) => void;
}

export function Footer({ onOpenDialog, onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#160F24] pb-20 lg:pb-0 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="inline-flex items-center gap-2.5 text-lg font-bold text-[#1E293B] dark:text-white cursor-pointer"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-[#581845] via-[#6D28D9] to-[#E84C88] text-white">
                <ShieldCheck className="w-4 h-4 text-[#F5F3FF]" aria-hidden="true" />
              </span>
              <span>SafeStride</span>
            </button>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed max-w-sm">
              Women’s personal safety, health literacy, and confidential support — crafted with
              privacy-first defaults and calm accessibility.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <p className="text-xs font-semibold text-[#581845] dark:text-[#E84C88]">
              Public Resources
            </p>
            <nav aria-label="Public resources navigation" className="flex flex-col items-start gap-2 text-sm text-[#475569] dark:text-[#C4B5FD]">
              <button
                type="button"
                onClick={() => onNavigate('self-defence')}
                className="hover:text-[#6D28D9] dark:hover:text-white transition-colors cursor-pointer"
              >
                Self-Defence Education
              </button>
              <button
                type="button"
                onClick={() => onNavigate('awareness')}
                className="hover:text-[#6D28D9] dark:hover:text-white transition-colors cursor-pointer"
              >
                Women’s Awareness
              </button>
              <button
                type="button"
                onClick={() => onNavigate('gbv-support')}
                className="hover:text-[#6D28D9] dark:hover:text-white transition-colors cursor-pointer"
              >
                GBV Support &amp; Helplines
              </button>
            </nav>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#581845] dark:text-[#E84C88]">
              Governance &amp; Trust
            </p>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#475569] dark:text-[#C4B5FD]"
            >
              <button
                type="button"
                onClick={() => onOpenDialog('privacy')}
                className="hover:text-[#6D28D9] dark:hover:text-white transition-colors cursor-pointer"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => onOpenDialog('terms')}
                className="hover:text-[#6D28D9] dark:hover:text-white transition-colors cursor-pointer"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => onOpenDialog('about')}
                className="hover:text-[#6D28D9] dark:hover:text-white transition-colors cursor-pointer"
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() => onOpenDialog('contact')}
                className="hover:text-[#6D28D9] dark:hover:text-white transition-colors cursor-pointer"
              >
                Contact
              </button>
            </nav>
            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]/85 leading-relaxed pt-1">
              Emergency SOS supports Demonstration and consent-based Personal Safety modes, and
              never dispatches live emergency responders.
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-[#EDE9FE] dark:border-[#3B2B5E] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#A78BFA]/80">
          <span>SafeStride · Women’s Safety, Health &amp; Wellbeing Platform</span>
          <span>Cited Sources: WHO · NIH · NHS · ACOG · UN Women · World Bank</span>
        </div>
      </div>
    </footer>
  );
}
