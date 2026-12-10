import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { PublicContactInvitationStatusResponse } from '../../types/safestride';

interface RecipientInvitePageProps {
  mode: 'invite' | 'withdraw';
  token: string;
  onExitView: () => void;
}

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function RecipientInvitePage({
  mode,
  token,
  onExitView,
}: RecipientInvitePageProps) {
  // Invite flow state
  const [phase, setPhase] = useState<
    | 'checking'
    | 'disabled'
    | 'pending'
    | 'accepted'
    | 'declined'
    | 'unavailable'
  >(mode === 'withdraw' ? 'pending' : 'checking');
  const [inviteInfo, setInviteInfo] =
    useState<PublicContactInvitationStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [consentAccepted, setConsentAccepted] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState<'accept' | 'decline' | null>(
    null
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [withdrawUrl, setWithdrawUrl] = useState<string | null>(null);
  const [confirmationEmailSent, setConfirmationEmailSent] = useState(false);

  // Withdraw flow state (shared by both standalone ?withdraw= mode & post-accept withdraw button)
  const [activeWithdrawToken, setActiveWithdrawToken] = useState<string | null>(
    mode === 'withdraw' ? token : null
  );
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawDone, setWithdrawDone] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  // Clear raw invitation or withdrawal token from browser address bar immediately
  useEffect(() => {
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const targetPath = mode === 'withdraw' ? '/withdraw' : '/invite';
      const url = new URL(window.location.href);
      if (url.searchParams.has('invite') || url.searchParams.has('withdraw')) {
        window.history.replaceState({}, '', targetPath);
      }
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'invite') return;
    let active = true;

    const loadStatus = async () => {
      if (!token) {
        setPhase('unavailable');
        setStatusError('No valid invitation token was found.');
        return;
      }

      try {
        const res = await fetch('/api/contact-invitations/public/status', {
          headers: { 'x-safestride-invite-token': token },
        });
        if (!active) return;

        const json = (await res.json().catch(() => null)) as
          | (Partial<PublicContactInvitationStatusResponse> & {
              error?: string;
              code?: string;
            })
          | null;

        if (res.status === 503 || json?.code === 'ONBOARDING_DISABLED') {
          setPhase('disabled');
          setStatusError(
            json?.error ||
              'Emergency contact onboarding is disabled until server email verification is configured.'
          );
          return;
        }

        if (!res.ok || !json?.status) {
          setPhase('unavailable');
          setStatusError(
            json?.error || 'This emergency contact invitation link is invalid or unavailable.'
          );
          return;
        }

        const typed = json as PublicContactInvitationStatusResponse;
        setInviteInfo(typed);
        if (typed.status === 'pending') {
          setPhase('pending');
        } else {
          setPhase('unavailable');
          const unavailableReasonByStatus: Record<string, string> = {
            accepted:
              'This single-use emergency contact invitation has already been accepted.',
            declined: 'This emergency contact invitation was declined.',
            cancelled: 'This emergency contact invitation was cancelled by the sender.',
            expired: 'This emergency contact invitation has expired.',
            superseded:
              'This invitation was replaced by a newer invitation or contact email update.',
            withdrawn: 'Consent for this emergency contact invitation was withdrawn.',
            locked:
              'Verification for this invitation was locked after too many invalid code attempts.',
          };
          setStatusError(
            unavailableReasonByStatus[typed.status] ||
              'This invitation is no longer active.'
          );
        }
      } catch {
        if (!active) return;
        setPhase('unavailable');
        setStatusError('Unable to check this invitation right now.');
      }
    };

    void loadStatus();
    return () => {
      active = false;
    };
  }, [mode, token]);

  const handleAcceptSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingDecision) return;
    setActionError(null);

    if (!consentAccepted) {
      setActionError(
        'Please confirm the explicit consent checkbox before accepting this invitation.'
      );
      return;
    }

    const cleanedOtp = otpInput.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setActionError('Enter the 6-digit verification code from your invitation email.');
      return;
    }

    setSubmittingDecision('accept');
    try {
      const res = await fetch('/api/contact-invitations/public/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-safestride-invite-token': token,
        },
        body: JSON.stringify({
          decision: 'accept',
          consent_accepted: true,
          otp: cleanedOtp,
        }),
      });

      const json = (await res.json().catch(() => null)) as
        | {
            succeeded?: boolean;
            code?: string;
            error?: string;
            attemptsRemaining?: number;
            withdrawUrl?: string | null;
            confirmationEmailSent?: boolean;
          }
        | null;

      if (!res.ok || !json?.succeeded) {
        if (
          json?.code &&
          json.code !== 'OTP_MISMATCH' &&
          json.code !== 'CONSENT_REQUIRED' &&
          json.code !== 'INVALID_OTP_FORMAT'
        ) {
          setPhase('unavailable');
          setStatusError(
            json.error || 'This invitation can no longer be confirmed.'
          );
        } else {
          setActionError(
            json?.error || 'Unable to verify your invitation code right now.'
          );
        }
        return;
      }

      if (json.withdrawUrl) {
        setWithdrawUrl(json.withdrawUrl);
        try {
          const parsed = new URL(json.withdrawUrl);
          const extractedToken = parsed.searchParams.get('withdraw');
          if (extractedToken) {
            setActiveWithdrawToken(extractedToken);
          }
        } catch {
          // Non-fatal: link still shown cleanly
        }
      }
      setConfirmationEmailSent(Boolean(json.confirmationEmailSent));
      setPhase('accepted');
    } catch {
      setActionError('Network error while verifying your invitation.');
    } finally {
      setSubmittingDecision(null);
    }
  };

  const handleDecline = async () => {
    if (submittingDecision) return;
    setActionError(null);
    setSubmittingDecision('decline');

    try {
      const res = await fetch('/api/contact-invitations/public/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-safestride-invite-token': token,
        },
        body: JSON.stringify({ decision: 'decline' }),
      });

      const json = (await res.json().catch(() => null)) as
        | { succeeded?: boolean; error?: string }
        | null;

      if (!res.ok || !json?.succeeded) {
        setActionError(json?.error || 'Unable to record your decline response right now.');
        return;
      }

      setPhase('declined');
    } catch {
      setActionError('Network error while recording your response.');
    } finally {
      setSubmittingDecision(null);
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!activeWithdrawToken || withdrawing) return;
    setWithdrawing(true);
    setWithdrawError(null);

    try {
      const res = await fetch('/api/contact-invitations/public/withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-safestride-withdraw-token': activeWithdrawToken,
        },
        body: JSON.stringify({ token: activeWithdrawToken }),
      });

      const json = (await res.json().catch(() => null)) as
        | {
            withdrawn?: boolean;
            alreadyWithdrawn?: boolean;
            message?: string;
            error?: string;
          }
        | null;

      if (!res.ok) {
        setWithdrawError(json?.error || 'Unable to withdraw consent right now.');
        return;
      }

      setWithdrawDone(
        json?.message ||
          'Your emergency contact consent has been withdrawn and active share access has been revoked.'
      );
    } catch {
      setWithdrawError('Network error while withdrawing your consent.');
    } finally {
      setWithdrawing(false);
    }
  };

  if (mode === 'withdraw') {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>SafeStride Emergency Contact Privacy Control</span>
            </div>
            <button
              type="button"
              onClick={onExitView}
              className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD] hover:underline cursor-pointer"
            >
              Return to SafeStride Home
            </button>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">
              Withdraw Emergency Contact Consent
            </h1>
            <p className="text-sm text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
              Confirming below immediately stops all future SafeStride emergency check-in
              emails and revokes any active live location share links connected to this
              emergency contact verification. No SafeStride account is needed.
            </p>
          </div>

          {withdrawDone ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-4 space-y-2 text-sm text-emerald-900 dark:text-emerald-200"
            >
              <p className="font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Consent Withdrawn</span>
              </p>
              <p className="text-xs leading-relaxed">{withdrawDone}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {withdrawError && (
                <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-red-400">
                  {withdrawError}
                </p>
              )}
              <button
                type="button"
                disabled={withdrawing}
                onClick={() => void handleConfirmWithdraw()}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {withdrawing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                <span>Confirm Consent Withdrawal</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>SafeStride Trusted Contact Verification (No Account Required)</span>
          </div>
          <button
            type="button"
            onClick={onExitView}
            className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD] hover:underline cursor-pointer"
          >
            Return to SafeStride Home
          </button>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">
            Trusted Emergency Contact Invitation
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
            Review this request carefully. You remain in complete control and can accept,
            decline, or withdraw your consent at any time.
          </p>
        </div>

        {phase === 'checking' && (
          <div className="py-6 flex items-center gap-2.5 text-sm text-[#6D28D9] dark:text-[#A78BFA]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Checking invitation details...</span>
          </div>
        )}

        {(phase === 'disabled' || phase === 'unavailable') && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2 text-sm text-amber-900 dark:text-amber-200"
          >
            <p className="font-semibold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                {phase === 'disabled'
                  ? 'Contact Verification Unavailable'
                  : 'Invitation Unavailable'}
              </span>
            </p>
            <p className="text-xs leading-relaxed">{statusError}</p>
          </div>
        )}

        {phase === 'pending' && inviteInfo && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
                <p className="text-[#64748B] dark:text-[#A78BFA] font-medium">Invited By</p>
                <p className="text-sm font-semibold text-[#1E293B] dark:text-white mt-0.5">
                  {inviteInfo.requesterFirstName} ({inviteInfo.relationship})
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5">
                <p className="text-[#64748B] dark:text-[#A78BFA] font-medium">
                  Verification Channel &amp; Expiry
                </p>
                <p className="text-xs font-mono font-semibold text-[#1E293B] dark:text-white mt-0.5 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#6D28D9]" />
                  <span>{inviteInfo.maskedEmail || 'Email'}</span>
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#A78BFA] mt-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Expires {formatTime(inviteInfo.expiresAt)}</span>
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF]/60 dark:bg-[#160F24] p-4 space-y-2 text-xs text-[#334155] dark:text-[#D8CEEE] leading-relaxed">
              <p className="font-semibold text-[#1E293B] dark:text-white">
                What being an emergency contact means:
              </p>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  If {inviteInfo.requesterFirstName} triggers Personal Safety SOS, SafeStride
                  can send an email alert to your verified address asking you to check in.
                </li>
                <li>
                  If they choose to share a live safety map, you receive a separate single-use
                  6-digit verification code so unauthorized holders of a link cannot open it.
                </li>
                <li>
                  SafeStride never shares personal health logs, notes, or full account data
                  with contacts and never places automated calls to 110 or 112.
                </li>
              </ul>
            </div>

            <form
              onSubmit={handleAcceptSubmit}
              className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-5 space-y-4"
            >
              <label className="flex items-start gap-3 text-xs sm:text-sm text-[#1E293B] dark:text-[#F5F3FF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#6D28D9]"
                />
                <span>
                  I explicitly consent to receive email safety check-in alerts and temporary
                  live share invitations for{' '}
                  <strong>{inviteInfo.requesterFirstName}</strong>, and I understand I can
                  withdraw consent at any time.
                </span>
              </label>

              <div className="space-y-1.5">
                <label
                  htmlFor="invite-otp"
                  className="block text-xs font-semibold text-[#1E293B] dark:text-white"
                >
                  Single-use 6-digit verification code from your email
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="invite-otp"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) =>
                      setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="6-digit code"
                    className="flex-1 min-h-[44px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] px-4 py-2 text-base font-mono tracking-widest text-[#1E293B] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={Boolean(submittingDecision)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {submittingDecision === 'accept' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>Accept &amp; Verify Email</span>
                  </button>
                </div>
              </div>

              {actionError && (
                <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-red-400">
                  {actionError}
                </p>
              )}

              <div className="pt-3 border-t border-[#DDD6FE] dark:border-[#3B2B5E] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#64748B] dark:text-[#A78BFA]">
                  Prefer not to participate?
                </span>
                <button
                  type="button"
                  disabled={Boolean(submittingDecision)}
                  onClick={() => void handleDecline()}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#201633] text-xs font-semibold text-[#DC2626] dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-60 cursor-pointer"
                >
                  {submittingDecision === 'decline' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>Decline Invitation</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {phase === 'accepted' && (
          <div className="space-y-4">
            <div
              role="status"
              className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-4 space-y-2 text-sm text-emerald-900 dark:text-emerald-200"
            >
              <p className="font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Consent Confirmed &amp; Email Verified</span>
              </p>
              <p className="text-xs leading-relaxed">
                Thank you. {inviteInfo?.requesterFirstName || 'Your trusted contact'} can now
                include your verified email in Personal Safety SOS alerts and temporary live
                location share links.{' '}
                {confirmationEmailSent
                  ? 'A confirmation email with your personal withdrawal link has also been sent to your inbox.'
                  : ''}
              </p>
            </div>

            {withdrawDone ? (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-xs text-emerald-900 dark:text-emerald-200"
              >
                {withdrawDone}
              </div>
            ) : (
              (withdrawUrl || activeWithdrawToken) && (
                <div className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-4 space-y-2.5 text-xs">
                  <p className="font-semibold text-[#1E293B] dark:text-white">
                    Need to change your mind? Withdraw Consent Anytime
                  </p>
                  {withdrawUrl && (
                    <p className="text-[#475569] dark:text-[#C4B5FD] break-all font-mono text-[11px]">
                      {withdrawUrl}
                    </p>
                  )}
                  {withdrawError && (
                    <p role="alert" className="text-[#DC2626] dark:text-red-400 font-medium">
                      {withdrawError}
                    </p>
                  )}
                  {activeWithdrawToken && (
                    <button
                      type="button"
                      disabled={withdrawing}
                      onClick={() => void handleConfirmWithdraw()}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#201633] text-xs font-semibold text-[#DC2626] dark:text-red-300 hover:bg-red-50 cursor-pointer"
                    >
                      {withdrawing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Withdraw Consent Immediately</span>
                    </button>
                  )}
                </div>
              )
            )}
          </div>
        )}

        {phase === 'declined' && (
          <div
            role="status"
            className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] p-4 space-y-2 text-sm text-[#1E293B] dark:text-white"
          >
            <p className="font-semibold flex items-center gap-2">
              <XCircle className="w-4 h-4 text-[#64748B]" />
              <span>Invitation Declined</span>
            </p>
            <p className="text-xs text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
              Your response has been recorded. You will not receive emergency notifications or
              live location sharing links from this request.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
