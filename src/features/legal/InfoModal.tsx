import { X } from 'lucide-react';
import type { FooterDialogId } from '../../types/safestride';

interface InfoModalProps {
  dialogId: FooterDialogId;
  onClose: () => void;
}

const DIALOG_CONTENT: Record<
  Exclude<FooterDialogId, null>,
  { title: string; paragraphs: string[] }
> = {
  privacy: {
    title: 'SafeStride Privacy & Data Minimization Policy',
    paragraphs: [
      'SafeStride is built around strict data minimization. By default, AI assistant chats, precise GPS coordinates, and survivor safety checklists are not saved on our servers.',
      'Your account profile, trusted emergency contacts, and personal tracker entries remain strictly private to your signed-in account.',
      'The Quick Exit button immediately clears active in-memory application state and switches away from SafeStride, though it cannot erase browser history stored locally by your browser.',
    ],
  },
  terms: {
    title: 'Terms of Use & Demonstration Notice',
    paragraphs: [
      'SafeStride is a women’s safety, health literacy, and wellbeing platform.',
      'Health content (including PCOS educational guides and charts) is for informational awareness only and does not replace professional medical advice, diagnosis, or treatment.',
      'The Emergency SOS workspace operates strictly in Demonstration Mode and does not dispatch real emergency responders or send real SMS or email alerts.',
    ],
  },
  about: {
    title: 'About SafeStride',
    paragraphs: [
      'SafeStride brings together personal safety planning, self-defence literacy, verified women’s health information, and gender-based violence support in one calm, accessible place.',
      'All educational health and support materials reference recognized institutions such as WHO, NIH, NHS, ACOG, and UN Women.',
    ],
  },
  contact: {
    title: 'Support & Contact Information',
    paragraphs: [
      'SafeStride Support & Academic Inquiries: safetystride.project@example.test',
      'For immediate real-world safety emergencies, please contact your local emergency services directly rather than using this demonstration platform.',
    ],
  },
};

export function InfoModal({ dialogId, onClose }: InfoModalProps) {
  if (!dialogId) return null;
  const content = DIALOG_CONTENT[dialogId];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="footer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#160F24]/75 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-4">
          <h2 id="footer-modal-title" className="text-lg font-bold text-[#1E293B] dark:text-white">
            {content.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 rounded-xl text-[#475569] dark:text-[#C4B5FD] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047] hover:text-[#1E293B] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-[#475569] dark:text-[#E2D9F3] leading-relaxed">
          {content.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
