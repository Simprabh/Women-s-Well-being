import { ModuleSidebar, ModuleNavButton } from '../../components/layout/ModuleSidebar';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { NoticeBanner } from '../../components/common/NoticeBanner';
import { useAuth } from '../../context/AuthContext';
import {
  SAFERIDE_REPORT_REASONS,
  type SafeRideBookingWithRide,
  type SafeRideOffer,
  type SafeRideOfferWithRequests,
  type SafeRideProfile,
  type SafeRideReportReason,
  type SafeRideReportRecord,
} from '../../types/safestride';

type SafeRideTab = 'browse' | 'bookings' | 'driver' | 'safety';

const REASON_LABELS: Record<SafeRideReportReason, string> = {
  safety_concern: 'Safety concern',
  harassment_or_conduct: 'Harassment or inappropriate conduct',
  privacy_violation: 'Privacy or personal information exposure',
  no_show_or_cancellation: 'No-show or unexpected cancellation',
  false_listing: 'Misleading or inaccurate ride listing',
  other: 'Other community concern',
};

const BOOKING_STATUS_STYLES: Record<string, string> = {
  requested: 'text-[#6D28D9] dark:text-[#C4B5FD]',
  accepted: 'text-[#15803D] dark:text-emerald-300',
  declined: 'text-[#DC2626] dark:text-red-300',
  cancelled: 'text-[#475569] dark:text-[#A78BFA]',
  completed: 'text-[#15803D] dark:text-emerald-300',
};

const RIDE_STATUS_STYLES: Record<string, string> = {
  available: 'text-[#15803D] dark:text-emerald-300',
  cancelled: 'text-[#DC2626] dark:text-red-300',
  completed: 'text-[#6D28D9] dark:text-[#C4B5FD]',
};

function formatDateTime(dateStr: string, timeStr?: string): string {
  const timePart = timeStr ? timeStr.slice(0, 5) : '';
  return timePart ? `${dateStr} · ${timePart}` : dateStr;
}

function getDefaultTomorrowDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function SafeRidePage() {
  const { session, user, profile: accountProfile, handleSessionExpired } = useAuth();
  const [activeTab, setActiveTab] = useState<SafeRideTab>('browse');

  // Community profile / opt-in state
  const [srProfile, setSrProfile] = useState<SafeRideProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [vehicleSummary, setVehicleSummary] = useState('');
  const [eligibilityAttested, setEligibilityAttested] = useState(false);
  const [guidelinesAccepted, setGuidelinesAccepted] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Rides, bookings, reports
  const [rides, setRides] = useState<SafeRideOffer[]>([]);
  const [myRides, setMyRides] = useState<SafeRideOfferWithRequests[]>([]);
  const [myBookings, setMyBookings] = useState<SafeRideBookingWithRide[]>([]);
  const [myReports, setMyReports] = useState<SafeRideReportRecord[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Search filters
  const [searchFrom, setSearchFrom] = useState('');
  const [searchTo, setSearchTo] = useState('');
  const [searchDate, setSearchDate] = useState('');

  // Booking request inline draft
  const [requestingRideId, setRequestingRideId] = useState<string | null>(null);
  const [seatsRequested, setSeatsRequested] = useState(1);
  const [bookingNote, setBookingNote] = useState('');

  // Driver create ride form
  const [departureArea, setDepartureArea] = useState('');
  const [destinationArea, setDestinationArea] = useState('');
  const [departureDate, setDepartureDate] = useState(getDefaultTomorrowDate);
  const [departureTime, setDepartureTime] = useState('09:00');
  const [seatsTotal, setSeatsTotal] = useState(3);
  const [rideVehicleInfo, setRideVehicleInfo] = useState('');
  const [rideNotes, setRideNotes] = useState('');
  const [creatingRide, setCreatingRide] = useState(false);

  // Safety report form
  const [reportRideId, setReportRideId] = useState('');
  const [reportBookingId, setReportBookingId] = useState('');
  const [reportReason, setReportReason] = useState<SafeRideReportReason>('safety_concern');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Shared status messages & action locks
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const authHeaders = useMemo(
    () =>
      session?.access_token
        ? {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          }
        : null,
    [session?.access_token]
  );

  const loadCommunityData = useCallback(async () => {
    if (!session?.access_token) return;
    setLoadingWorkspace(true);
    try {
      const headers = { Authorization: `Bearer ${session.access_token}` };
      const params = new URLSearchParams();
      if (searchFrom.trim()) params.set('from', searchFrom.trim());
      if (searchTo.trim()) params.set('to', searchTo.trim());
      if (searchDate.trim()) params.set('date', searchDate.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';

      const [ridesRes, myRidesRes, bookingsRes, reportsRes] = await Promise.all([
        fetch(`/api/saferide/rides${qs}`, { headers }),
        fetch('/api/saferide/my-rides', { headers }),
        fetch('/api/saferide/bookings', { headers }),
        fetch('/api/saferide/reports', { headers }),
      ]);

      if (ridesRes.status === 401 || myRidesRes.status === 401) {
        await handleSessionExpired();
        return;
      }

      if (ridesRes.ok) {
        const json = (await ridesRes.json()) as { rides?: SafeRideOffer[] };
        setRides(json.rides ?? []);
      }
      if (myRidesRes.ok) {
        const json = (await myRidesRes.json()) as { rides?: SafeRideOfferWithRequests[] };
        setMyRides(json.rides ?? []);
      }
      if (bookingsRes.ok) {
        const json = (await bookingsRes.json()) as { bookings?: SafeRideBookingWithRide[] };
        setMyBookings(json.bookings ?? []);
      }
      if (reportsRes.ok) {
        const json = (await reportsRes.json()) as { reports?: SafeRideReportRecord[] };
        setMyReports(json.reports ?? []);
      }
    } catch {
      setErrorMsg('Unable to refresh SafeRide listings right now.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, [handleSessionExpired, searchDate, searchFrom, searchTo, session?.access_token]);

  const loadProfile = useCallback(async () => {
    if (!session?.access_token) {
      setLoadingProfile(false);
      return;
    }
    setLoadingProfile(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/saferide/profile', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const json = (await res.json().catch(() => null)) as {
        profile?: SafeRideProfile | null;
        error?: string;
      } | null;

      if (!res.ok) {
        setErrorMsg(json?.error || 'SafeRide is temporarily unavailable.');
        return;
      }

      const loaded = json?.profile ?? null;
      setSrProfile(loaded);
      if (loaded) {
        setDisplayName(loaded.display_name);
        setVehicleSummary(loaded.vehicle_summary ?? '');
        setEligibilityAttested(loaded.eligibility_self_attested);
        setGuidelinesAccepted(Boolean(loaded.guidelines_accepted_at));
        if (loaded.community_opt_in) {
          void loadCommunityData();
        }
      } else {
        setDisplayName(
          accountProfile?.discreet_mode_enabled
            ? ''
            : accountProfile?.full_name?.split(' ')[0] ?? ''
        );
      }
    } catch {
      setErrorMsg('Connection issue while loading your SafeRide profile.');
    } finally {
      setLoadingProfile(false);
    }
  }, [
    accountProfile?.discreet_mode_enabled,
    accountProfile?.full_name,
    handleSessionExpired,
    loadCommunityData,
    session?.access_token,
  ]);

  useEffect(() => {
    void loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.access_token]);

  const handleSaveOptIn = async (e: FormEvent, optInValue = true) => {
    e.preventDefault();
    if (!authHeaders || savingProfile) return;
    setErrorMsg(null);
    setNotice(null);

    if (optInValue && (!eligibilityAttested || !guidelinesAccepted)) {
      setErrorMsg(
        'Confirm both the self-attested eligibility statement and community safety guidelines to join.'
      );
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch('/api/saferide/profile', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          display_name: displayName.trim(),
          community_opt_in: optInValue,
          eligibility_self_attested: optInValue ? eligibilityAttested : false,
          guidelines_accepted: optInValue ? guidelinesAccepted : false,
          vehicle_summary: vehicleSummary.trim() || null,
        }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const json = (await res.json().catch(() => null)) as {
        profile?: SafeRideProfile;
        error?: string;
      } | null;

      if (!res.ok || !json?.profile) {
        setErrorMsg(json?.error || 'Could not update your SafeRide community profile.');
        return;
      }
      setSrProfile(json.profile);
      setNotice(
        optInValue
          ? 'Your self-attested SafeRide participation profile is active.'
          : 'You have opted out of SafeRide community listings.'
      );
      if (optInValue) {
        await loadCommunityData();
      } else {
        setRides([]);
      }
    } catch {
      setErrorMsg('Connection issue while saving your SafeRide profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSearchRides = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    await loadCommunityData();
  };

  const handleCreateRide = async (e: FormEvent) => {
    e.preventDefault();
    if (!authHeaders || creatingRide) return;
    setErrorMsg(null);
    setNotice(null);
    setCreatingRide(true);
    try {
      const localIso = new Date(`${departureDate}T${departureTime}:00`).toISOString();
      const res = await fetch('/api/saferide/rides', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          departure_area: departureArea.trim(),
          destination_area: destinationArea.trim(),
          departure_date: departureDate,
          departure_time: departureTime,
          estimated_departure_at: localIso,
          seats_total: seatsTotal,
          vehicle_info: rideVehicleInfo.trim() || null,
          notes: rideNotes.trim() || null,
        }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const json = (await res.json().catch(() => null)) as {
        ride?: SafeRideOffer;
        error?: string;
      } | null;
      if (!res.ok || !json?.ride) {
        setErrorMsg(json?.error || 'Unable to publish your ride offer.');
        return;
      }
      setDepartureArea('');
      setDestinationArea('');
      setRideVehicleInfo('');
      setRideNotes('');
      setNotice('Ride offer published to the SafeRide community.');
      await loadCommunityData();
    } catch {
      setErrorMsg('Connection issue while creating your ride offer.');
    } finally {
      setCreatingRide(false);
    }
  };

  const handleRequestSeat = async (rideId: string) => {
    if (!authHeaders || busyId) return;
    setBusyId(rideId);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/saferide/rides/${rideId}/bookings`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          seats_requested: seatsRequested,
          note: bookingNote.trim() || null,
        }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorMsg(json?.error || 'Unable to submit your seat request.');
        return;
      }
      setRequestingRideId(null);
      setSeatsRequested(1);
      setBookingNote('');
      setNotice('Seat request submitted. The driver will review it in their ride list.');
      setActiveTab('bookings');
      await loadCommunityData();
    } catch {
      setErrorMsg('Connection issue while requesting a seat.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!authHeaders || busyId) return;
    setBusyId(bookingId);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/saferide/bookings/${bookingId}/cancel`, {
        method: 'POST',
        headers: authHeaders,
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorMsg(json?.error || 'Unable to cancel this request.');
        return;
      }
      setNotice('Booking request cancelled.');
      await loadCommunityData();
    } catch {
      setErrorMsg('Connection issue while cancelling your booking.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDecideBooking = async (
    bookingId: string,
    decision: 'accepted' | 'declined'
  ) => {
    if (!authHeaders || busyId) return;
    setBusyId(bookingId);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/saferide/bookings/${bookingId}/decision`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ decision }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorMsg(json?.error || `Unable to mark request as ${decision}.`);
        return;
      }
      setNotice(
        decision === 'accepted'
          ? 'Passenger seat request accepted and available seats updated.'
          : 'Passenger seat request declined.'
      );
      await loadCommunityData();
    } catch {
      setErrorMsg('Connection issue while updating passenger request.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRideStatusChange = async (
    rideId: string,
    status: 'cancelled' | 'completed'
  ) => {
    if (!authHeaders || busyId) return;
    setBusyId(rideId);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/saferide/rides/${rideId}/status`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorMsg(json?.error || `Unable to mark ride as ${status}.`);
        return;
      }
      setNotice(
        status === 'completed'
          ? 'Ride marked completed.'
          : 'Ride cancelled and active requests closed.'
      );
      await loadCommunityData();
    } catch {
      setErrorMsg('Connection issue while updating ride status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!authHeaders || submittingReport) return;
    setErrorMsg(null);
    setNotice(null);
    setSubmittingReport(true);
    try {
      const res = await fetch('/api/saferide/reports', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ride_id: reportRideId || null,
          booking_id: reportBookingId || null,
          reason_category: reportReason,
          details: reportDetails.trim(),
        }),
      });
      if (res.status === 401) {
        await handleSessionExpired();
        return;
      }
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorMsg(json?.error || 'Unable to submit your safety report.');
        return;
      }
      setReportRideId('');
      setReportBookingId('');
      setReportDetails('');
      setNotice('Your safety report has been recorded privately for your account.');
      await loadCommunityData();
    } catch {
      setErrorMsg('Connection issue while submitting your safety report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const isOptedIn = Boolean(srProfile?.community_opt_in);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#160F24] via-[#2D1338] to-[#581845] text-white border border-[#4C3A75] p-6 sm:p-8 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F9A8D4]">
            <Car className="w-4 h-4" aria-hidden="true" />
            <span>Women-Focused Community Mobility Prototype</span>
          </div>
          {isOptedIn && (
            <button
              type="button"
              disabled={loadingWorkspace}
              onClick={() => void loadCommunityData()}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh Rides</span>
            </button>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">SafeRide Shared Mobility</h1>
        <p className="text-sm sm:text-base text-[#E2D9F3] leading-relaxed max-w-2xl">
          Coordinate shared rides across public pickup areas with other opted-in SafeStride
          community members. SafeRide is an academic prototype — no payments, commissions, or
          commercial dispatch are included.
        </p>
      </section>

      <NoticeBanner variant="info" title="Prototype & Self-Attested Eligibility Notice">
        SafeRide is an academic community carpooling prototype, <strong>not</strong> a licensed
        commercial transport service. Participation declarations are{' '}
        <strong>self-attested and not independently verified</strong>. Never share private home
        addresses, personal phone numbers, or financial details inside public ride listings.
      </NoticeBanner>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-[#DC2626] dark:text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm font-medium text-[#15803D] dark:text-emerald-200"
        >
          {notice}
        </div>
      )}

      {loadingProfile ? (
        <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 flex items-center gap-3 text-sm text-[#475569] dark:text-[#D8CCF5]">
          <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
          <span>Loading your SafeRide participation status...</span>
        </div>
      ) : !isOptedIn ? (
        <section className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 sm:p-8 space-y-5 shadow-xs">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
              Join the SafeRide Community
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#D8CCF5]">
              Participation is strictly opt-in. Your chosen display alias is shown on ride
              offers and seat requests instead of your email address or phone number.
            </p>
          </div>

          <form onSubmit={(e) => void handleSaveOptIn(e, true)} className="space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="sr-display-name"
                  className="block text-xs font-semibold text-[#1E293B] dark:text-white"
                >
                  Community display name (alias) *
                </label>
                <input
                  id="sr-display-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Nadia or Maya K."
                  className="w-full min-h-[44px] rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="sr-vehicle-summary"
                  className="block text-xs font-semibold text-[#1E293B] dark:text-white"
                >
                  Optional default vehicle summary
                </label>
                <input
                  id="sr-vehicle-summary"
                  type="text"
                  maxLength={120}
                  value={vehicleSummary}
                  onChange={(e) => setVehicleSummary(e.target.value)}
                  placeholder="e.g. Blue compact hatchback"
                  className="w-full min-h-[44px] rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] bg-[#F5F3FF] dark:bg-[#160F24] p-4 space-y-3 text-xs text-[#334155] dark:text-[#E2D9F3]">
              <p className="font-semibold text-[#1E293B] dark:text-white">
                Community Safety Guidelines
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Use public pickup and drop-off areas (stations, campus gates, main squares).</li>
                <li>Never post private home addresses, phone numbers, or emails in ride listings.</li>
                <li>Share your travel plan with a trusted contact before departing.</li>
                <li>Report unsafe conduct, misleading listings, or privacy concerns immediately.</li>
                <li>Do not request or exchange payments inside this academic prototype.</li>
              </ul>
            </div>

            <label className="flex items-start gap-2.5 text-sm text-[#1E293B] dark:text-[#F5F3FF] cursor-pointer">
              <input
                type="checkbox"
                checked={eligibilityAttested}
                onChange={(e) => setEligibilityAttested(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#6D28D9]"
              />
              <span>
                I self-attest that I meet the women-focused mobility community eligibility criteria.
                I understand this declaration is <strong>self-attested and not independently verified</strong>.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-[#1E293B] dark:text-[#F5F3FF] cursor-pointer">
              <input
                type="checkbox"
                checked={guidelinesAccepted}
                onChange={(e) => setGuidelinesAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#6D28D9]"
              />
              <span>
                I agree to follow the SafeRide community safety guidelines and privacy rules.
              </span>
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#581845] hover:bg-[#6E2257] dark:bg-[#6D28D9] dark:hover:bg-[#5B21B6] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{savingProfile ? 'Joining...' : 'Opt In to SafeRide'}</span>
            </button>
          </form>
        </section>
      ) : (
        <>
          <ModuleSidebar>
            {([{id:'browse',label:'Browse Rides'}, {id:'bookings',label:`My Bookings (${myBookings.length})`}, {id:'driver',label:`Offer & Manage (${myRides.length})`}, {id:'safety',label:'Safety & Reports'}] as const).map(tab => (
              <ModuleNavButton key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>{tab.label}</ModuleNavButton>
            ))}
          </ModuleSidebar>

          {/* Tab 1: Browse Rides */}
          {activeTab === 'browse' && (
            <section className="space-y-5">
              <form
                onSubmit={(e) => void handleSearchRides(e)}
                className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end shadow-xs"
              >
                <div className="space-y-1">
                  <label htmlFor="sr-search-from" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                    Departure area
                  </label>
                  <input
                    id="sr-search-from"
                    type="text"
                    value={searchFrom}
                    onChange={(e) => setSearchFrom(e.target.value)}
                    placeholder="e.g. Central Station"
                    className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="sr-search-to" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                    Destination area
                  </label>
                  <input
                    id="sr-search-to"
                    type="text"
                    value={searchTo}
                    onChange={(e) => setSearchTo(e.target.value)}
                    placeholder="e.g. University Campus"
                    className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="sr-search-date" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                    Travel date
                  </label>
                  <input
                    id="sr-search-date"
                    type="date"
                    value={searchDate}
                    onChange={(e) => setSearchDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loadingWorkspace}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold px-4 py-2 cursor-pointer disabled:opacity-60"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>Search Rides</span>
                </button>
              </form>

              {loadingWorkspace ? (
                <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 flex items-center gap-2 text-sm text-[#475569] dark:text-[#D8CCF5]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9]" aria-hidden="true" />
                  <span>Loading available community rides...</span>
                </div>
              ) : rides.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#C4B5FD] dark:border-[#4C3A75] bg-white dark:bg-[#23183A] p-8 text-center space-y-2">
                  <p className="text-base font-bold text-[#1E293B] dark:text-white">
                    No matching rides posted yet
                  </p>
                  <p className="text-sm text-[#475569] dark:text-[#D8CCF5] max-w-md mx-auto">
                    SafeRide does not populate fake listings. Adjust your filters or offer a ride
                    yourself under <strong>Offer &amp; Manage</strong>.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {rides.map((ride) => {
                    const isOwnRide = ride.driver_user_id === user?.id;
                    const isRequestOpen = requestingRideId === ride.id;
                    const isFull = ride.seats_available <= 0;

                    return (
                      <article
                        key={ride.id}
                        className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-5 space-y-3 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-[#1E293B] dark:text-white flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-[#E84C88] shrink-0" aria-hidden="true" />
                              <span>
                                {ride.departure_area} → {ride.destination_area}
                              </span>
                            </p>
                            <p className="text-xs text-[#475569] dark:text-[#D8CCF5] flex items-center gap-2">
                              <Clock className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
                              <span>{formatDateTime(ride.departure_date, ride.departure_time)}</span>
                            </p>
                          </div>
                          <span className="text-xs font-mono font-semibold text-[#15803D] dark:text-emerald-300 whitespace-nowrap">
                            {ride.seats_available}/{ride.seats_total} seats
                          </span>
                        </div>

                        <div className="text-xs text-[#475569] dark:text-[#D8CCF5] space-y-1 pt-2 border-t border-[#EDE9FE] dark:border-[#3B2B5E]">
                          <p>
                            Driver alias: <strong className="text-[#1E293B] dark:text-white">{ride.driver_display_name}</strong>{' '}
                            <span className="text-[11px] text-[#64748B] dark:text-[#C4B5FD]">(self-attested)</span>
                          </p>
                          {ride.vehicle_info && <p>Vehicle: {ride.vehicle_info}</p>}
                          {ride.notes && <p>Meeting note: {ride.notes}</p>}
                        </div>

                        {isOwnRide ? (
                          <p className="text-xs font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                            This is your ride offer — manage it in Offer &amp; Manage.
                          </p>
                        ) : isFull ? (
                          <p className="text-xs font-semibold text-[#DC2626] dark:text-red-300">
                            All seats are currently taken.
                          </p>
                        ) : isRequestOpen ? (
                          <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#C4B5FD] dark:border-[#4C3A75] p-3 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-3">
                              <label className="text-xs font-semibold text-[#1E293B] dark:text-white">
                                Seats
                                <select
                                  value={seatsRequested}
                                  onChange={(e) => setSeatsRequested(Number(e.target.value))}
                                  className="ml-2 rounded-lg px-2 py-1 text-xs"
                                >
                                  {[1, 2, 3, 4]
                                    .filter((n) => n <= ride.seats_available)
                                    .map((n) => (
                                      <option key={n} value={n}>
                                        {n}
                                      </option>
                                    ))}
                                </select>
                              </label>
                            </div>
                            <input
                              type="text"
                              maxLength={240}
                              value={bookingNote}
                              onChange={(e) => setBookingNote(e.target.value)}
                              placeholder="Optional public pickup note (no home address)"
                              className="w-full min-h-[38px] rounded-lg px-3 py-1.5 text-xs"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busyId === ride.id}
                                onClick={() => void handleRequestSeat(ride.id)}
                                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                              >
                                {busyId === ride.id ? 'Submitting...' : 'Confirm Seat Request'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRequestingRideId(null)}
                                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-semibold text-[#1E293B] dark:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRequestingRideId(ride.id);
                                setSeatsRequested(1);
                                setBookingNote('');
                              }}
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold cursor-pointer"
                            >
                              Request a Seat
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReportRideId(ride.id);
                                setReportBookingId('');
                                setActiveTab('safety');
                              }}
                              className="min-h-[40px] px-3 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-medium text-[#475569] dark:text-[#D8CCF5] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                            >
                              Report
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Tab 2: My Bookings */}
          {activeTab === 'bookings' && (
            <section className="space-y-4">
              {myBookings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#C4B5FD] dark:border-[#4C3A75] bg-white dark:bg-[#23183A] p-8 text-center text-sm text-[#475569] dark:text-[#D8CCF5]">
                  You have not requested any SafeRide seats yet.
                </div>
              ) : (
                myBookings.map((booking) => (
                  <article
                    key={booking.id}
                    className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-[#1E293B] dark:text-white">
                        {booking.ride
                          ? `${booking.ride.departure_area} → ${booking.ride.destination_area}`
                          : 'Ride details unavailable'}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#D8CCF5]">
                        {booking.ride
                          ? `${formatDateTime(booking.ride.departure_date, booking.ride.departure_time)} · Driver: ${booking.ride.driver_display_name}`
                          : ''}
                      </p>
                      <p className="text-xs font-semibold capitalize">
                        Status:{' '}
                        <span className={BOOKING_STATUS_STYLES[booking.status] ?? ''}>
                          {booking.status}
                        </span>{' '}
                        · {booking.seats_requested} seat(s)
                      </p>
                      {booking.note && (
                        <p className="text-xs text-[#64748B] dark:text-[#C4B5FD]">
                          Your note: {booking.note}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {(booking.status === 'requested' || booking.status === 'accepted') && (
                        <button
                          type="button"
                          disabled={busyId === booking.id}
                          onClick={() => void handleCancelBooking(booking.id)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-300 dark:border-red-800 text-xs font-semibold text-[#DC2626] dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer disabled:opacity-60"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cancel Request</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setReportRideId(booking.ride_id);
                          setReportBookingId(booking.id);
                          setActiveTab('safety');
                        }}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#4C3A75] text-xs font-medium text-[#475569] dark:text-[#D8CCF5] cursor-pointer"
                      >
                        Report
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          )}

          {/* Tab 3: Offer & Manage Rides (Driver) */}
          {activeTab === 'driver' && (
            <section className="space-y-6">
              <form
                onSubmit={(e) => void handleCreateRide(e)}
                className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 space-y-4 shadow-xs"
              >
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
                    Offer a Community Ride
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#D8CCF5]">
                    List broad departure and destination areas only (never private street addresses
                    or contact numbers).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label htmlFor="sr-dep" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                      Departure area *
                    </label>
                    <input
                      id="sr-dep"
                      type="text"
                      required
                      maxLength={120}
                      value={departureArea}
                      onChange={(e) => setDepartureArea(e.target.value)}
                      placeholder="e.g. Old Town Main Square"
                      className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sr-dest" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                      Destination area *
                    </label>
                    <input
                      id="sr-dest"
                      type="text"
                      required
                      maxLength={120}
                      value={destinationArea}
                      onChange={(e) => setDestinationArea(e.target.value)}
                      placeholder="e.g. Science Campus Gate"
                      className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sr-date" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                      Travel date *
                    </label>
                    <input
                      id="sr-date"
                      type="date"
                      required
                      value={departureDate}
                      onChange={(e) => setDepartureDate(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sr-time" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                      Estimated departure time *
                    </label>
                    <input
                      id="sr-time"
                      type="time"
                      required
                      value={departureTime}
                      onChange={(e) => setDepartureTime(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sr-seats" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                      Available seats (1–6) *
                    </label>
                    <select
                      id="sr-seats"
                      value={seatsTotal}
                      onChange={(e) => setSeatsTotal(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} seat{n > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sr-vehicle" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                      Optional vehicle details
                    </label>
                    <input
                      id="sr-vehicle"
                      type="text"
                      maxLength={120}
                      value={rideVehicleInfo}
                      onChange={(e) => setRideVehicleInfo(e.target.value)}
                      placeholder="e.g. Silver compact sedan"
                      className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="sr-notes" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                    Optional public meeting point note
                  </label>
                  <input
                    id="sr-notes"
                    type="text"
                    maxLength={300}
                    value={rideNotes}
                    onChange={(e) => setRideNotes(e.target.value)}
                    placeholder="e.g. Meeting near the public bus bay outside main station."
                    className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creatingRide}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {creatingRide ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{creatingRide ? 'Publishing...' : 'Publish Ride Offer'}</span>
                </button>
              </form>

              <div className="space-y-4">
                <h2 className="text-lg font-bold text-[#1E293B] dark:text-white">
                  Your Published Ride Offers
                </h2>
                {myRides.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#C4B5FD] dark:border-[#4C3A75] bg-white dark:bg-[#23183A] p-6 text-sm text-[#475569] dark:text-[#D8CCF5]">
                    You have not posted any ride offers yet.
                  </div>
                ) : (
                  myRides.map((ride) => (
                    <article
                      key={ride.id}
                      className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-5 space-y-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-[#1E293B] dark:text-white">
                            {ride.departure_area} → {ride.destination_area}
                          </p>
                          <p className="text-xs text-[#475569] dark:text-[#D8CCF5]">
                            {formatDateTime(ride.departure_date, ride.departure_time)} ·{' '}
                            {ride.seats_available}/{ride.seats_total} seats open
                          </p>
                          <p className="text-xs font-semibold capitalize">
                            Status:{' '}
                            <span className={RIDE_STATUS_STYLES[ride.status] ?? ''}>
                              {ride.status}
                            </span>
                          </p>
                        </div>

                        {ride.status === 'available' && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyId === ride.id}
                              onClick={() => void handleRideStatusChange(ride.id, 'completed')}
                              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Mark Completed</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === ride.id}
                              onClick={() => void handleRideStatusChange(ride.id, 'cancelled')}
                              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-red-300 dark:border-red-800 text-xs font-semibold text-[#DC2626] dark:text-red-300 cursor-pointer disabled:opacity-60"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Cancel Ride</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3.5 space-y-2">
                        <p className="text-xs font-semibold text-[#1E293B] dark:text-white flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                          <span>Passenger Requests ({ride.requests.length})</span>
                        </p>
                        {ride.requests.length === 0 ? (
                          <p className="text-xs text-[#64748B] dark:text-[#C4B5FD]">
                            No passenger requests received yet.
                          </p>
                        ) : (
                          <ul className="space-y-2">
                            {ride.requests.map((req) => (
                              <li
                                key={req.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-lg bg-white dark:bg-[#23183A] border border-[#DDD6FE] dark:border-[#3B2B5E] px-3 py-2"
                              >
                                <div className="space-y-0.5">
                                  <p className="font-semibold text-[#1E293B] dark:text-white">
                                    {req.passenger_display_name} · {req.seats_requested} seat(s)
                                  </p>
                                  <p className="text-[#475569] dark:text-[#D8CCF5] capitalize">
                                    Status:{' '}
                                    <span className={BOOKING_STATUS_STYLES[req.status] ?? ''}>
                                      {req.status}
                                    </span>
                                    {req.note ? ` · ${req.note}` : ''}
                                  </p>
                                </div>
                                {req.status === 'requested' && ride.status === 'available' && (
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      disabled={busyId === req.id}
                                      onClick={() => void handleDecideBooking(req.id, 'accepted')}
                                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#15803D] text-white font-semibold cursor-pointer disabled:opacity-60"
                                    >
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === req.id}
                                      onClick={() => void handleDecideBooking(req.id, 'declined')}
                                      className="min-h-[34px] px-3 py-1 rounded-lg border border-red-300 dark:border-red-800 text-[#DC2626] dark:text-red-300 font-semibold cursor-pointer disabled:opacity-60"
                                    >
                                      Decline
                                    </button>
                                  </div>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          )}

          {/* Tab 4: Safety Guidelines & Reporting */}
          {activeTab === 'safety' && (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-5">
                <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 space-y-3 shadow-xs">
                  <h2 className="text-lg font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />
                    <span>Community Safety Guidelines</span>
                  </h2>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#475569] dark:text-[#D8CCF5]">
                    <li>Meet only in well-lit, public transit stops, stations, or campus squares.</li>
                    <li>Confirm your driver&rsquo;s alias and vehicle description before stepping in.</li>
                    <li>Share your planned departure and arrival time with a trusted contact via SOS channels.</li>
                    <li>Never publish private home addresses, telephone numbers, or email addresses.</li>
                    <li>Cancel early if plans change, and report unsafe behaviour immediately.</li>
                  </ul>
                  <p className="text-xs text-amber-800 dark:text-amber-200 flex items-start gap-1.5 pt-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Participation in SafeRide is self-attested. In an immediate emergency in
                      Germany, call <strong>110</strong> (Police) or <strong>112</strong> (Medical/Fire).
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 space-y-3 shadow-xs">
                  <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
                    Your SafeRide Membership
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#D8CCF5]">
                    Active alias: <strong>{srProfile?.display_name}</strong> (self-attested). You
                    may opt out after cancelling or completing your active rides and bookings.
                  </p>
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={() => void handleSaveOptIn({ preventDefault: () => {} } as FormEvent, false)}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-red-300 dark:border-red-800 text-xs font-semibold text-[#DC2626] dark:text-red-300 cursor-pointer disabled:opacity-60"
                  >
                    Opt Out of SafeRide
                  </button>
                </div>
              </div>

              <div className="space-y-5">
                <form
                  onSubmit={(e) => void handleSubmitReport(e)}
                  className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-6 space-y-4 shadow-xs"
                >
                  <h2 className="text-lg font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
                    <Flag className="w-5 h-5 text-[#DC2626]" aria-hidden="true" />
                    <span>Report a Safety or Conduct Concern</span>
                  </h2>
                  <p className="text-sm text-[#475569] dark:text-[#D8CCF5]">
                    Reports are stored privately in this prototype. They are not actively monitored
                    and do not dispatch help. For immediate danger, call emergency services directly.
                  </p>

                  <div className="space-y-1">
                    <label htmlFor="sr-report-reason" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                      Category *
                    </label>
                    <select
                      id="sr-report-reason"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value as SafeRideReportReason)}
                      className="w-full min-h-[42px] rounded-xl px-3 py-2 text-sm"
                    >
                      {SAFERIDE_REPORT_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {REASON_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="sr-report-details" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
                      Details (10–1,000 characters) *
                    </label>
                    <textarea
                      id="sr-report-details"
                      rows={4}
                      required
                      minLength={10}
                      maxLength={1000}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Describe the concern clearly without adding unnecessary personal data."
                      className="w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {submittingReport ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Flag className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{submittingReport ? 'Submitting...' : 'Submit Private Report'}</span>
                  </button>
                </form>

                {myReports.length > 0 && (
                  <div className="rounded-2xl bg-white dark:bg-[#23183A] border border-[#C4B5FD] dark:border-[#4C3A75] p-5 space-y-2.5">
                    <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                      Your Submitted Reports ({myReports.length})
                    </h3>
                    <ul className="space-y-2 text-xs">
                      {myReports.map((rep) => (
                        <li
                          key={rep.id}
                          className="rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-3 space-y-1"
                        >
                          <p className="font-semibold text-[#1E293B] dark:text-white">
                            {REASON_LABELS[rep.reason_category]} ·{' '}
                            <span className="capitalize text-[#6D28D9] dark:text-[#C4B5FD]">
                              {rep.status.replace('_', ' ')}
                            </span>
                          </p>
                          <p className="text-[#475569] dark:text-[#D8CCF5]">{rep.details}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
