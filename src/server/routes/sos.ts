import { Router, type RequestHandler } from 'express';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import type { CoarseAreaLabel, SosEventStatus } from '../../types/safestride.js';

export interface SosRouterOptions {
  authMiddleware?: RequestHandler;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_AREA_LABELS = new Set<CoarseAreaLabel>([
  'Demo Mode - Omitted',
  'Demo Mode - Campus Sample Zone',
  'Demo Mode - Residential Sample Zone',
  'Demo Mode - Transit Sample Zone',
]);

const SOS_EVENT_COLUMNS =
  'id, user_id, is_demo_mode, coarse_area_label, status, triggered_at, resolved_at, updated_at';
const SOS_NOTIFICATION_COLUMNS =
  'id, user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status, sent_at';

// Per-user in-process concurrency guard to reject overlapping rapid double-clicks
const inFlightSosUsers = new Set<string>();

interface RawEventRow {
  id: string;
  user_id: string;
  is_demo_mode: boolean;
  coarse_area_label: CoarseAreaLabel;
  status: SosEventStatus;
  triggered_at: string;
  resolved_at: string | null;
  updated_at: string;
}

interface RawNotificationRow {
  id: string;
  user_id: string;
  sos_event_id: string;
  contact_id: string;
  is_demo_mode: boolean;
  channel: string;
  delivery_status: string;
  sent_at: string;
}

interface RawContactLookupRow {
  id: string;
  contact_name: string;
  relationship: string;
  priority_order: number;
}

async function attachNotificationsToEvents(
  req: AuthenticatedRequest,
  events: RawEventRow[]
) {
  const auth = req.auth!;
  if (events.length === 0) {
    return [];
  }

  const eventIds = events.map((ev) => ev.id);

  const [{ data: notifications, error: notifError }, { data: contacts }] =
    await Promise.all([
      auth.supabase
        .from('sos_notifications')
        .select(SOS_NOTIFICATION_COLUMNS)
        .eq('user_id', auth.user.id)
        .in('sos_event_id', eventIds)
        .order('sent_at', { ascending: true }),
      auth.supabase
        .from('emergency_contacts')
        .select('id, contact_name, relationship, priority_order')
        .eq('user_id', auth.user.id),
    ]);

  if (notifError) {
    throw new Error('UNABLE_TO_LOAD_NOTIFICATIONS');
  }

  const contactMap = new Map<string, RawContactLookupRow>();
  for (const contact of (contacts ?? []) as RawContactLookupRow[]) {
    contactMap.set(contact.id, contact);
  }

  const notifByEvent = new Map<string, Array<RawNotificationRow & Partial<RawContactLookupRow>>>();
  for (const notif of (notifications ?? []) as RawNotificationRow[]) {
    const contact = contactMap.get(notif.contact_id);
    const enriched = {
      ...notif,
      contact_name: contact?.contact_name ?? 'Emergency Contact',
      relationship: contact?.relationship,
      priority_order: contact?.priority_order,
    };
    const bucket = notifByEvent.get(notif.sos_event_id) ?? [];
    bucket.push(enriched);
    notifByEvent.set(notif.sos_event_id, bucket);
  }

  return events.map((ev) => ({
    ...ev,
    notifications: (notifByEvent.get(ev.id) ?? []).sort(
      (a, b) => (a.priority_order ?? 99) - (b.priority_order ?? 99)
    ),
  }));
}

function isRpcMissingError(error: { code?: string; message?: string }): boolean {
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

export function createSosRouter(options: SosRouterOptions = {}) {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;

  router.use(authMiddleware);

  /**
   * GET /api/sos/events
   * Retrieves the authenticated user's SOS events and simulated notifications under RLS.
   */
  router.get('/events', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { data: events, error } = await auth.supabase
    .from('sos_events')
    .select(SOS_EVENT_COLUMNS)
    .eq('user_id', auth.user.id)
    .order('triggered_at', { ascending: false })
    .limit(25);

  if (error) {
    res.status(500).json({ error: 'Unable to retrieve SOS event history.' });
    return;
  }

  try {
    const enriched = await attachNotificationsToEvents(
      req,
      (events ?? []) as RawEventRow[]
    );
    res.json({ events: enriched });
  } catch {
    res.status(500).json({ error: 'Unable to retrieve simulated SOS notifications.' });
  }
});

/**
 * POST /api/sos/trigger
 * Creates a Demonstration Mode SOS event and simulated contact notifications
 * atomically via the fn_trigger_demo_sos PostgreSQL RPC function.
 * Returns HTTP 503 if the Day 4 SQL migration has not yet been installed.
 */
router.post('/trigger', async (req: AuthenticatedRequest, res) => {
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

  // Strictly block client attempts to override Demonstration Mode or pass coordinates
  const disallowedKeys = [
    'user_id',
    'is_demo_mode',
    'channel',
    'delivery_status',
    'latitude',
    'longitude',
    'coordinates',
    'gps',
    'status',
  ];
  for (const key of disallowedKeys) {
    if (Object.prototype.hasOwnProperty.call(body, key)) {
      res.status(403).json({
        error: `Field "${key}" cannot be specified. SOS operates strictly in server-enforced Demonstration Mode without GPS coordinates.`,
      });
      return;
    }
  }

  let coarseAreaLabel: CoarseAreaLabel = 'Demo Mode - Omitted';
  if (body.coarse_area_label !== undefined) {
    if (
      body.coarse_area_label === null ||
      typeof body.coarse_area_label !== 'string' ||
      !ALLOWED_AREA_LABELS.has(body.coarse_area_label as CoarseAreaLabel)
    ) {
      res.status(400).json({
        error: 'Selected demonstration area label is not permitted by database constraints.',
      });
      return;
    }
    coarseAreaLabel = body.coarse_area_label as CoarseAreaLabel;
  }

  if (inFlightSosUsers.has(auth.user.id)) {
    res.status(409).json({
      error: 'An SOS demonstration request is already in progress.',
      code: 'SOS_REQUEST_IN_PROGRESS',
    });
    return;
  }

  inFlightSosUsers.add(auth.user.id);

  try {
    const { data: rpcData, error: rpcError } = await auth.supabase.rpc(
      'fn_trigger_demo_sos',
      { p_coarse_area_label: coarseAreaLabel }
    );

    if (rpcError) {
      if (isRpcMissingError(rpcError)) {
        res.status(503).json({
          error:
            'Atomic SOS triggering requires the Day 4 database migration (fn_trigger_demo_sos), which has not been installed yet. Emergency contacts and existing SOS history remain available.',
          code: 'SOS_MIGRATION_NOT_INSTALLED',
        });
        return;
      }

      if (
        rpcError.code === '23505' ||
        (rpcError.message || '').includes('ACTIVE_SOS_EXISTS')
      ) {
        res.status(409).json({
          error:
            'You already have an active Demonstration SOS event. Resolve or cancel it before triggering another.',
          code: 'ACTIVE_SOS_EXISTS',
        });
        return;
      }

      if (rpcError.code === '23503') {
        res.status(409).json({
          error: 'User profile is not initialized yet. Refresh your profile and try again.',
          code: 'PROFILE_REQUIRED',
        });
        return;
      }

      if (rpcError.code === '23514') {
        res.status(400).json({
          error: 'Demonstration SOS request violated a database validation constraint.',
          code: 'SOS_CONSTRAINT_VIOLATION',
        });
        return;
      }

      if (rpcError.code === '42501') {
        res.status(403).json({
          error: 'You do not have permission to execute the SOS demonstration procedure.',
          code: 'SOS_PERMISSION_DENIED',
        });
        return;
      }

      res.status(500).json({
        error:
          'Unable to complete the atomic demonstration SOS transaction. No partial records were created.',
        code: 'SOS_TRANSACTION_FAILED',
      });
      return;
    }

    const rpcRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    const eventId = (rpcRow as { sos_event_id?: string } | undefined)?.sos_event_id;
    if (!eventId) {
      res.status(500).json({
        error: 'Atomic SOS RPC did not return a created SOS event identifier.',
        code: 'SOS_INVALID_RPC_RESPONSE',
      });
      return;
    }

    const { data: createdEvent, error: fetchCreatedError } = await auth.supabase
      .from('sos_events')
      .select(SOS_EVENT_COLUMNS)
      .eq('id', eventId)
      .eq('user_id', auth.user.id)
      .single();

    if (fetchCreatedError || !createdEvent) {
      res.status(500).json({
        error:
          'SOS transaction succeeded, but loading the newly created event failed. Refresh SOS history to view it.',
      });
      return;
    }

    const [enriched] = await attachNotificationsToEvents(req, [
      createdEvent as RawEventRow,
    ]);
    const notifCount = enriched.notifications.length;

    res.status(201).json({
      event: enriched,
      activeContactCount: notifCount,
      atomicityMode: 'database_rpc',
      warning:
        notifCount === 0
          ? 'Demonstration SOS recorded atomically, but no active emergency contacts exist so 0 simulated notifications were generated.'
          : null,
    });
  } catch {
    res.status(500).json({
      error: 'Unexpected error while recording demonstration SOS.',
    });
  } finally {
    inFlightSosUsers.delete(auth.user.id);
  }
});

  /**
   * PATCH /api/sos/events/:id
   * Transitions an active SOS event to 'resolved' or 'cancelled' atomically via
   * the hardened fn_transition_demo_sos_status PostgreSQL RPC.
   * Direct table UPDATE/DELETE on sos_events is revoked by migration 004.
   */
  router.patch('/events/:id', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const eventId = req.params.id;
    if (!UUID_REGEX.test(eventId)) {
      res.status(400).json({ error: 'Invalid SOS event identifier.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    const forbidden = [
      'id',
      'user_id',
      'is_demo_mode',
      'triggered_at',
      'resolved_at',
      'coarse_area_label',
    ];
    for (const field of forbidden) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        res.status(403).json({
          error: `Field "${field}" cannot be supplied or modified directly by the client.`,
        });
        return;
      }
    }

    const nextStatus = body.status;
    if (nextStatus !== 'resolved' && nextStatus !== 'cancelled') {
      res.status(400).json({
        error: 'SOS status can only be updated to "resolved" or "cancelled".',
      });
      return;
    }

    const { data: rpcData, error: rpcError } = await auth.supabase.rpc(
      'fn_transition_demo_sos_status',
      {
        p_sos_event_id: eventId,
        p_next_status: nextStatus,
      }
    );

    if (rpcError) {
      if (isRpcMissingError(rpcError)) {
        res.status(503).json({
          error:
            'Hardened SOS status transitions require migration 004 (fn_transition_demo_sos_status), which has not been installed yet.',
          code: 'SOS_HARDENING_MIGRATION_NOT_INSTALLED',
        });
        return;
      }

      if (
        rpcError.code === '23514' ||
        (rpcError.message || '').includes('INVALID_STATUS_TRANSITION')
      ) {
        res.status(409).json({
          error: 'Invalid status transition: SOS event is already closed or cannot transition to that state.',
          code: 'INVALID_STATUS_TRANSITION',
        });
        return;
      }

      if (rpcError.code === '42501') {
        res.status(403).json({
          error: 'You do not have permission to update this Demonstration SOS event.',
          code: 'SOS_PERMISSION_DENIED',
        });
        return;
      }

      res.status(500).json({ error: 'Unable to update SOS event status.' });
      return;
    }

    const updated = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as
      | RawEventRow
      | undefined
      | null;

    if (!updated) {
      res.status(404).json({
        error: 'SOS event not found or you do not have access to modify it.',
      });
      return;
    }

    try {
      const [enriched] = await attachNotificationsToEvents(req, [updated]);
      res.json({ event: enriched });
    } catch {
      res.json({ event: { ...updated, notifications: [] } });
    }
  });

  return router;
}

export default createSosRouter();
