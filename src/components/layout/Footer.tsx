import type { FooterDialogId, PageId } from '../../types/safestride';

interface FooterProps {
  onOpenDialog: (dialog: FooterDialogId) => void;
  onNavigate: (page: PageId) => void;
}

export function Footer({ onOpenDialog, onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#DDD5F2] bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-base font-bold text-[#101A33] cursor-pointer"
          >
            Safestride
          </button>
          <p className="text-xs text-[#64748B]">
            Women&apos;s safety, health education, and support platform · IT505 Database Project
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-sm text-[#475569]">
          <button
            type="button"
            onClick={() => onOpenDialog('privacy')}
            className="hover:text-[#101A33] transition-colors cursor-pointer"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => onOpenDialog('terms')}
            className="hover:text-[#101A33] transition-colors cursor-pointer"
          >
            Terms
          </button>
          <button
            type="button"
            onClick={() => onOpenDialog('about')}
            className="hover:text-[#101A33] transition-colors cursor-pointer"
          >
            About Us
          </button>
          <button
            type="button"
            onClick={() => onOpenDialog('contact')}
            className="hover:text-[#101A33] transition-colors cursor-pointer"
          >
            Contact
          </button>
        </nav>
      </div>
    </footer>
  );
}
