import { Router, type RequestHandler } from 'express';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import {
  isValidSaferideUuid,
  mapSaferideDbError,
  sanitizeSaferideSearch,
  validateBookingRequestInput,
  validateCreateRideInput,
  validateReportInput,
  validateSaferideProfileInput,
} from '../lib/saferideValidation.js';
import type {
  SafeRideBooking,
  SafeRideOffer,
  SafeRideProfile,
  SafeRideReportRecord,
} from '../../types/safestride.js';

const PROFILE_COLUMNS =
  'user_id, display_name, community_opt_in, eligibility_self_attested, eligibility_attested_at, guidelines_accepted_at, vehicle_summary, created_at, updated_at';

const RIDE_COLUMNS =
  'id, driver_user_id, driver_display_name, departure_area, destination_area, departure_date, departure_time, estimated_departure_at, seats_total, seats_available, vehicle_info, notes, status, is_demo_data, cancelled_at, completed_at, created_at, updated_at';

const BOOKING_COLUMNS =
  'id, ride_id, passenger_user_id, passenger_display_name, seats_requested, status, note, decided_at, cancelled_at, completed_at, created_at, updated_at';

const REPORT_COLUMNS =
  'id, reporter_user_id, ride_id, booking_id, reason_category, details, status, created_at, updated_at';

export interface SaferideRouterDeps {
  authMiddleware?: RequestHandler;
}

