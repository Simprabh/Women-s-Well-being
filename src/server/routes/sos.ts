import { Router, type RequestHandler } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import { createServiceRoleSupabaseClient } from '../lib/supabaseServer.js';
import {
  getNotificationProvidersStatus,
  ResendEmailProvider,
  type NotificationDispatchResult,
  type NotificationProvider,
} from '../lib/notificationProvider.js';
import {
  evaluateSharingReadiness,
  type SharingReadiness,
} from '../lib/locationSharingService.js';
import type { CoarseAreaLabel, SosEventStatus } from '../../types/safestride.js';

export interface SosRouterOptions {
  authMiddleware?: RequestHandler;
  getServiceSupabase?: () => SupabaseClient | null;
  getEmailProvider?: () => NotificationProvider;
  getSharingReadiness?: () => SharingReadiness;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_AREA_LABELS = new Set<CoarseAreaLabel>([
  'Demo Mode - Omitted',
  'Demo Mode - Campus Sample Zone',
  'Demo Mode - Residential Sample Zone',
  'Demo Mode - Transit Sample Zone',
]);

const LEGACY_SOS_EVENT_COLUMNS =
  'id, user_id, is_demo_mode, coarse_area_label, status, triggered_at, resolved_at, updated_at';
const EXTENDED_SOS_EVENT_COLUMNS =
  'id, user_id, is_demo_mode, safety_mode, consent_granted, coarse_area_label, status, triggered_at, resolved_at, updated_at';

const LEGACY_SOS_NOTIFICATION_COLUMNS =
  'id, user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status, sent_at';
const EXTENDED_SOS_NOTIFICATION_COLUMNS =
  'id, user_id, sos_event_id, contact_id, is_demo_mode, channel, delivery_status, provider_name, provider_message_id, attempt_count, error_code, confirmed_at, sent_at';

// Per-user in-process concurrency guard to reject overlapping rapid double-clicks
const inFlightSosUsers = new Set<string>();

interface RawEventRow {
  id: string;
  user_id: string;
  is_demo_mode: boolean;
  safety_mode?: 'demo' | 'personal_safety';
  consent_granted?: boolean;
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
  provider_name?: string | null;
  provider_message_id?: string | null;
  attempt_count?: number;
  error_code?: string | null;
  confirmed_at?: string | null;
  sent_at: string;
}

interface RawContactLookupRow {
  id: string;
  contact_name: string;
  relationship: string;
  priority_order: number;
  email?: string | null;
  is_active?: boolean;
  recipient_consent_granted?: boolean;
  recipient_verified_at?: string | null;
  verified_channel?: 'email' | 'sms' | null;
}

export async function confirmPersonalSafetyNotificationDelivery(params: {
  serviceSupabase: SupabaseClient;
  providerName: string;
  providerMessageId: string;
  confirmedAtIso?: string;
}): Promise<
  | { ok: true; notificationId: string | null; deliveryStatus: string | null; updated: boolean }
  | { ok: false; code: string; error: string }
> {
  const providerName = params.providerName.trim();
  const providerMessageId = params.providerMessageId.trim();
  if (!providerName || !providerMessageId) {
    return {
      ok: false,
      code: 'INVALID_CONFIRMATION_PAYLOAD',
      error: 'Provider name and message identifier are required.',
    };
  }

  const { data, error } = await params.serviceSupabase.rpc(
    'fn_confirm_personal_safety_notification_delivery',
    {
      p_provider_name: providerName,
      p_provider_message_id: providerMessageId,
      p_confirmed_at: params.confirmedAtIso ?? null,
    }
  );

  if (error) {
    return {
      ok: false,
      code: error.code === '23514' ? 'INVALID_DELIVERY_CONFIRMATION' : 'CONFIRMATION_FAILED',
      error: error.message || 'Unable to confirm notification delivery.',
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        notification_id?: string | null;
        delivery_status?: string | null;
        updated?: boolean;
      }
    | undefined
    | null;

  return {
    ok: true,
    notificationId: row?.notification_id ?? null,
    deliveryStatus: row?.delivery_status ?? null,
    updated: Boolean(row?.updated),
  };
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return error.code === '42703' || error.code === 'PGRST204' || msg.includes('column') && msg.includes('does not exist');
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

async function attachNotificationsToEvents(
  req: AuthenticatedRequest,
  events: RawEventRow[]
) {
  const auth = req.auth!;
  if (events.length === 0) {
    return [];
  }

  const eventIds = events.map((ev) => ev.id);

  const primaryNotificationsRes = await auth.supabase
    .from('sos_notifications')
    .select(EXTENDED_SOS_NOTIFICATION_COLUMNS)
    .eq('user_id', auth.user.id)
    .in('sos_event_id', eventIds)
    .order('sent_at', { ascending: true });

  let notificationsData = primaryNotificationsRes.data as RawNotificationRow[] | null;
  let notificationsError = primaryNotificationsRes.error;

  if (notificationsError && isMissingColumnError(notificationsError)) {
    const legacyNotificationsRes = await auth.supabase
      .from('sos_notifications')
      .select(LEGACY_SOS_NOTIFICATION_COLUMNS)
      .eq('user_id', auth.user.id)
      .in('sos_event_id', eventIds)
      .order('sent_at', { ascending: true });
    notificationsData = legacyNotificationsRes.data as RawNotificationRow[] | null;
    notificationsError = legacyNotificationsRes.error;
  }

  const { data: contacts } = await auth.supabase
    .from('emergency_contacts')
    .select('id, contact_name, relationship, priority_order')
    .eq('user_id', auth.user.id);

  if (notificationsError) {
    throw new Error('UNABLE_TO_LOAD_NOTIFICATIONS');
  }

  const contactMap = new Map<string, RawContactLookupRow>();
  for (const contact of (contacts ?? []) as RawContactLookupRow[]) {
    contactMap.set(contact.id, contact);
  }

  const notifByEvent = new Map<string, Array<RawNotificationRow & Partial<RawContactLookupRow>>>();
  for (const notif of (notificationsData ?? []) as RawNotificationRow[]) {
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
    safety_mode: ev.safety_mode ?? (ev.is_demo_mode ? 'demo' : 'personal_safety'),
    consent_granted: ev.consent_granted ?? false,
    notifications: (notifByEvent.get(ev.id) ?? []).sort(
      (a, b) => (a.priority_order ?? 99) - (b.priority_order ?? 99)
    ),
  }));
}

export function createSosRouter(options: SosRouterOptions = {}) {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;
  const getServiceSupabase =
    options.getServiceSupabase ?? createServiceRoleSupabaseClient;
  const getEmailProvider =
    options.getEmailProvider ?? (() => new ResendEmailProvider());
  const getSharingReadiness =
    options.getSharingReadiness ?? (() => evaluateSharingReadiness());

  router.use(authMiddleware);

  /**
   * GET /api/sos/capabilities
   * Reports live provider configuration state without leaking secrets.
   */
  router.get('/capabilities', (_req, res) => {
    const emailProvider = getEmailProvider();
    const providers = getNotificationProvidersStatus();
    const sharing = getSharingReadiness();
    const emailConfigured = emailProvider.isConfigured();

    res.json({
      notifications: {
        emailConfigured,
        emailProvider: emailConfigured ? emailProvider.providerName : 'unconfigured',
        smsConfigured: providers.smsConfigured,
        smsProvider: providers.smsProvider,
        contactVerificationImplemented: true,
      },
      sharing,
      emergencyNumbersGermany: [
        {
          number: '110',
          label: 'Police Emergency',
          description: 'Immediate police assistance across Germany.',
        },
        {
          number: '112',
          label: 'Medical & Fire Emergency',
          description: 'Ambulance and fire emergency dispatch across Germany and the EU.',
        },
        {
          number: '116 016',
          label: 'Violence Against Women Support Helpline',
          description:
            '24/7 confidential multilingual support in Germany (Hilfetelefon Gewalt gegen Frauen).',
        },
      ],
    });
  });

  /**
   * GET /api/sos/events
   * Retrieves the authenticated user's SOS events (demo & personal safety) under RLS.
   */
  router.get('/events', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const primaryQueryRes = await auth.supabase
      .from('sos_events')
      .select(EXTENDED_SOS_EVENT_COLUMNS)
      .eq('user_id', auth.user.id)
      .order('triggered_at', { ascending: false })
      .limit(25);

    let eventsData = primaryQueryRes.data as RawEventRow[] | null;
    let eventsError = primaryQueryRes.error;

    if (eventsError && isMissingColumnError(eventsError)) {
      const legacyQueryRes = await auth.supabase
        .from('sos_events')
        .select(LEGACY_SOS_EVENT_COLUMNS)
        .eq('user_id', auth.user.id)
        .order('triggered_at', { ascending: false })
        .limit(25);
      eventsData = legacyQueryRes.data as RawEventRow[] | null;
      eventsError = legacyQueryRes.error;
    }

    if (eventsError) {
      res.status(500).json({ error: 'Unable to retrieve SOS event history.' });
      return;
    }

    try {
      const enriched = await attachNotificationsToEvents(
        req,
        (eventsData ?? []) as RawEventRow[]
      );
      res.json({ events: enriched });
    } catch {
      res.status(500).json({ error: 'Unable to retrieve SOS notifications.' });
    }
  });

