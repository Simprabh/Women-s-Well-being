import { Router, type RequestHandler } from 'express';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';

export interface TrackingRouterOptions {
  authMiddleware?: RequestHandler;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isMigrationMissingError(error: { code?: string; message?: string }): boolean {
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    error.code === '42P01' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

export function createTrackingRouter(options: TrackingRouterOptions = {}): Router {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;

  router.use(authMiddleware);

  /**
   * GET /api/tracking/active
   * Returns the owner's active location tracking session, recent breadcrumb points,
   * and owner-safe sharing token summaries (never exposes token_hash or otp_hash).
   */
  router.get('/active', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { data: sessionRow, error: sessionErr } = await auth.supabase
      .from('location_tracking_sessions')
      .select(
        'id, user_id, sos_event_id, consent_granted, consent_timestamp, status, started_at, expires_at, ended_at, retention_until'
      )
      .eq('user_id', auth.user.id)
      .eq('status', 'active')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionErr) {
      if (isMigrationMissingError(sessionErr)) {
        res.status(503).json({
          error: 'Live location tracking tables are not available on this database yet.',
          code: 'TRACKING_MIGRATION_NOT_INSTALLED',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to retrieve active tracking session.' });
      return;
    }

    if (!sessionRow) {
      res.json({ session: null, updates: [], shares: [] });
      return;
    }

    // Check expiration in app layer too for immediate UI clarity
    if (new Date(sessionRow.expires_at).getTime() <= Date.now()) {
      res.json({ session: null, updates: [], shares: [], expiredSessionId: sessionRow.id });
      return;
    }

    const [{ data: updates }, { data: tokens }, { data: contacts }] = await Promise.all([
      auth.supabase
        .from('location_updates')
        .select(
          'id, tracking_session_id, client_event_id, latitude, longitude, accuracy_meters, recorded_at, received_at'
        )
        .eq('user_id', auth.user.id)
        .eq('tracking_session_id', sessionRow.id)
        .order('recorded_at', { ascending: false })
        .limit(50),
      auth.supabase
        .from('location_sharing_tokens')
        .select(
          'id, tracking_session_id, emergency_contact_id, status, accepted_at, created_at, expires_at, revoked_at'
        )
        .eq('user_id', auth.user.id)
        .eq('tracking_session_id', sessionRow.id)
        .order('created_at', { ascending: false }),
      auth.supabase
        .from('emergency_contacts')
        .select('id, contact_name, relationship')
        .eq('user_id', auth.user.id),
    ]);

    let verifications: Array<{ sharing_token_id: string; status: string }> = [];
    const { data: verifRows, error: verifErr } = await auth.supabase
      .from('location_share_verifications')
      .select('sharing_token_id, status')
      .eq('user_id', auth.user.id);
    if (!verifErr && verifRows) {
      verifications = verifRows as Array<{ sharing_token_id: string; status: string }>;
    }

    const contactMap = new Map<string, { contact_name: string; relationship: string }>();
    for (const c of (contacts ?? []) as Array<{
      id: string;
      contact_name: string;
      relationship: string;
    }>) {
      contactMap.set(c.id, c);
    }

    const verifByToken = new Map<string, string>();
    for (const v of verifications) {
      if (!verifByToken.has(v.sharing_token_id)) {
        verifByToken.set(v.sharing_token_id, v.status);
      }
    }

    const enrichedShares = ((tokens ?? []) as Array<Record<string, unknown>>).map((tok) => {
      const contact = contactMap.get(String(tok.emergency_contact_id));
      return {
        ...tok,
        verification_status: verifByToken.get(String(tok.id)) ?? null,
        contact_name: contact?.contact_name ?? 'Trusted Contact',
        relationship: contact?.relationship,
      };
    });

    res.json({
      session: sessionRow,
      updates: [...(updates ?? [])].reverse(),
      shares: enrichedShares,
    });
  });

  /**
   * POST /api/tracking/sessions
   * Starts a consented live location tracking session via fn_start_location_tracking_session.
   */
  router.post('/sessions', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    if (typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    if (body.consent_granted !== true) {
      res.status(400).json({
        error: 'Explicit user consent is mandatory before starting live location tracking.',
        code: 'CONSENT_REQUIRED',
      });
      return;
    }

    let sosEventId: string | null = null;
    if (body.sos_event_id !== undefined && body.sos_event_id !== null) {
      if (typeof body.sos_event_id !== 'string' || !UUID_REGEX.test(body.sos_event_id)) {
        res.status(400).json({ error: 'Invalid SOS event identifier.' });
        return;
      }
      sosEventId = body.sos_event_id;
    }

    const rawDuration =
      body.duration_minutes === undefined ? 60 : Number(body.duration_minutes);
    if (!Number.isInteger(rawDuration) || rawDuration < 1 || rawDuration > 120) {
      res.status(400).json({
        error: 'Tracking duration must be an integer between 1 and 120 minutes.',
      });
      return;
    }

    const { data, error } = await auth.supabase.rpc('fn_start_location_tracking_session', {
      p_sos_event_id: sosEventId,
      p_consent_granted: true,
      p_duration_minutes: rawDuration,
    });

    if (error) {
      if (isMigrationMissingError(error)) {
        res.status(503).json({
          error: 'Live location tracking RPC is not installed yet.',
          code: 'TRACKING_MIGRATION_NOT_INSTALLED',
        });
        return;
      }
      if (error.code === '23505') {
        res.status(409).json({
          error: 'An active location tracking session already exists for your account.',
          code: 'ACTIVE_TRACKING_SESSION_EXISTS',
        });
        return;
      }
      if (error.code === '23503') {
        res.status(404).json({
          error: 'Associated SOS event or profile was not found.',
          code: 'SOS_OR_PROFILE_NOT_FOUND',
        });
        return;
      }
      if (error.code === '23514') {
        res.status(400).json({
          error: error.message || 'Location tracking request failed validation.',
          code: 'TRACKING_VALIDATION_FAILED',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to start live location tracking session.' });
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      res.status(500).json({ error: 'Tracking session RPC returned empty result.' });
      return;
    }

    res.status(201).json({
      session: {
        id: row.session_id,
        user_id: row.user_id,
        sos_event_id: row.sos_event_id,
        consent_granted: true,
        consent_timestamp: row.consent_timestamp,
        status: row.status,
        started_at: row.started_at,
        expires_at: row.expires_at,
        ended_at: null,
        retention_until: null,
      },
    });
  });

  /**
   * POST /api/tracking/updates
   * Records a validated GPS coordinate update via fn_record_location_update.
   */
  router.post('/updates', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    if (typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    const sessionId = body.tracking_session_id;
    const clientEventId = body.client_event_id;
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const accuracyMeters = Number(body.accuracy_meters);

    if (typeof sessionId !== 'string' || !UUID_REGEX.test(sessionId)) {
      res.status(400).json({ error: 'Valid tracking_session_id is required.' });
      return;
    }
    if (
      typeof clientEventId !== 'string' ||
      clientEventId.trim().length < 4 ||
      clientEventId.trim().length > 100
    ) {
      res.status(400).json({
        error: 'Valid client_event_id (4-100 characters) is required for duplicate prevention.',
      });
      return;
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      res.status(400).json({ error: 'Latitude must be finite and within [-90, 90].' });
      return;
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      res.status(400).json({ error: 'Longitude must be finite and within [-180, 180].' });
      return;
    }
    if (!Number.isFinite(accuracyMeters) || accuracyMeters < 0 || accuracyMeters > 10000) {
      res.status(400).json({
        error: 'Accuracy must be finite and within [0, 10000] meters.',
      });
      return;
    }

    let recordedAtIso = new Date().toISOString();
    if (body.recorded_at !== undefined) {
      const parsed = new Date(String(body.recorded_at));
      if (Number.isNaN(parsed.getTime())) {
        res.status(400).json({ error: 'recorded_at must be a valid timestamp.' });
        return;
      }
      recordedAtIso = parsed.toISOString();
    }

    const { data, error } = await auth.supabase.rpc('fn_record_location_update', {
      p_tracking_session_id: sessionId,
      p_client_event_id: clientEventId.trim(),
      p_latitude: latitude,
      p_longitude: longitude,
      p_accuracy_meters: accuracyMeters,
      p_recorded_at: recordedAtIso,
    });

    if (error) {
      if (isMigrationMissingError(error)) {
        res.status(503).json({
          error: 'Location update RPC is not installed yet.',
          code: 'TRACKING_MIGRATION_NOT_INSTALLED',
        });
        return;
      }
      if (error.code === '23503') {
        res.status(404).json({
          error: 'Tracking session was not found for your account.',
          code: 'TRACKING_SESSION_NOT_FOUND',
        });
        return;
      }
      if (error.code === '23514') {
        const msg = error.message || '';
        const code = msg.includes('EXPIRED')
          ? 'TRACKING_SESSION_EXPIRED'
          : msg.includes('INACTIVE_SOS')
            ? 'INACTIVE_SOS_EVENT'
            : msg.includes('INACTIVE_TRACKING')
              ? 'INACTIVE_TRACKING_SESSION'
              : 'LOCATION_VALIDATION_FAILED';
        res.status(409).json({ error: msg || 'Tracking session cannot accept updates.', code });
        return;
      }
      res.status(500).json({ error: 'Unable to record location update.' });
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    res.status(row?.duplicate_ignored ? 200 : 201).json({
      update: {
        id: row?.location_update_id,
        tracking_session_id: row?.tracking_session_id ?? sessionId,
        client_event_id: clientEventId.trim(),
        latitude,
        longitude,
        accuracy_meters: accuracyMeters,
        recorded_at: recordedAtIso,
        received_at: row?.received_at ?? recordedAtIso,
        duplicate_ignored: Boolean(row?.duplicate_ignored),
      },
    });
  });

  /**
   * POST /api/tracking/sessions/:id/stop
   * Stops active tracking session and immediately cascades share revocation.
   */
  router.post('/sessions/:id/stop', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const sessionId = req.params.id;
    if (!UUID_REGEX.test(sessionId)) {
      res.status(400).json({ error: 'Invalid tracking session identifier.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const nextStatus =
      body.status === 'cancelled' || body.status === 'resolved' ? body.status : 'resolved';

    const { data, error } = await auth.supabase.rpc('fn_stop_location_tracking_session', {
      p_tracking_session_id: sessionId,
      p_next_status: nextStatus,
    });

    if (error) {
      if (isMigrationMissingError(error)) {
        res.status(503).json({
          error: 'Stop tracking RPC is not installed yet.',
          code: 'TRACKING_MIGRATION_NOT_INSTALLED',
        });
        return;
      }
      if (error.code === '23514') {
        res.status(409).json({
          error: error.message || 'Tracking session is already stopped.',
          code: 'INVALID_STATUS_TRANSITION',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to stop live location tracking.' });
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      res.status(404).json({ error: 'Tracking session not found for your account.' });
      return;
    }

    res.json({ stopped: row });
  });

  return router;
}

export default createTrackingRouter();
