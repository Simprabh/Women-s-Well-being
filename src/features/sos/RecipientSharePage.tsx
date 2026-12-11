import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Clock,
  Lock,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { LiveSafetyMap } from '../../components/maps/LiveSafetyMap';

interface RecipientSharePageProps {
  shareToken: string;
  onExitShareView: () => void;
}

interface RecipientLocationSnapshot {
  trackingSessionId: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  recordedAt: string;
  receivedAt: string;
  sessionExpiresAt: string;
  tokenExpiresAt: string;
}

function formatTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export type RecipientStatusPhase =
  | 'checking'
  | 'disabled'
  | 'verification_required'
  | 'verified'
  | 'unavailable';

export function classifyRecipientLocationHttpError(
  status: number,
  code?: string
): {
  terminal: boolean;
  nextPhase?: 'disabled' | 'unavailable';
} {
  if (code === 'REAL_SHARING_DISABLED') {
    return { terminal: true, nextPhase: 'disabled' };
  }
  if (
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 410 ||
    status === 423 ||
    code === 'SHARE_STOPPED_OR_UNAVAILABLE' ||
    code === 'INVALID_RECIPIENT_SESSION' ||
    code === 'RECIPIENT_VERIFICATION_REQUIRED'
  ) {
    return { terminal: true, nextPhase: 'unavailable' };
  }
  return { terminal: false };
}

export function canCommitLocationPollResult(params: {
  aborted: boolean;
  pollingActive: boolean;
  requestEpoch: number;
  currentEpoch: number;
  statusPhase: RecipientStatusPhase;
}): boolean {
  return (
    !params.aborted &&
    params.pollingActive &&
    params.requestEpoch === params.currentEpoch &&
    params.statusPhase === 'verified'
  );
}

export function appendUniqueTrailPoint<
  T extends { latitude: number; longitude: number; recordedAt?: string },
>(prev: readonly T[], nextPt: T, maxPoints = 25): T[] {
  const last = prev[prev.length - 1];
  if (
    last &&
    last.latitude === nextPt.latitude &&
    last.longitude === nextPt.longitude &&
    last.recordedAt === nextPt.recordedAt
  ) {
    return [...prev];
  }
  return [...prev.slice(-(maxPoints - 1)), nextPt];
}