  /**
   * POST /api/sos/trigger
   * Creates a Demonstration Mode SOS event and simulated contact notifications
   * atomically via fn_trigger_demo_sos. Preserved for zero-regression isolation.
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
          error: `Field "${key}" cannot be specified. Demo SOS operates strictly in server-enforced Demonstration Mode without GPS coordinates.`,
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
        error: 'An SOS request is already in progress.',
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
              'Atomic Demo SOS triggering requires the database procedure (fn_trigger_demo_sos), which has not been installed yet. Emergency contacts and existing SOS history remain available.',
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
              'You already have an active SOS event. Resolve or cancel it before triggering another.',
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

      const primaryCreatedRes = await auth.supabase
        .from('sos_events')
        .select(EXTENDED_SOS_EVENT_COLUMNS)
        .eq('id', eventId)
        .eq('user_id', auth.user.id)
        .single();

      let createdData = primaryCreatedRes.data as RawEventRow | null;
      let createdError = primaryCreatedRes.error;

      if (createdError && isMissingColumnError(createdError)) {
        const legacyCreatedRes = await auth.supabase
          .from('sos_events')
          .select(LEGACY_SOS_EVENT_COLUMNS)
          .eq('id', eventId)
          .eq('user_id', auth.user.id)
          .single();
        createdData = legacyCreatedRes.data as RawEventRow | null;
        createdError = legacyCreatedRes.error;
      }

      if (createdError || !createdData) {
        res.status(500).json({
          error:
            'SOS transaction succeeded, but loading the newly created event failed. Refresh SOS history to view it.',
        });
        return;
      }

      const [enriched] = await attachNotificationsToEvents(req, [
        createdData,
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
   * POST /api/sos/personal-safety/trigger
   * Consent-driven Personal Safety SOS mode (Migration 006).
   * - Requires explicit consent_granted === true
   * - Enforces per-user single active SOS lock (shared with demo lock)
   * - Dispatches real transactional emails ONLY to active contacts with configured email
   *   when Resend & service role are configured; otherwise records honest 'failed' state
   *   with explicit warning and NEVER marks 'sent' or 'delivered'.
   */
  router.post('/personal-safety/trigger', async (req: AuthenticatedRequest, res) => {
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
        error:
          'Explicit Personal Safety SOS consent is required before activating live safety support.',
        code: 'CONSENT_REQUIRED',
      });
      return;
    }

    const locationAuthorized = body.location_authorized === true;

    if (inFlightSosUsers.has(auth.user.id)) {
      res.status(409).json({
        error: 'An SOS request is already in progress.',
        code: 'SOS_REQUEST_IN_PROGRESS',
      });
      return;
    }

    inFlightSosUsers.add(auth.user.id);

    try {
      const { data: rpcData, error: rpcError } = await auth.supabase.rpc(
        'fn_trigger_personal_safety_sos',
        {
          p_consent_granted: true,
          p_location_authorized: locationAuthorized,
        }
      );

      if (rpcError) {
        if (isRpcMissingError(rpcError)) {
          res.status(503).json({
            error:
              'Personal Safety SOS requires Migration 006 (fn_trigger_personal_safety_sos), which has not been installed yet. Demonstration Mode remains available.',
            code: 'PERSONAL_SAFETY_MIGRATION_NOT_INSTALLED',
          });
          return;
        }
        if (
          rpcError.code === '23505' ||
          (rpcError.message || '').includes('ACTIVE_SOS_EXISTS')
        ) {
          res.status(409).json({
            error:
              'You already have an active SOS event. Resolve or cancel it before triggering another.',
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
            error: rpcError.message || 'Personal Safety SOS validation failed.',
            code: 'SOS_CONSTRAINT_VIOLATION',
          });
          return;
        }
        if (rpcError.code === '42501') {
          res.status(403).json({
            error: 'You do not have permission to activate Personal Safety SOS.',
            code: 'SOS_PERMISSION_DENIED',
          });
          return;
        }
        res.status(500).json({
          error: 'Unable to activate Personal Safety SOS event.',
          code: 'SOS_TRANSACTION_FAILED',
        });
        return;
      }

      const rpcRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      const eventId = (rpcRow as { sos_event_id?: string } | undefined)?.sos_event_id;
      if (!eventId) {
        res.status(500).json({ error: 'Personal Safety SOS did not return an event ID.' });
        return;
      }

      const contactsPrimaryRes = await auth.supabase
        .from('emergency_contacts')
        .select(
          'id, contact_name, relationship, priority_order, email, is_active, recipient_consent_granted, recipient_verified_at, verified_channel'
        )
        .eq('user_id', auth.user.id)
        .eq('is_active', true)
        .order('priority_order', { ascending: true });

      let activeContacts = contactsPrimaryRes.data as RawContactLookupRow[] | null;
      if (contactsPrimaryRes.error && isMissingColumnError(contactsPrimaryRes.error)) {
        const legacyContactsRes = await auth.supabase
          .from('emergency_contacts')
          .select('id, contact_name, relationship, priority_order, email, is_active')
          .eq('user_id', auth.user.id)
          .eq('is_active', true)
          .order('priority_order', { ascending: true });
        activeContacts = legacyContactsRes.data as RawContactLookupRow[] | null;
      }

      const emailProvider = getEmailProvider();
      const serviceSupabase = getServiceSupabase();
      const emailConfigured = emailProvider.isConfigured();

      const contactsList = (activeContacts ?? []) as RawContactLookupRow[];
      const dispatchSummary: Array<{
        contactId: string;
        contactName: string;
        status: string;
        errorCode: string | null;
      }> = [];

      const warnings: string[] = [];
      if (contactsList.length === 0) {
        warnings.push(
          'Personal Safety SOS is active, but you have 0 active emergency contacts so no contact alerts were sent.'
        );
      }

      let hasUnverifiedConsentContacts = false;

      for (const contact of contactsList) {
        const contactEmail = contact.email?.trim() || null;
        const contactConsentedAndVerified =
          contact.recipient_consent_granted === true &&
          Boolean(contact.recipient_verified_at) &&
          (contact.verified_channel === undefined || contact.verified_channel === 'email');

        let recordedStatus: string;
        let recordedErrorCode: string | null = null;

        if (!contactEmail) {
          recordedStatus = 'skipped';
          recordedErrorCode = 'CONTACT_EMAIL_MISSING';
          if (serviceSupabase) {
            await serviceSupabase.rpc('fn_record_personal_safety_notification', {
              p_owner_user_id: auth.user.id,
              p_sos_event_id: eventId,
              p_contact_id: contact.id,
              p_channel: 'email',
              p_delivery_status: 'skipped',
              p_provider_name: null,
              p_provider_message_id: null,
              p_error_code: recordedErrorCode,
            });
          }
        } else if (!contactConsentedAndVerified) {
          hasUnverifiedConsentContacts = true;
          recordedStatus = 'skipped';
          recordedErrorCode = 'CONTACT_CONSENT_VERIFICATION_REQUIRED';
          if (serviceSupabase) {
            await serviceSupabase.rpc('fn_record_personal_safety_notification', {
              p_owner_user_id: auth.user.id,
              p_sos_event_id: eventId,
              p_contact_id: contact.id,
              p_channel: 'email',
              p_delivery_status: 'skipped',
              p_provider_name: null,
              p_provider_message_id: null,
              p_error_code: recordedErrorCode,
            });
          }
        } else if (!emailConfigured) {
          recordedStatus = 'failed';
          recordedErrorCode = 'EMAIL_PROVIDER_NOT_CONFIGURED';
          if (serviceSupabase) {
            await serviceSupabase.rpc('fn_record_personal_safety_notification', {
              p_owner_user_id: auth.user.id,
              p_sos_event_id: eventId,
              p_contact_id: contact.id,
              p_channel: 'email',
              p_delivery_status: 'failed',
              p_provider_name: 'unconfigured',
              p_provider_message_id: null,
              p_error_code: recordedErrorCode,
            });
          }
        } else if (!serviceSupabase) {
          recordedStatus = 'failed';
          recordedErrorCode = 'SERVICE_ROLE_NOT_CONFIGURED';
        } else {
          // Atomically reserve a pending attempt & DB-generated idempotency key BEFORE calling provider
          const { data: reserveData, error: reserveErr } = await serviceSupabase.rpc(
            'fn_reserve_personal_safety_notification_attempt',
            {
              p_owner_user_id: auth.user.id,
              p_sos_event_id: eventId,
              p_contact_id: contact.id,
              p_channel: 'email',
              p_provider_name: emailProvider.providerName,
            }
          );

          const reserveRow = (Array.isArray(reserveData) ? reserveData[0] : reserveData) as
            | {
                delivery_status?: string;
                reserved?: boolean;
                duplicate_prevented?: boolean;
                idempotency_key?: string | null;
              }
            | undefined
            | null;

          if (reserveErr) {
            recordedStatus = 'failed';
            recordedErrorCode = (reserveErr.message || '').includes('INACTIVE_SOS_EVENT')
              ? 'INACTIVE_SOS_EVENT'
              : (reserveErr.message || '').includes('CONTACT_CONSENT_VERIFICATION_REQUIRED')
                ? 'CONTACT_CONSENT_VERIFICATION_REQUIRED'
                : 'NOTIFICATION_RESERVATION_FAILED';
          } else if (!reserveRow?.reserved) {
            recordedStatus = reserveRow?.delivery_status || 'pending';
            recordedErrorCode = reserveRow?.duplicate_prevented
              ? 'DUPLICATE_PREVENTED'
              : 'NOTIFICATION_NOT_RESERVED';
          } else {
            const idempotencyKey =
              reserveRow.idempotency_key || `sos_${eventId}_${contact.id}_attempt_1`;
            const dispatchResult: NotificationDispatchResult = await emailProvider.send({
              recipientAddress: contactEmail,
              recipientName: contact.contact_name,
              subject: 'SafeStride Urgent Safety Check-In Alert',
              textBody: [
                `Hello ${contact.contact_name},`,
                '',
                'Your trusted contact activated Personal Safety SOS inside SafeStride and asked that you be notified.',
                locationAuthorized
                  ? 'Live location tracking was authorized in their active session. SafeStride will attempt to send a verified tracking link and single-use code separately.'
                  : 'Device GPS location was not available when this SOS alert was triggered.',
                '',
                'Please check in with them directly. In an immediate life-threatening emergency in Germany, call 110 (Police) or 112 (Medical/Fire).',
              ].join('\n'),
              idempotencyKey,
            });

            const finalStatus =
              dispatchResult.deliveryStatus === 'provider_accepted'
                ? 'provider_accepted'
                : 'failed';

            await serviceSupabase.rpc('fn_record_personal_safety_notification', {
              p_owner_user_id: auth.user.id,
              p_sos_event_id: eventId,
              p_contact_id: contact.id,
              p_channel: 'email',
              p_delivery_status: finalStatus,
              p_provider_name: dispatchResult.providerName,
              p_provider_message_id: dispatchResult.providerMessageId,
              p_error_code: dispatchResult.errorCode,
            });

            recordedStatus = finalStatus;
            recordedErrorCode = dispatchResult.errorCode;
          }
        }

        dispatchSummary.push({
          contactId: contact.id,
          contactName: contact.contact_name,
          status: recordedStatus,
          errorCode: recordedErrorCode,
        });
      }

      if (hasUnverifiedConsentContacts) {
        warnings.push(
          'External notifications were skipped for contacts who have not accepted their SafeStride verification invitation and verified their email address. Send them a verification invitation under Trusted Emergency Contacts below, or call them / 110 / 112 / 116 016 directly.'
        );
      }

      if (contactsList.length > 0 && !emailConfigured && !hasUnverifiedConsentContacts) {
        warnings.push(
          'Personal Safety SOS is active, but transactional email delivery (Resend) is not configured on this server. No real messages were delivered—use direct emergency call links (110 / 112 / 116 016) or call your contacts directly.'
        );
      }

      if (
        emailConfigured &&
        contactsList.length > 0 &&
        !serviceSupabase &&
        !hasUnverifiedConsentContacts
      ) {
        warnings.push(
          'Server service credentials are unavailable to reserve and persist notification delivery attempts, so external alerts were not sent.'
        );
      }

      if (
        emailConfigured &&
        dispatchSummary.some((item) => item.status === 'failed')
      ) {
        warnings.push(
          'One or more emergency contacts could not be notified by email. Check notification statuses below.'
        );
      }

      const { data: createdEvent } = await auth.supabase
        .from('sos_events')
        .select(EXTENDED_SOS_EVENT_COLUMNS)
        .eq('id', eventId)
        .eq('user_id', auth.user.id)
        .single();

      const enriched = createdEvent
        ? (await attachNotificationsToEvents(req, [createdEvent as RawEventRow]))[0]
        : {
            id: eventId,
            user_id: auth.user.id,
            is_demo_mode: false,
            safety_mode: 'personal_safety' as const,
            consent_granted: true,
            coarse_area_label: (rpcRow as { coarse_area_label: CoarseAreaLabel })
              .coarse_area_label,
            status: 'active' as const,
            triggered_at: (rpcRow as { triggered_at: string }).triggered_at,
            resolved_at: null,
            updated_at: (rpcRow as { triggered_at: string }).triggered_at,
            notifications: [],
          };

      res.status(201).json({
        event: enriched,
        emailConfigured,
        dispatchSummary,
        warning: warnings.length > 0 ? warnings.join(' ') : null,
      });
    } catch {
      res.status(500).json({
        error: 'Unexpected error while activating Personal Safety SOS.',
      });
    } finally {
      inFlightSosUsers.delete(auth.user.id);
    }
  });

  /**
   * PATCH /api/sos/events/:id
   * Transitions an active Demonstration SOS event via fn_transition_demo_sos_status.
   * Preserved intact for Migration 004 / Day 7 hardening compatibility.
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

  /**
   * PATCH /api/sos/personal-safety/:id
   * Transitions any active SOS event (including personal_safety) via Migration 006
   * fn_transition_sos_status, which cascades to tracking sessions and share links.
   */
  router.patch('/personal-safety/:id', async (req: AuthenticatedRequest, res) => {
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

    const body = (req.body ?? {}) as Record<string, unknown>;
    const nextStatus = body.status;
    if (nextStatus !== 'resolved' && nextStatus !== 'cancelled') {
      res.status(400).json({
        error: 'SOS status can only be updated to "resolved" or "cancelled".',
      });
      return;
    }

    const { data: rpcData, error: rpcError } = await auth.supabase.rpc(
      'fn_transition_sos_status',
      {
        p_sos_event_id: eventId,
        p_next_status: nextStatus,
      }
    );

    if (rpcError) {
      if (isRpcMissingError(rpcError)) {
        res.status(503).json({
          error: 'Personal Safety status transitions require Migration 006.',
          code: 'PERSONAL_SAFETY_MIGRATION_NOT_INSTALLED',
        });
        return;
      }
      if (rpcError.code === '23514') {
        res.status(409).json({
          error: 'SOS event is already closed or cannot transition to that state.',
          code: 'INVALID_STATUS_TRANSITION',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to update Personal Safety SOS status.' });
      return;
    }

    const updated = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as
      | RawEventRow
      | undefined
      | null;

    if (!updated) {
      res.status(404).json({ error: 'SOS event not found for your account.' });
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
