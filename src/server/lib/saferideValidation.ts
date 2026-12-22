import {
  SAFERIDE_REPORT_REASONS,
  type SafeRideBookingStatus,
  type SafeRideProfileInput,
  type SafeRideReportReason,
  type SafeRideStatus,
} from '../../types/safestride.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const REPORT_REASON_SET = new Set<string>(SAFERIDE_REPORT_REASONS);

export const MAX_SAFERIDE_SEATS_TOTAL = 6;
export const MAX_SAFERIDE_SEATS_REQUESTED = 4;

export function isValidSaferideUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function cleanText(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeSaferideSearch(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = cleanText(raw)
    .replace(/[%_\\]/g, '')
    .slice(0, 80);
  return cleaned.length > 0 ? cleaned : null;
}

export function validateSaferideProfileInput(
  body: unknown
): { ok: true; value: SafeRideProfileInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const rec = body as Record<string, unknown>;

  if (typeof rec.display_name !== 'string') {
    return { ok: false, error: 'Display name (first name or alias) is required.' };
  }
  const displayName = cleanText(rec.display_name);
  if (displayName.length < 2 || displayName.length > 60) {
    return { ok: false, error: 'Display name must be between 2 and 60 characters.' };
  }

  const communityOptIn = rec.community_opt_in === true;
  const eligibilitySelfAttested = rec.eligibility_self_attested === true;
  const guidelinesAccepted = rec.guidelines_accepted === true;

  if (communityOptIn && (!eligibilitySelfAttested || !guidelinesAccepted)) {
    return {
      ok: false,
      error:
        'Joining SafeRide requires your self-attested eligibility confirmation and accepting the community safety guidelines.',
    };
  }

  let vehicleSummary: string | null = null;
  if (rec.vehicle_summary !== undefined && rec.vehicle_summary !== null && rec.vehicle_summary !== '') {
    if (typeof rec.vehicle_summary !== 'string') {
      return { ok: false, error: 'Vehicle summary must be text.' };
    }
    const cleanedVehicle = cleanText(rec.vehicle_summary);
    if (cleanedVehicle.length > 120) {
      return { ok: false, error: 'Vehicle summary must be 120 characters or fewer.' };
    }
    vehicleSummary = cleanedVehicle || null;
  }

  return {
    ok: true,
    value: {
      display_name: displayName,
      community_opt_in: communityOptIn,
      eligibility_self_attested: eligibilitySelfAttested,
      guidelines_accepted: guidelinesAccepted,
      vehicle_summary: vehicleSummary,
    },
  };
}

export interface ValidatedRideCreateInput {
  departure_area: string;
  destination_area: string;
  departure_date: string;
  departure_time: string;
  estimated_departure_at: string;
  seats_total: number;
  vehicle_info: string | null;
  notes: string | null;
}

export function validateCreateRideInput(
  body: unknown,
  nowMs: number = Date.now()
): { ok: true; value: ValidatedRideCreateInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const rec = body as Record<string, unknown>;

  if (typeof rec.departure_area !== 'string' || typeof rec.destination_area !== 'string') {
    return { ok: false, error: 'Departure and destination areas are required.' };
  }
  const departureArea = cleanText(rec.departure_area);
  const destinationArea = cleanText(rec.destination_area);

  if (departureArea.length < 2 || departureArea.length > 120) {
    return { ok: false, error: 'Departure area must be between 2 and 120 characters.' };
  }
  if (destinationArea.length < 2 || destinationArea.length > 120) {
    return { ok: false, error: 'Destination area must be between 2 and 120 characters.' };
  }
  if (departureArea.toLowerCase() === destinationArea.toLowerCase()) {
    return { ok: false, error: 'Departure and destination areas must be different.' };
  }

  const departureDate = typeof rec.departure_date === 'string' ? rec.departure_date.trim() : '';
  const departureTimeRaw = typeof rec.departure_time === 'string' ? rec.departure_time.trim() : '';
  if (!DATE_REGEX.test(departureDate)) {
    return { ok: false, error: 'Travel date must use YYYY-MM-DD format.' };
  }
  if (!TIME_REGEX.test(departureTimeRaw)) {
    return { ok: false, error: 'Departure time must use HH:MM format (24-hour).' };
  }
  const departureTime = departureTimeRaw.length === 5 ? `${departureTimeRaw}:00` : departureTimeRaw;

  const estimatedCandidate =
    typeof rec.estimated_departure_at === 'string' && rec.estimated_departure_at.trim()
      ? rec.estimated_departure_at.trim()
      : `${departureDate}T${departureTime}Z`;

  const parsedDate = new Date(estimatedCandidate);
  if (Number.isNaN(parsedDate.getTime())) {
    return { ok: false, error: 'Departure date and time are invalid.' };
  }
  if (parsedDate.getTime() < nowMs) {
    return { ok: false, error: 'Departure date and time must be in the future.' };
  }

  const seatsNum = Number(rec.seats_total);
  if (!Number.isInteger(seatsNum) || seatsNum < 1 || seatsNum > MAX_SAFERIDE_SEATS_TOTAL) {
    return {
      ok: false,
      error: `Available seats must be a whole number between 1 and ${MAX_SAFERIDE_SEATS_TOTAL}.`,
    };
  }

  let vehicleInfo: string | null = null;
  if (rec.vehicle_info !== undefined && rec.vehicle_info !== null && rec.vehicle_info !== '') {
    if (typeof rec.vehicle_info !== 'string') {
      return { ok: false, error: 'Vehicle information must be text.' };
    }
    const cleaned = cleanText(rec.vehicle_info);
    if (cleaned.length > 120) {
      return { ok: false, error: 'Vehicle information must be 120 characters or fewer.' };
    }
    vehicleInfo = cleaned || null;
  }

  let notes: string | null = null;
  if (rec.notes !== undefined && rec.notes !== null && rec.notes !== '') {
    if (typeof rec.notes !== 'string') {
      return { ok: false, error: 'Public meeting note must be text.' };
    }
    const cleaned = cleanText(rec.notes);
    if (cleaned.length > 300) {
      return { ok: false, error: 'Public meeting note must be 300 characters or fewer.' };
    }
    notes = cleaned || null;
  }

  return {
    ok: true,
    value: {
      departure_area: departureArea,
      destination_area: destinationArea,
      departure_date: departureDate,
      departure_time: departureTime,
      estimated_departure_at: parsedDate.toISOString(),
      seats_total: seatsNum,
      vehicle_info: vehicleInfo,
      notes,
    },
  };
}

export function validateBookingRequestInput(
  body: unknown
): { ok: true; value: { seats_requested: number; note: string | null } } | { ok: false; error: string } {
  const rec =
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  const seatsNum = rec.seats_requested === undefined ? 1 : Number(rec.seats_requested);
  if (!Number.isInteger(seatsNum) || seatsNum < 1 || seatsNum > MAX_SAFERIDE_SEATS_REQUESTED) {
    return {
      ok: false,
      error: `Requested seats must be a whole number between 1 and ${MAX_SAFERIDE_SEATS_REQUESTED}.`,
    };
  }

  let note: string | null = null;
  if (rec.note !== undefined && rec.note !== null && rec.note !== '') {
    if (typeof rec.note !== 'string') {
      return { ok: false, error: 'Pickup area note must be text.' };
    }
    const cleaned = cleanText(rec.note);
    if (cleaned.length > 240) {
      return { ok: false, error: 'Pickup area note must be 240 characters or fewer.' };
    }
    note = cleaned || null;
  }

  return { ok: true, value: { seats_requested: seatsNum, note } };
}

export function validateReportInput(
  body: unknown
):
  | {
      ok: true;
      value: {
        ride_id: string | null;
        booking_id: string | null;
        reason_category: SafeRideReportReason;
        details: string;
      };
    }
  | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const rec = body as Record<string, unknown>;

  const reason = typeof rec.reason_category === 'string' ? rec.reason_category.trim() : '';
  if (!REPORT_REASON_SET.has(reason)) {
    return { ok: false, error: 'Please choose a valid report category.' };
  }

  if (typeof rec.details !== 'string') {
    return { ok: false, error: 'Please provide brief details about your report.' };
  }
  const details = cleanText(rec.details);
  if (details.length < 10 || details.length > 1000) {
    return { ok: false, error: 'Report details must be between 10 and 1,000 characters.' };
  }

  let rideId: string | null = null;
  if (rec.ride_id !== undefined && rec.ride_id !== null && rec.ride_id !== '') {
    if (!isValidSaferideUuid(rec.ride_id)) {
      return { ok: false, error: 'Invalid ride identifier.' };
    }
    rideId = rec.ride_id.trim();
  }

  let bookingId: string | null = null;
  if (rec.booking_id !== undefined && rec.booking_id !== null && rec.booking_id !== '') {
    if (!isValidSaferideUuid(rec.booking_id)) {
      return { ok: false, error: 'Invalid booking identifier.' };
    }
    bookingId = rec.booking_id.trim();
  }

  return {
    ok: true,
    value: {
      ride_id: rideId,
      booking_id: bookingId,
      reason_category: reason as SafeRideReportReason,
      details,
    },
  };
}