export function RecipientSharePage({
  shareToken,
  onExitShareView,
}: RecipientSharePageProps) {
  const [statusPhase, setStatusPhase] = useState<RecipientStatusPhase>('checking');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);

  const [otpInput, setOtpInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [locationSnapshot, setLocationSnapshot] =
    useState<RecipientLocationSnapshot | null>(null);
  const [trail, setTrail] = useState<
    Array<{ latitude: number; longitude: number; recordedAt?: string }>
  >([]);
  const [pollingError, setPollingError] = useState<string | null>(null);

  // Clear sensitive ?share= token from URL bar immediately to limit Referer/history exposure
  useEffect(() => {
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const url = new URL(window.location.href);
      if (url.searchParams.has('share') || url.pathname === '/share') {
        window.history.replaceState({}, '', '/share');
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      if (!shareToken) {
        setStatusPhase('unavailable');
        setStatusMessage('No valid sharing link token was provided.');
        return;
      }

      try {
        const res = await fetch('/api/sharing/public/status', {
          credentials: 'include',
          headers: {
            'x-safestride-share-token': shareToken,
          },
        });

        if (!active) return;
        const json = (await res.json().catch(() => null)) as
          | {
              enabled?: boolean;
              status?: string;
              expiresAt?: string;
              error?: string;
              code?: string;
            }
          | null;

        if (res.status === 503 || json?.code === 'REAL_SHARING_DISABLED') {
          setStatusPhase('disabled');
          setStatusMessage(
            json?.error ||
              'Live recipient sharing is disabled on this server until HTTPS public URL, server verification, and transactional email delivery are configured.'
          );
          return;
        }

        if (!res.ok) {
          setStatusPhase('unavailable');
          setStatusMessage(
            json?.error || 'This location share link has expired or been revoked.'
          );
          return;
        }

        setExpiresAt(json?.expiresAt ?? null);
        if (json?.status === 'verified') {
          setStatusPhase('verified');
        } else {
          setStatusPhase('verification_required');
        }
      } catch {
        if (!active) return;
        setStatusPhase('unavailable');
        setStatusMessage('Unable to verify share link availability right now.');
      }
    };

    void checkStatus();
    return () => {
      active = false;
    };
  }, [shareToken]);

  const locationAbortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const isPollingActiveRef = useRef(false);
  const pollEpochRef = useRef(0);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const statusPhaseRef = useRef<RecipientStatusPhase>(statusPhase);
  statusPhaseRef.current = statusPhase;

  const stopPolling = useCallback(() => {
    isPollingActiveRef.current = false;
    pollEpochRef.current += 1;
    inFlightRef.current = false;
    if (pollIntervalRef.current !== null) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    locationAbortRef.current?.abort();
    locationAbortRef.current = null;
  }, []);

  const fetchAuthorizedLocation = useCallback(async () => {
    if (
      inFlightRef.current ||
      !isPollingActiveRef.current ||
      statusPhaseRef.current !== 'verified'
    ) {
      return;
    }

    const requestEpoch = pollEpochRef.current;
    inFlightRef.current = true;
    const controller = new AbortController();
    locationAbortRef.current = controller;

    try {
      const res = await fetch('/api/sharing/public/location', {
        credentials: 'include',
        signal: controller.signal,
        headers: {
          'x-safestride-share-token': shareToken,
        },
      });
      const json = (await res.json().catch(() => null)) as
        | { location?: RecipientLocationSnapshot; error?: string; code?: string }
        | null;

      if (
        !canCommitLocationPollResult({
          aborted: controller.signal.aborted,
          pollingActive: isPollingActiveRef.current,
          requestEpoch,
          currentEpoch: pollEpochRef.current,
          statusPhase: statusPhaseRef.current,
        })
      ) {
        return;
      }

      if (!res.ok || !json?.location) {
        const classified = classifyRecipientLocationHttpError(res.status, json?.code);
        if (classified.terminal && classified.nextPhase) {
          stopPolling();
          statusPhaseRef.current = classified.nextPhase;
          setPollingError(null);
          setStatusPhase(classified.nextPhase);
          setStatusMessage(
            json?.error || 'Live location sharing has ended or been revoked.'
          );
          return;
        }

        setPollingError(
          json?.error || 'Temporary connection issue while refreshing location update.'
        );
        return;
      }

      setPollingError(null);
      setLocationSnapshot(json.location);
      setTrail((prev) =>
        appendUniqueTrailPoint(prev, {
          latitude: json.location!.latitude,
          longitude: json.location!.longitude,
          recordedAt: json.location!.recordedAt,
        })
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (
        canCommitLocationPollResult({
          aborted: controller.signal.aborted,
          pollingActive: isPollingActiveRef.current,
          requestEpoch,
          currentEpoch: pollEpochRef.current,
          statusPhase: statusPhaseRef.current,
        })
      ) {
        setPollingError('Temporary connection issue while refreshing location update.');
      }
    } finally {
      if (pollEpochRef.current === requestEpoch) {
        inFlightRef.current = false;
        if (locationAbortRef.current === controller) {
          locationAbortRef.current = null;
        }
      }
    }
  }, [shareToken, stopPolling]);

  useEffect(() => {
    if (statusPhase !== 'verified') {
      stopPolling();
      return;
    }

    isPollingActiveRef.current = true;
    void fetchAuthorizedLocation();
    pollIntervalRef.current = setInterval(() => {
      void fetchAuthorizedLocation();
    }, 10_000);

    return () => {
      stopPolling();
    };
  }, [fetchAuthorizedLocation, statusPhase, stopPolling]);

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (verifying) return;
    setVerifyError(null);

    const cleaned = otpInput.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setVerifyError('Enter the 6-digit single-use verification code sent to your email.');
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch('/api/sharing/public/verify', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-safestride-share-token': shareToken,
        },
        body: JSON.stringify({ otp: cleaned }),
      });

      const json = (await res.json().catch(() => null)) as
        | {
            verified?: boolean;
            expiresAt?: string;
            error?: string;
          }
        | null;

      if (!res.ok || !json?.verified) {
        setVerifyError(
          json?.error || 'Verification failed. Check your code or request a new share link.'
        );
        return;
      }

      if (json.expiresAt) setExpiresAt(json.expiresAt);
      setStatusPhase('verified');
    } catch {
      setVerifyError('Network error while checking your verification code.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#6D28D9] dark:text-[#A78BFA]">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>SafeStride Trusted Contact View (Minimal Data Access)</span>
          </div>
          <button
            type="button"
            onClick={onExitShareView}
            className="text-xs font-semibold text-[#475569] dark:text-[#C4B5FD] hover:underline cursor-pointer"
          >
            Return to SafeStride Home
          </button>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white">
            Shared Live Safety Location
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
            This restricted view displays only the verified temporary location shared by a
            trusted contact. No personal profile, health, or message history is exposed here.
          </p>
        </div>

        {statusPhase === 'checking' && (
          <div className="py-8 flex items-center gap-2.5 text-sm text-[#6D28D9] dark:text-[#A78BFA]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Checking share authorization status...</span>
          </div>
        )}

        {(statusPhase === 'disabled' || statusPhase === 'unavailable') && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2 text-sm text-amber-900 dark:text-amber-200"
          >
            <p className="font-semibold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                {statusPhase === 'disabled'
                  ? 'Real Recipient Sharing Is Disabled'
                  : 'Share Link Unavailable'}
              </span>
            </p>
            <p className="text-xs leading-relaxed">{statusMessage}</p>
          </div>
        )}

        {statusPhase === 'verification_required' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4 rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-5">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-[#1E293B] dark:text-white">
                Recipient Identity Verification Required
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#C4B5FD]">
                Enter the single-use 6-digit verification code sent to your emergency contact
                email. Link expires: {formatTime(expiresAt)}.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit code"
                aria-label="6-digit verification code"
                className="flex-1 min-h-[44px] rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] px-4 py-2 text-base font-mono tracking-widest text-[#1E293B] dark:text-white"
              />
              <button
                type="submit"
                disabled={verifying}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {verifying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>Verify &amp; View Location</span>
              </button>
            </div>

            {verifyError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-red-400">
                {verifyError}
              </p>
            )}
          </form>
        )}

        {statusPhase === 'verified' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <p className="text-[#64748B] dark:text-[#A78BFA] font-medium">Last Recorded Update</p>
                <p className="font-mono font-semibold text-[#1E293B] dark:text-white mt-0.5">
                  {formatTime(locationSnapshot?.recordedAt ?? null)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <p className="text-[#64748B] dark:text-[#A78BFA] font-medium">GPS Accuracy</p>
                <p className="font-mono font-semibold text-[#1E293B] dark:text-white mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#6D28D9]" />
                  {locationSnapshot
                    ? `~${Math.round(locationSnapshot.accuracyMeters)} m`
                    : 'Waiting for first GPS fix'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3">
                <p className="text-[#64748B] dark:text-[#A78BFA] font-medium">Link Expiration</p>
                <p className="font-mono font-semibold text-[#1E293B] dark:text-white mt-0.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#6D28D9]" />
                  {formatTime(locationSnapshot?.tokenExpiresAt ?? expiresAt)}
                </p>
              </div>
            </div>

            {pollingError && (
              <p className="text-xs text-amber-800 dark:text-amber-300">{pollingError}</p>
            )}

            <LiveSafetyMap
              center={
                locationSnapshot
                  ? {
                      latitude: locationSnapshot.latitude,
                      longitude: locationSnapshot.longitude,
                      accuracyMeters: locationSnapshot.accuracyMeters,
                      recordedAt: locationSnapshot.recordedAt,
                    }
                  : null
              }
              trail={trail}
              heightClassName="h-80 sm:h-96"
              emptyLabel="Verification succeeded. Waiting for the sender's first GPS coordinate update..."
            />

            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">
              In a life-threatening emergency in Germany, call <strong>110</strong> (Police)
              or <strong>112</strong> (Medical/Fire) directly.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
