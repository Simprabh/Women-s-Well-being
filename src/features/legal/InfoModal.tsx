import { useEffect } from 'react';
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
      'SafeStride is built around strict data minimization. Chats remain in the current session unless you save the conversation. Saved chats, prompts, personal wellness entries and survivor checklist steps are stored only if you explicitly choose to save them; you may delete them.',
      'Device GPS coordinates are never collected in the background outside explicit tracking sessions. Coordinates are only recorded during explicit-consent Personal Safety tracking sessions and are restricted to authorized links that expire automatically or on revocation.',
      'Your account profile, trusted emergency contacts, and personal tracker entries remain private to your signed-in account. The Quick Exit button clears active in-memory application state immediately, though it cannot erase local browser history.',
    ],
  },
  terms: {
    title: 'Terms of Use & Safety Boundaries',
    paragraphs: [
      'SafeStride is an academic prototype for women’s personal safety, health literacy, and wellbeing.',
      'Health content (including PCOS educational guides and charts) is for informational awareness only and does not replace professional medical advice, diagnosis, or treatment.',
      'Emergency SOS offers consent-based Personal Safety SOS (live GPS mapping, temporary sharing links, and automatic emails to verified trusted contacts where email delivery is configured). SafeStride never dispatches police, medical, or emergency responders, and nearby public service listings depend on OpenStreetMap availability.',
    ],
  },
  about: {
    title: 'About SafeStride',
    paragraphs: [
      'SafeStride is an academic safety and wellbeing prototype bringing together personal safety planning, verified trusted contact alerts, self-defence literacy, women’s health information, and support directories.',
      'All educational health and support materials reference recognized institutions such as WHO, NIH, NHS, ACOG, and UN Women.',
    ],
  },
  contact: {
    title: 'Support & Contact Information',
    paragraphs: [
      'SafeStride Support & Academic Inquiries: safetystride.project@example.test',
      'For immediate real-world safety emergencies, please contact your local emergency services directly rather than relying on this academic platform.',
    ],
  },
};

export function InfoModal({ dialogId, onClose }: InfoModalProps) {
  useEffect(() => {
    if (!dialogId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialogId, onClose]);

  if (!dialogId) return null;
  const content = DIALOG_CONTENT[dialogId];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="footer-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#160F24]/75 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 shadow-2xl space-y-4"
      >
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