export function createSaferideRouter(deps: SaferideRouterDeps = {}) {
  const router = Router();
  const auth = deps.authMiddleware ?? requireSupabaseAuth;

  router.use(auth);
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

  // GET /api/saferide/profile — caller's opt-in community profile
  router.get('/profile', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { data, error } = await authCtx.supabase
      .from('saferide_profiles')
      .select(PROFILE_COLUMNS)
      .eq('user_id', authCtx.user.id)
      .maybeSingle();

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    res.json({
      profile: (data ?? null) as SafeRideProfile | null,
      eligibilityNotice:
        'SafeRide participation declarations are self-attested and are not independently verified.',
    });
  });

  // PUT /api/saferide/profile — opt in or update alias/vehicle summary
  router.put('/profile', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const parsed = validateSaferideProfileInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { data, error } = await authCtx.supabase.rpc('fn_saferide_upsert_profile', {
      p_display_name: parsed.value.display_name,
      p_community_opt_in: parsed.value.community_opt_in,
      p_eligibility_self_attested: parsed.value.eligibility_self_attested,
      p_guidelines_accepted: parsed.value.guidelines_accepted,
      p_vehicle_summary: parsed.value.vehicle_summary ?? null,
    });

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const profileRow = (Array.isArray(data) ? data[0] : data) as SafeRideProfile | null;
    res.json({
      profile: profileRow,
      eligibilityNotice:
        'Your participation declaration is saved as self-attested (not independently verified).',
    });
  });

  // GET /api/saferide/rides — browse available rides (community opt-in enforced by RLS)
  router.get('/rides', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const fromNeedle = sanitizeSaferideSearch(req.query.from)?.toLowerCase() ?? null;
    const toNeedle = sanitizeSaferideSearch(req.query.to)?.toLowerCase() ?? null;
    const dateFilter =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim())
        ? req.query.date.trim()
        : null;

    let query = authCtx.supabase
      .from('saferide_rides')
      .select(RIDE_COLUMNS)
      .eq('status', 'available')
      .eq('is_demo_data', false)
      .order('estimated_departure_at', { ascending: true });

    if (dateFilter) {
      query = query.eq('departure_date', dateFilter);
    }

    const { data, error } = await query;
    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const allRides = (data ?? []) as SafeRideOffer[];
    const filtered = allRides.filter((ride) => {
      if (Date.parse(ride.estimated_departure_at) < Date.now()) return false;
      if (fromNeedle && !ride.departure_area.toLowerCase().includes(fromNeedle)) {
        return false;
      }
      if (toNeedle && !ride.destination_area.toLowerCase().includes(toNeedle)) {
        return false;
      }
      return true;
    });

    res.json({
      rides: filtered,
      filters: {
        from: fromNeedle,
        to: toNeedle,
        date: dateFilter,
      },
      totalCount: filtered.length,
    });
  });

  // GET /api/saferide/my-rides — driver's own ride offers with passenger seat requests
  router.get('/my-rides', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { data: ridesData, error: ridesError } = await authCtx.supabase
      .from('saferide_rides')
      .select(RIDE_COLUMNS)
      .eq('driver_user_id', authCtx.user.id)
      .order('created_at', { ascending: false });

    if (ridesError) {
      const mapped = mapSaferideDbError(ridesError);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const rides = (ridesData ?? []) as SafeRideOffer[];
    if (rides.length === 0) {
      res.json({ rides: [] });
      return;
    }

    const rideIds = rides.map((r) => r.id);
    const { data: bookingsData, error: bookingsError } = await authCtx.supabase
      .from('saferide_bookings')
      .select(BOOKING_COLUMNS)
      .in('ride_id', rideIds)
      .order('created_at', { ascending: true });

    if (bookingsError) {
      const mapped = mapSaferideDbError(bookingsError);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const byRide = new Map<string, SafeRideBooking[]>();
    for (const b of (bookingsData ?? []) as SafeRideBooking[]) {
      const list = byRide.get(b.ride_id) ?? [];
      list.push(b);
      byRide.set(b.ride_id, list);
    }

    res.json({
      rides: rides.map((ride) => ({
        ...ride,
        requests: byRide.get(ride.id) ?? [],
      })),
    });
  });

  // POST /api/saferide/rides — create a ride offer
  router.post('/rides', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const parsed = validateCreateRideInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { data, error } = await authCtx.supabase.rpc('fn_saferide_create_ride', {
      p_departure_area: parsed.value.departure_area,
      p_destination_area: parsed.value.destination_area,
      p_departure_date: parsed.value.departure_date,
      p_departure_time: parsed.value.departure_time,
      p_estimated_departure_at: parsed.value.estimated_departure_at,
      p_seats_total: parsed.value.seats_total,
      p_vehicle_info: parsed.value.vehicle_info,
      p_notes: parsed.value.notes,
    });

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const ride = (Array.isArray(data) ? data[0] : data) as SafeRideOffer | null;
    res.status(201).json({ ride });
  });

  // PATCH /api/saferide/rides/:id/status — driver cancels or completes ride atomically
  router.patch('/rides/:id/status', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { id } = req.params;
    if (!isValidSaferideUuid(id)) {
      res.status(400).json({ error: 'Invalid ride identifier.' });
      return;
    }

    const nextStatus =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>).status : null;
    if (nextStatus !== 'cancelled' && nextStatus !== 'completed') {
      res.status(400).json({
        error: 'Ride status can only transition to cancelled or completed.',
      });
      return;
    }

    const { data, error } = await authCtx.supabase.rpc('fn_saferide_update_ride_status', {
      p_ride_id: id,
      p_next_status: nextStatus,
    });

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const ride = (Array.isArray(data) ? data[0] : data) as SafeRideOffer | null;
    res.json({ ride });
  });

  // GET /api/saferide/bookings — passenger's own bookings with public ride summary
  router.get('/bookings', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { data: bookingsData, error: bookingsError } = await authCtx.supabase
      .from('saferide_bookings')
      .select(BOOKING_COLUMNS)
      .eq('passenger_user_id', authCtx.user.id)
      .order('created_at', { ascending: false });

    if (bookingsError) {
      const mapped = mapSaferideDbError(bookingsError);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const bookings = (bookingsData ?? []) as SafeRideBooking[];
    if (bookings.length === 0) {
      res.json({ bookings: [] });
      return;
    }

    const rideIds = Array.from(new Set(bookings.map((b) => b.ride_id)));
    const { data: ridesData } = await authCtx.supabase
      .from('saferide_rides')
      .select(
        'id, driver_display_name, departure_area, destination_area, departure_date, departure_time, estimated_departure_at, seats_total, seats_available, vehicle_info, notes, status'
      )
      .in('id', rideIds);

    const rideMap = new Map<string, Record<string, unknown>>();
    for (const r of (ridesData ?? []) as Array<Record<string, unknown>>) {
      rideMap.set(String(r.id), r);
    }

    res.json({
      bookings: bookings.map((b) => ({
        ...b,
        ride: rideMap.get(b.ride_id) ?? null,
      })),
    });
  });

  // POST /api/saferide/rides/:id/bookings — request seat(s) atomically
  router.post('/rides/:id/bookings', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { id } = req.params;
    if (!isValidSaferideUuid(id)) {
      res.status(400).json({ error: 'Invalid ride identifier.' });
      return;
    }

    const parsed = validateBookingRequestInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { data, error } = await authCtx.supabase.rpc('fn_saferide_request_seat', {
      p_ride_id: id,
      p_seats_requested: parsed.value.seats_requested,
      p_note: parsed.value.note,
    });

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const booking = (Array.isArray(data) ? data[0] : data) as SafeRideBooking | null;
    res.status(201).json({ booking });
  });

  // PATCH /api/saferide/bookings/:id/decision — driver accepts or declines request atomically
  router.patch('/bookings/:id/decision', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { id } = req.params;
    if (!isValidSaferideUuid(id)) {
      res.status(400).json({ error: 'Invalid booking identifier.' });
      return;
    }

    const decision =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>).decision : null;
    if (decision !== 'accepted' && decision !== 'declined') {
      res.status(400).json({ error: 'Decision must be accepted or declined.' });
      return;
    }

    const { data, error } = await authCtx.supabase.rpc('fn_saferide_decide_booking', {
      p_booking_id: id,
      p_decision: decision,
    });

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const booking = (Array.isArray(data) ? data[0] : data) as SafeRideBooking | null;
    res.json({ booking });
  });

  // POST /api/saferide/bookings/:id/cancel — passenger cancels own request/booking atomically
  router.post('/bookings/:id/cancel', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { id } = req.params;
    if (!isValidSaferideUuid(id)) {
      res.status(400).json({ error: 'Invalid booking identifier.' });
      return;
    }

    const { data, error } = await authCtx.supabase.rpc('fn_saferide_cancel_booking', {
      p_booking_id: id,
    });

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    const booking = (Array.isArray(data) ? data[0] : data) as SafeRideBooking | null;
    res.json({ booking });
  });

  // GET /api/saferide/reports — caller's own submitted safety reports
  router.get('/reports', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { data, error } = await authCtx.supabase
      .from('saferide_reports')
      .select(REPORT_COLUMNS)
      .eq('reporter_user_id', authCtx.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    res.json({ reports: (data ?? []) as SafeRideReportRecord[] });
  });

  // POST /api/saferide/reports — submit a safety or conduct report
  router.post('/reports', async (req: AuthenticatedRequest, res) => {
    const authCtx = req.auth;
    if (!authCtx) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const parsed = validateReportInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { data, error } = await authCtx.supabase
      .from('saferide_reports')
      .insert({
        reporter_user_id: authCtx.user.id,
        ride_id: parsed.value.ride_id,
        booking_id: parsed.value.booking_id,
        reason_category: parsed.value.reason_category,
        details: parsed.value.details,
        status: 'submitted',
      })
      .select(REPORT_COLUMNS)
      .single();

    if (error) {
      const mapped = mapSaferideDbError(error);
      res.status(mapped.status).json({ error: mapped.message });
      return;
    }

    res.status(201).json({ report: data as SafeRideReportRecord });
  });

  return router;
}

export default createSaferideRouter();
