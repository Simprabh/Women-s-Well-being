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
    title: 'Safestride Privacy & Data Minimization Policy',
    paragraphs: [
      'Safestride is designed around strict data minimization. By default, AI assistant conversations, precise GPS coordinates, and survivor safety plans are not stored on backend servers.',
      'Starting on Day 3, authenticated private user data (account profiles, emergency contacts, and synthetic health logs) will be isolated in PostgreSQL via Supabase with Row-Level Security (RLS). Public educational resources are separated into Firebase Firestore.',
      'The Quick Exit button immediately clears active in-memory application state and switches away from Safestride, though it cannot erase browser history stored locally by your browser.',
    ],
  },
  terms: {
    title: 'Terms of Use & Demonstration Notice',
    paragraphs: [
      'Safestride is developed as an academic software and database engineering project for IT505 – Fundamentals of Database Technologies.',
      'Health content (including PCOS resources) is educational only and does not replace professional medical advice, diagnosis, or treatment.',
      'The Emergency SOS module operates strictly in Demonstration Mode and does not dispatch real emergency responders unless real notification services are explicitly integrated and verified.',
    ],
  },
  about: {
    title: 'About Safestride',
    paragraphs: [
      'Safestride is a women’s safety and wellbeing platform uniting personal safety readiness, self-defence literacy, verified women’s health information, and gender-based violence support.',
      'The platform demonstrates polyglot database architecture—combining relational ACID integrity in PostgreSQL (Supabase) with document-oriented public educational content in Firebase Firestore.',
    ],
  },
  contact: {
    title: 'Project Contact Information',
    paragraphs: [
      'Project: Safestride — IT505 Fundamentals of Database Technologies',
      'Support & Academic Inquiries: safetystride.project@example.test (Day 1 placeholder contact address).',
      'For immediate real-world safety emergencies, please contact local emergency services directly rather than using this academic prototype.',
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1124]/60 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-[#DDD5F2] p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-4">
          <h2 id="footer-modal-title" className="text-lg font-bold text-[#101A33]">
            {content.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F8F6FC] hover:text-[#101A33]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-[#334155] leading-relaxed">
          {content.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#101A33] text-white text-sm font-medium hover:bg-[#1A294D] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