export function canTransitionRideStatus(
  from: SafeRideStatus,
  to: SafeRideStatus
): boolean {
  if (from !== 'available') return false;
  return to === 'cancelled' || to === 'completed';
}

export function canTransitionBookingStatus(
  from: SafeRideBookingStatus,
  to: SafeRideBookingStatus
): boolean {
  if (from === 'requested') {
    return to === 'accepted' || to === 'declined' || to === 'cancelled';
  }
  if (from === 'accepted') {
    return to === 'cancelled' || to === 'completed';
  }
  return false;
}

export function mapSaferideDbError(error: { code?: string; message?: string }): {
  status: number;
  message: string;
} {
  const code = error.code ?? '';
  const msg = error.message ?? '';

  if (code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || code === '42883') {
    return {
      status: 503,
      message:
        'SafeRide community storage is not initialized yet. Please apply the latest database migration.',
    };
  }
  if (msg.includes('SAFERIDE_ACTIVE_OBLIGATIONS')) {
    return { status: 409, message: 'Cancel or complete your active rides and bookings before opting out.' };
  }
  if (msg.includes('SAFERIDE_OPT_IN_REQUIRED')) {
    return {
      status: 403,
      message:
        'Please opt into the SafeRide community and accept the safety guidelines first.',
    };
  }
  if (msg.includes('SAFERIDE_SELF_BOOKING_NOT_ALLOWED')) {
    return { status: 400, message: 'You cannot request a seat on your own ride offer.' };
  }
  if (msg.includes('SAFERIDE_INSUFFICIENT_SEATS')) {
    return {
      status: 409,
      message: 'Not enough seats remain on this ride to fulfill this request.',
    };
  }
  if (msg.includes('SAFERIDE_RIDE_NOT_AVAILABLE') || msg.includes('SAFERIDE_RIDE_EXPIRED')) {
    return {
      status: 409,
      message: 'This ride is no longer open for booking or changes.',
    };
  }
  if (msg.includes('SAFERIDE_INVALID_TRANSITION')) {
    return { status: 409, message: 'That status change is not allowed for this ride or request.' };
  }
  if (msg.includes('SAFERIDE_FORBIDDEN') || code === '42501') {
    return { status: 403, message: 'You do not have permission to perform that SafeRide action.' };
  }
  if (code === 'P0002' || msg.includes('NOT_FOUND')) {
    return { status: 404, message: 'The requested ride or booking could not be found.' };
  }
  if (code === '23505') {
    return {
      status: 409,
      message: 'You already have an active seat request or booking for this ride.',
    };
  }
  if (code === '23514' || code === '22P02') {
    return { status: 400, message: 'Submitted SafeRide data did not pass validation.' };
  }

  return { status: 500, message: 'Unable to complete that SafeRide request right now.' };
}
