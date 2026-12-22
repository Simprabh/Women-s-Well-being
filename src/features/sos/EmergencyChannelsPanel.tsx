import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react';
import type {
  EmergencyContact,
  SharingReadinessStatus,
  SosSafetyMode,
} from '../../types/safestride';
import {
  MAX_CUSTOM_NOTE_LENGTH,
  buildEmergencyCheckInMessage,
  buildSmsUrl,
  buildWhatsAppUrl,
  detectSmsPlatform,
  normalizeInternationalPhone,
} from '../../lib/emergencyMessaging';

interface EmergencyChannelsPanelProps {
  mode: SosSafetyMode;
  contacts: EmergencyContact[];
  senderName?: string | null;
  emailConfigured: boolean;
  sharingReadiness: SharingReadinessStatus | null;
}

export function EmergencyChannelsPanel({
  mode,
  contacts,
  senderName,
  emailConfigured,
  sharingReadiness,
}: EmergencyChannelsPanelProps) {
  const activeContacts = useMemo(
    () => contacts.filter((c) => c.is_active),
    [contacts]
  );
  const verifiedEmailContacts = useMemo(
    () =>
      activeContacts.filter(
        (c) =>
          Boolean(c.email?.trim()) &&
          c.recipient_consent_granted === true &&
          Boolean(c.recipient_verified_at) &&
          (!c.verified_channel || c.verified_channel === 'email')
      ),
    [activeContacts]
  );

  // WhatsApp manual channel state
  const [waContactId, setWaContactId] = useState('');
  const [waNote, setWaNote] = useState('');
  const [waConfirmed, setWaConfirmed] = useState(false);
  const [waOpenedNotice, setWaOpenedNotice] = useState<string | null>(null);
  const [waCopied, setWaCopied] = useState(false);

  // SMS manual channel state
  const [smsContactId, setSmsContactId] = useState('');
  const [smsNote, setSmsNote] = useState('');
  const [smsConfirmed, setSmsConfirmed] = useState(false);
  const [smsOpenedNotice, setSmsOpenedNotice] = useState<string | null>(null);
  const [smsCopied, setSmsCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const selectedWaContact =
    activeContacts.find((c) => c.id === waContactId) ?? null;
  const selectedSmsContact =
    activeContacts.find((c) => c.id === smsContactId) ?? null;

  // A changed contact number or a mode switch requires fresh confirmation.
  useEffect(() => { setWaConfirmed(false); }, [mode, selectedWaContact?.id, selectedWaContact?.phone_number]);
  useEffect(() => { setSmsConfirmed(false); }, [mode, selectedSmsContact?.id, selectedSmsContact?.phone_number]);

  const waPhoneCheck = selectedWaContact
    ? normalizeInternationalPhone(selectedWaContact.phone_number)
    : null;
  const smsPhoneCheck = selectedSmsContact
    ? normalizeInternationalPhone(selectedSmsContact.phone_number)
    : null;

  const waMessage = selectedWaContact
    ? buildEmergencyCheckInMessage({
        contactName: selectedWaContact.contact_name,
        customNote: waNote,
        senderName,
      })
    : '';
  const smsMessage = selectedSmsContact
    ? buildEmergencyCheckInMessage({
        contactName: selectedSmsContact.contact_name,
        customNote: smsNote,
        senderName,
      })
    : '';

  const waResult =
    selectedWaContact && waMessage
      ? buildWhatsAppUrl(selectedWaContact.phone_number, waMessage)
      : null;

  const smsPlatform = useMemo(() => detectSmsPlatform(), []);
  const smsResult =
    selectedSmsContact && smsMessage
      ? buildSmsUrl(selectedSmsContact.phone_number, smsMessage, smsPlatform)
      : null;

  const handleCopy = async (text: string, target: 'wa' | 'sms') => {
    setCopyError(null);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setCopyError('Copy is unavailable in this browser. Please select and copy the message preview manually.');
        return;
      }
      await navigator.clipboard.writeText(text);
      if (target === 'wa') {
        setWaCopied(true);
        setTimeout(() => setWaCopied(false), 2500);
      } else {
        setSmsCopied(true);
        setTimeout(() => setSmsCopied(false), 2500);
      }
    } catch {
      setCopyError('Unable to copy automatically. Please select and copy the message preview manually.');
    }
  };

  if (mode === 'demo') {
    return (
      <section
        aria-label="Communication channels in Demonstration Mode"
        className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-5 sm:p-6 space-y-3 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Safety Communication Channels
          </h2>
          <span className="text-xs font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
            Demonstration Mode · External Apps Disabled
          </span>
        </div>
        <p className="text-sm text-[#475569] dark:text-[#D8CCF5] leading-relaxed">
          In <strong>Demonstration Mode</strong>, no real emails, WhatsApp links, SMS
          messages, or live location links are opened or sent. Switch to{' '}
          <strong>Personal Safety Mode</strong> above to use automatic verified-email alerts
          or manually open WhatsApp and SMS with a prefilled check-in message.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Emergency communication channels"
      className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 sm:p-8 space-y-6 shadow-xs"
    >
      <div className="space-y-1.5">
        <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
          Communication Channels
        </h2>
        <p className="text-sm text-[#475569] dark:text-[#D8CCF5]">
          SafeStride separates <strong>automatic email alerts</strong> from{' '}
          <strong>manually opened WhatsApp and SMS messages</strong>. Opening an external
          app does <strong>not</strong> confirm that a message was delivered—you must review
          and press Send inside that app.
        </p>
      </div>

      {copyError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
        >
          {copyError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Channel 1: Automatic Email */}
        <article className="rounded-2xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-[#F5F3FF]/70 dark:bg-[#160F24] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[#1E293B] dark:text-white">
                <span className="w-9 h-9 rounded-xl bg-[#6D28D9]/15 dark:bg-[#6D28D9]/30 text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>Email</span>
              </div>
              <span className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-300">
                Automatic
              </span>
            </div>

            <p className="text-xs text-[#475569] dark:text-[#D8CCF5] leading-relaxed">
              When you activate Personal Safety SOS above, SafeStride automatically emails
              active trusted contacts who have verified their email address and consented to
              alerts. Temporary live location links are sent only through this verified email
              workflow.
            </p>

            <dl className="space-y-2 pt-2 border-t border-[#DDD6FE] dark:border-[#3B2B5E] text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#475569] dark:text-[#C4B5FD]">Eligible verified contacts</dt>
                <dd className="font-mono font-semibold text-[#1E293B] dark:text-white tabular-nums">
                  {verifiedEmailContacts.length} / {activeContacts.length}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#475569] dark:text-[#C4B5FD]">Email delivery setup</dt>
                <dd
                  className={`font-semibold ${
                    emailConfigured
                      ? 'text-[#15803D] dark:text-emerald-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {emailConfigured ? 'Configured' : 'Not configured'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#475569] dark:text-[#C4B5FD]">Temporary live links</dt>
                <dd className="font-semibold text-[#1E293B] dark:text-white">
                  {sharingReadiness?.enabled ? 'Available' : 'Unavailable'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#23183A] p-3 text-xs text-[#475569] dark:text-[#D8CCF5] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#6D28D9] dark:text-[#A78BFA] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Live location links expire automatically and can be revoked anytime from the
              map section below.
            </span>
          </div>
        </article>

        {/* Channel 2: Manual WhatsApp */}
        <article className="rounded-2xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-[#F5F3FF]/70 dark:bg-[#160F24] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[#1E293B] dark:text-white">
                <span className="w-9 h-9 rounded-xl bg-emerald-600/15 dark:bg-emerald-500/20 text-[#15803D] dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>WhatsApp</span>
              </div>
              <span className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                Manual · External App
              </span>
            </div>

            <p className="text-xs text-[#475569] dark:text-[#D8CCF5] leading-relaxed">
              Select a trusted contact to open WhatsApp with a prefilled check-in message.
              No GPS coordinates or private tracking links are included.
            </p>

            <div className="space-y-1">
              <label
                htmlFor="wa-contact-select"
                className="block text-xs font-semibold text-[#1E293B] dark:text-white"
              >
                Select trusted contact
              </label>
              <select
                id="wa-contact-select"
                value={waContactId}
                onChange={(e) => {
                  setWaContactId(e.target.value);
                  setWaConfirmed(false);
                  setWaOpenedNotice(null);
                }}
                className="w-full min-h-[42px] rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Choose a contact...</option>
                {activeContacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contact_name} ({c.phone_number})
                  </option>
                ))}
              </select>
            </div>

            {selectedWaContact && (
              <>
                <p className="text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Phone numbers are <strong>not independently verified</strong> (email
                    verification does not confirm ownership of this number).
                  </span>
                </p>

                {waPhoneCheck && !waPhoneCheck.ok ? (
                  <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-red-300">
                    {waPhoneCheck.error}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="wa-custom-note"
                        className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
                      >
                        Optional check-in note ({waNote.length}/{MAX_CUSTOM_NOTE_LENGTH})
                      </label>
                      <textarea
                        id="wa-custom-note"
                        rows={2}
                        maxLength={MAX_CUSTOM_NOTE_LENGTH}
                        value={waNote}
                        onChange={(e) => {
                          setWaNote(e.target.value);
                          setWaConfirmed(false);
                        }}
                        placeholder="e.g. Walking home from the station, please call me."
                        className="w-full rounded-xl px-3 py-2 text-xs resize-none"
                      />
                    </div>

                    <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#23183A] p-2.5 space-y-1">
                      <p className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                        Message preview (no location tokens)
                      </p>
                      <pre className="text-[11px] whitespace-pre-wrap font-sans text-[#334155] dark:text-[#E2D9F3] max-h-28 overflow-y-auto">
                        {waMessage}
                      </pre>
                    </div>

                    <label className="flex items-start gap-2 text-xs text-[#1E293B] dark:text-[#F5F3FF] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={waConfirmed}
                        onChange={(e) => setWaConfirmed(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#15803D]"
                      />
                      <span>
                        I confirm I want to open WhatsApp to review and send this message to{' '}
                        <strong>{selectedWaContact.contact_name}</strong>.
                      </span>
                    </label>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="space-y-2">
            {waResult?.ok && waConfirmed ? (
              <a
                href={waResult.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  setWaOpenedNotice(
                    `WhatsApp was opened for ${selectedWaContact?.contact_name}. SafeStride cannot confirm delivery—press Send inside WhatsApp.`
                  )
                }
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold px-4 py-2 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D]/40 text-white/90 text-xs font-semibold px-4 py-2 cursor-not-allowed"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open WhatsApp</span>
              </button>
            )}

            {selectedWaContact && waMessage && (
              <button
                type="button"
                onClick={() => void handleCopy(waMessage, 'wa')}
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-white dark:bg-[#23183A] text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] cursor-pointer"
              >
                {waCopied ? (
                  <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
                )}
                <span>{waCopied ? 'Message Copied' : 'Copy Message'}</span>
              </button>
            )}

            {waOpenedNotice && (
              <p role="status" className="text-[11px] font-medium text-[#15803D] dark:text-emerald-300">
                {waOpenedNotice}
              </p>
            )}
          </div>
        </article>

        {/* Channel 3: Manual SMS */}
        <article className="rounded-2xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-[#F5F3FF]/70 dark:bg-[#160F24] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[#1E293B] dark:text-white">
                <span className="w-9 h-9 rounded-xl bg-[#581845]/15 dark:bg-[#E84C88]/20 text-[#581845] dark:text-[#F9A8D4] flex items-center justify-center shrink-0">
                  <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>SMS</span>
              </div>
              <span className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                Manual · Device App
              </span>
            </div>

            <p className="text-xs text-[#475569] dark:text-[#D8CCF5] leading-relaxed">
              Open your device&rsquo;s native SMS app with a prefilled recipient and check-in
              message. On desktop or unsupported browsers, use Copy Message below.
            </p>

            <div className="space-y-1">
              <label
                htmlFor="sms-contact-select"
                className="block text-xs font-semibold text-[#1E293B] dark:text-white"
              >
                Select trusted contact
              </label>
              <select
                id="sms-contact-select"
                value={smsContactId}
                onChange={(e) => {
                  setSmsContactId(e.target.value);
                  setSmsConfirmed(false);
                  setSmsOpenedNotice(null);
                }}
                className="w-full min-h-[42px] rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Choose a contact...</option>
                {activeContacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contact_name} ({c.phone_number})
                  </option>
                ))}
              </select>
            </div>

            {selectedSmsContact && (
              <>
                <p className="text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Phone numbers are <strong>not independently verified</strong> (email
                    verification does not confirm ownership of this number).
                  </span>
                </p>

                {smsPhoneCheck && !smsPhoneCheck.ok ? (
                  <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-red-300">
                    {smsPhoneCheck.error}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="sms-custom-note"
                        className="block text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]"
                      >
                        Optional check-in note ({smsNote.length}/{MAX_CUSTOM_NOTE_LENGTH})
                      </label>
                      <textarea
                        id="sms-custom-note"
                        rows={2}
                        maxLength={MAX_CUSTOM_NOTE_LENGTH}
                        value={smsNote}
                        onChange={(e) => {
                          setSmsNote(e.target.value);
                          setSmsConfirmed(false);
                        }}
                        placeholder="e.g. Heading to the library, text me when free."
                        className="w-full rounded-xl px-3 py-2 text-xs resize-none"
                      />
                    </div>

                    <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#23183A] p-2.5 space-y-1">
                      <p className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                        Message preview (no location tokens)
                      </p>
                      <pre className="text-[11px] whitespace-pre-wrap font-sans text-[#334155] dark:text-[#E2D9F3] max-h-28 overflow-y-auto">
                        {smsMessage}
                      </pre>
                    </div>

                    <label className="flex items-start gap-2 text-xs text-[#1E293B] dark:text-[#F5F3FF] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={smsConfirmed}
                        onChange={(e) => setSmsConfirmed(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#6D28D9]"
                      />
                      <span>
                        I confirm I want to open my SMS app to review and send this message to{' '}
                        <strong>{selectedSmsContact.contact_name}</strong>.
                      </span>
                    </label>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="space-y-2">
            {smsResult?.ok && smsConfirmed ? (
              <a
                href={smsResult.href}
                onClick={() =>
                  setSmsOpenedNotice(
                    `SMS app was requested for ${selectedSmsContact?.contact_name}. SafeStride cannot confirm delivery—press Send in your SMS app, or use Copy Message if unsupported.`
                  )
                }
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold px-4 py-2 transition-colors"
              >
                <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open SMS App</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9]/40 text-white/90 text-xs font-semibold px-4 py-2 cursor-not-allowed"
              >
                <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open SMS App</span>
              </button>
            )}

            {selectedSmsContact && smsMessage && (
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    smsResult?.ok ? smsResult.copyText : `${selectedSmsContact.phone_number}\n\n${smsMessage}`,
                    'sms'
                  )
                }
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-white dark:bg-[#23183A] text-xs font-semibold text-[#1E293B] dark:text-[#F5F3FF] hover:border-[#6D28D9] cursor-pointer"
              >
                {smsCopied ? (
                  <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
                )}
                <span>{smsCopied ? 'Copied Recipient & Message' : 'Copy Message Fallback'}</span>
              </button>
            )}

            {smsOpenedNotice && (
              <p role="status" className="text-[11px] font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
                {smsOpenedNotice}
              </p>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
