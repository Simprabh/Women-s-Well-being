import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext.js';
import { ThemeProvider } from '../src/context/ThemeContext.js';
import { SosPage } from '../src/features/sos/SosPage.js';
import { RecipientSharePage } from '../src/features/sos/RecipientSharePage.js';
import {
  confirmPersonalSafetyNotificationDelivery,
  createSosRouter,
} from '../src/server/routes/sos.js';
import { createTrackingRouter } from '../src/server/routes/tracking.js';
import { createSharingRouter } from '../src/server/routes/sharing.js';
import { createSafetyServicesRouter } from '../src/server/routes/safetyServices.js';
import { createStreamingRouter } from '../src/server/routes/streaming.js';
import {
  ResendEmailProvider,
  type NotificationProvider,
} from '../src/server/lib/notificationProvider.js';
import {
  evaluateSharingReadiness,
  hmacOtpHex,
  hmacRecipientSessionHex,
  RECIPIENT_SESSION_COOKIE_NAME,
  sha256Hex,
  type SharingReadiness,
} from '../src/server/lib/locationSharingService.js';
import {
  calculateHaversineKm,
  isValidWgs84Coordinate,
  lookupNearbySafetyServices,
} from '../src/server/lib/nearbySafetyServices.js';

interface RecordedRpc {
  fn: string;
  args: Record<string, unknown>;
}

const TEST_HMAC_SECRET =
  'safestride_test_hmac_secret_64_chars_minimum_for_prompt_34a_checks';

function makeAuthMiddleware(userId: string, supabase: unknown) {
  return (req: Request, _res: Response, next: NextFunction) => {
    (req as Request & { auth?: unknown }).auth = {
      user: { id: userId },
      accessToken: 'mock-jwt',
      supabase,
    };
    next();
  };
}

function createMockSupabase(options: {
  tables?: Record<string, Array<Record<string, unknown>>>;
  onRpc?: (fn: string, args: Record<string, unknown>) => {
    data: unknown;
    error: { code?: string; message?: string } | null;
  };
}) {
  const rpcCalls: RecordedRpc[] = [];

  const client = {
    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      rpcCalls.push({ fn, args });
      if (options.onRpc) {
        return options.onRpc(fn, args);
      }
      return { data: null, error: null };
    },
    from: (table: string) => {
      const filters: Array<{ col: string; val: unknown }> = [];
      let inFilter: { col: string; vals: unknown[] } | null = null;

      const resolveRows = (): Array<Record<string, unknown>> => {
        const rows = options.tables?.[table] ?? [];
        return rows.filter((row) => {
          const eqOk = filters.every((f) => row[f.col] === f.val);
          const inOk = !inFilter || inFilter.vals.includes(row[inFilter.col]);
          return eqOk && inOk;
        });
      };

      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: (col: string, val: unknown) => {
          filters.push({ col, val });
          return chain;
        },
        in: (col: string, vals: unknown[]) => {
          inFilter = { col, vals };
          return chain;
        },
        order: () => chain,
        limit: () => chain,
        single: () => {
          const rows = resolveRows();
          return Promise.resolve({
            data: rows[0] ?? null,
            error: rows.length === 0 ? { code: 'PGRST116', message: 'Not found' } : null,
          });
        },
        maybeSingle: () => {
          const rows = resolveRows();
          return Promise.resolve({ data: rows[0] ?? null, error: null });
        },
        then: (resolve: (val: unknown) => void) => {
          resolve({ data: resolveRows(), error: null });
        },
      };

      return chain;
    },
  };

  return { client, rpcCalls };
}

async function runHttp(
  mountPath: string,
  router: express.Router,
  method: 'GET' | 'POST' | 'PATCH',
  urlPath: string,
  options?: { body?: unknown; headers?: Record<string, string> }
): Promise<{ status: number; headers: Headers; json: Record<string, unknown> }> {
  const app = express();
  app.use(express.json());
  app.use(mountPath, router);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const addr = server.address();
    assert(addr && typeof addr === 'object');
    const res = await fetch(`http://127.0.0.1:${addr.port}${urlPath}`, {
      method,
      headers: {
        ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options?.headers ?? {}),
      },
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, headers: res.headers, json };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const READY_SHARING: SharingReadiness = {
  enabled: true,
  publicHttpsConfigured: true,
  serviceRoleConfigured: true,
  emailProviderConfigured: true,
  hmacSecretConfigured: true,
  publicShareOrigin: 'https://safestride.example.org',
  blockingReasons: [],
};

// ---------------------------------------------------------------------------
// Scenario 1–3: Personal Safety SOS Consent, Duplicate Lock & Demo Isolation
// ---------------------------------------------------------------------------

test('1-3: Personal Safety SOS requires explicit consent, enforces duplicate lock, and preserves Demo isolation', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const contactId = '33333333-3333-4333-8333-333333333333';

  // Capabilities advertise contactVerificationImplemented === true
  const capsRes = await runHttp(
    '/api/sos',
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, createMockSupabase({}).client),
    }),
    'GET',
    '/api/sos/capabilities'
  );
  assert.equal(capsRes.status, 200);
  assert.equal(
    (capsRes.json.notifications as { contactVerificationImplemented: boolean })
      .contactVerificationImplemented,
    true
  );

  // Scenario 1: Missing consent rejected with 400 CONSENT_REQUIRED
  const unconsented = await runHttp(
    '/api/sos',
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, createMockSupabase({}).client),
    }),
    'POST',
    '/api/sos/personal-safety/trigger',
    { body: { consent_granted: false } }
  );
  assert.equal(unconsented.status, 400);
  assert.equal(unconsented.json.code, 'CONSENT_REQUIRED');

  // Scenario 2: Duplicate active SOS blocked with 409
  const duplicateMock = createMockSupabase({
    onRpc: () => ({
      data: null,
      error: { code: '23505', message: 'ACTIVE_SOS_EXISTS' },
    }),
  });
  const dupRes = await runHttp(
    '/api/sos',
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, duplicateMock.client),
    }),
    'POST',
    '/api/sos/personal-safety/trigger',
    { body: { consent_granted: true, location_authorized: true } }
  );
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.json.code, 'ACTIVE_SOS_EXISTS');

  // Scenario 3: Demo Mode route strictly uses fn_trigger_demo_sos & blocks GPS
  const demoMock = createMockSupabase({
    tables: {
      sos_events: [
        {
          id: eventId,
          user_id: userId,
          is_demo_mode: true,
          coarse_area_label: 'Demo Mode - Omitted',
          status: 'active',
          triggered_at: '2026-12-10T10:00:00Z',
          resolved_at: null,
          updated_at: '2026-12-10T10:00:00Z',
        },
      ],
      sos_notifications: [],
      emergency_contacts: [{ id: contactId, user_id: userId, is_active: true }],
    },
    onRpc: (fn) => {
      assert.equal(fn, 'fn_trigger_demo_sos');
      return { data: [{ sos_event_id: eventId }], error: null };
    },
  });
  const demoBlockedGps = await runHttp(
    '/api/sos',
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, demoMock.client),
    }),
    'POST',
    '/api/sos/trigger',
    { body: { latitude: 52.52 } }
  );
  assert.equal(demoBlockedGps.status, 403);
});

// ---------------------------------------------------------------------------
// Scenario 4–6: Notification Consent Gate, Atomic Reservation & Confirmation
// ---------------------------------------------------------------------------

test('4-6: Notification dispatch skips unverified contacts, atomically reserves pending before send, and confirms delivery separately', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const unverifiedContactId = '33333333-3333-4333-8333-333333333333';
  const verifiedContactId = '44444444-4444-4444-8444-444444444444';

  // Scenario 4a: Unverified contact without recipient consent records 'skipped' without invoking provider
  let sendCalledForUnverified = false;
  const mockConfiguredProvider: NotificationProvider = {
    channel: 'email',
    providerName: 'resend',
    isConfigured: () => true,
    send: async () => {
      sendCalledForUnverified = true;
      return {
        ok: true,
        configured: true,
        providerName: 'resend',
        channel: 'email',
        deliveryStatus: 'provider_accepted',
        providerMessageId: 'msg_should_not_run',
        attemptsUsed: 1,
        errorCode: null,
        errorMessage: null,
      };
    },
  };
  const skippedRecordedNotifs: Array<Record<string, unknown>> = [];
  const ownerUnverifiedMock = createMockSupabase({
    tables: {
      emergency_contacts: [
        {
          id: unverifiedContactId,
          user_id: userId,
          contact_name: 'Unverified Contact',
          relationship: 'Friend',
          priority_order: 1,
          email: 'unverified@example.org',
          is_active: true,
          recipient_consent_granted: false,
          recipient_verified_at: null,
        },
      ],
      sos_events: [
        {
          id: eventId,
          user_id: userId,
          is_demo_mode: false,
          safety_mode: 'personal_safety',
          consent_granted: true,
          coarse_area_label: 'Personal Safety - Live Tracking Authorized',
          status: 'active',
          triggered_at: '2026-12-10T10:00:00Z',
          resolved_at: null,
          updated_at: '2026-12-10T10:00:00Z',
        },
      ],
      sos_notifications: [],
    },
    onRpc: () => ({
      data: [{ sos_event_id: eventId, triggered_at: '2026-12-10T10:00:00Z', safety_mode: 'personal_safety', coarse_area_label: 'Personal Safety - Live Tracking Authorized' }],
      error: null,
    }),
  });
  const serviceSkippedMock = createMockSupabase({
    onRpc: (fn, args) => {
      if (fn === 'fn_record_personal_safety_notification') {
        skippedRecordedNotifs.push(args);
      }
      return { data: [{ notification_id: 'notif-skip-1', delivery_status: args.p_delivery_status }], error: null };
    },
  });

  const skippedTrigger = await runHttp(
    '/api/sos',
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, ownerUnverifiedMock.client),
      getEmailProvider: () => mockConfiguredProvider,
      getServiceSupabase: () => serviceSkippedMock.client as never,
    }),
    'POST',
    '/api/sos/personal-safety/trigger',
    { body: { consent_granted: true, location_authorized: true } }
  );
  assert.equal(skippedTrigger.status, 201);
  assert.equal(sendCalledForUnverified, false);
  assert.equal(skippedRecordedNotifs[0].p_delivery_status, 'skipped');
  assert.equal(skippedRecordedNotifs[0].p_error_code, 'CONTACT_CONSENT_VERIFICATION_REQUIRED');

  // Scenario 4b: Verified contact + unconfigured Resend provider -> explicit warning & status 'failed'
  const unconfiguredEmail = new ResendEmailProvider({ configOverride: null });
  const recordedNotifs: Array<Record<string, unknown>> = [];
  const ownerMock = createMockSupabase({
    tables: {
      emergency_contacts: [
        {
          id: verifiedContactId,
          user_id: userId,
          contact_name: 'Elena',
          relationship: 'Sister',
          priority_order: 1,
          email: 'elena@example.org',
          is_active: true,
          recipient_consent_granted: true,
          recipient_verified_at: '2026-12-10T09:00:00Z',
        },
      ],
      sos_events: [
        {
          id: eventId,
          user_id: userId,
          is_demo_mode: false,
          safety_mode: 'personal_safety',
          consent_granted: true,
          coarse_area_label: 'Personal Safety - Live Tracking Authorized',
          status: 'active',
          triggered_at: '2026-12-10T10:00:00Z',
          resolved_at: null,
          updated_at: '2026-12-10T10:00:00Z',
        },
      ],
      sos_notifications: [],
    },
    onRpc: () => ({
      data: [{ sos_event_id: eventId, triggered_at: '2026-12-10T10:00:00Z', safety_mode: 'personal_safety', coarse_area_label: 'Personal Safety - Live Tracking Authorized' }],
      error: null,
    }),
  });
  const serviceMock = createMockSupabase({
    onRpc: (fn, args) => {
      if (fn === 'fn_record_personal_safety_notification') {
        recordedNotifs.push(args);
      }
      return { data: [{ notification_id: 'notif-1', delivery_status: args.p_delivery_status }], error: null };
    },
  });

  const unconfiguredTrigger = await runHttp(
    '/api/sos',
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, ownerMock.client),
      getEmailProvider: () => unconfiguredEmail,
      getServiceSupabase: () => serviceMock.client as never,
    }),
    'POST',
    '/api/sos/personal-safety/trigger',
    { body: { consent_granted: true, location_authorized: true } }
  );
  assert.equal(unconfiguredTrigger.status, 201);
  assert.equal(unconfiguredTrigger.json.emailConfigured, false);
  assert.match(String(unconfiguredTrigger.json.warning), /not configured/i);
  assert.equal(recordedNotifs[0].p_delivery_status, 'failed');
  assert.equal(recordedNotifs[0].p_error_code, 'EMAIL_PROVIDER_NOT_CONFIGURED');

  // Scenario 4c: Atomic reservation BEFORE external provider call + DB idempotency key + separate delivery confirmation
  const timeline: string[] = [];
  const atomicProvider: NotificationProvider = {
    channel: 'email',
    providerName: 'resend',
    isConfigured: () => true,
    send: async (input) => {
      timeline.push(`send:${input.idempotencyKey}`);
      return {
        ok: true,
        configured: true,
        providerName: 'resend',
        channel: 'email',
        deliveryStatus: 'provider_accepted',
        providerMessageId: 'msg_atomic_999',
        attemptsUsed: 1,
        errorCode: null,
        errorMessage: null,
      };
    },
  };
  const atomicServiceMock = createMockSupabase({
    onRpc: (fn, args) => {
      timeline.push(fn);
      if (fn === 'fn_reserve_personal_safety_notification_attempt') {
        return {
          data: [
            {
              notification_id: 'notif-atomic-1',
              delivery_status: 'pending',
              attempt_count: 1,
              reserved: true,
              duplicate_prevented: false,
              idempotency_key: 'db_idemp_sos_attempt_1',
            },
          ],
          error: null,
        };
      }
      if (fn === 'fn_record_personal_safety_notification') {
        assert.equal(args.p_delivery_status, 'provider_accepted');
        return {
          data: [{ notification_id: 'notif-atomic-1', delivery_status: 'provider_accepted', attempt_count: 1, duplicate_prevented: false }],
          error: null,
        };
      }
      if (fn === 'fn_confirm_personal_safety_notification_delivery') {
        return {
          data: [
            {
              notification_id: 'notif-atomic-1',
              delivery_status: 'delivered',
              confirmed_at: '2026-12-10T10:05:00Z',
              updated: true,
            },
          ],
          error: null,
        };
      }
      return { data: null, error: null };
    },
  });

  const atomicTrigger = await runHttp(
    '/api/sos',
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, ownerMock.client),
      getEmailProvider: () => atomicProvider,
      getServiceSupabase: () => atomicServiceMock.client as never,
    }),
    'POST',
    '/api/sos/personal-safety/trigger',
    { body: { consent_granted: true, location_authorized: true } }
  );
  assert.equal(atomicTrigger.status, 201);
  assert.deepEqual(timeline, [
    'fn_reserve_personal_safety_notification_attempt',
    'send:db_idemp_sos_attempt_1',
    'fn_record_personal_safety_notification',
  ]);

  const confirmed = await confirmPersonalSafetyNotificationDelivery({
    serviceSupabase: atomicServiceMock.client as never,
    providerName: 'resend',
    providerMessageId: 'msg_atomic_999',
  });
  assert.equal(confirmed.ok, true);
  if (confirmed.ok) {
    assert.equal(confirmed.deliveryStatus, 'delivered');
    assert.equal(confirmed.updated, true);
  }

  // Scenario 5 & 6: Configured Resend succeeds with 'provider_accepted' and retries 503 up to 2 attempts max
  let attempts = 0;
  const retryingProvider = new ResendEmailProvider({
    configOverride: { apiKey: 're_live_mock_123456', fromEmail: 'alerts@safestride.example.org' },
    fetchImpl: async () => {
      attempts += 1;
      return new Response(JSON.stringify({ message: 'Transient outage' }), { status: 503 });
    },
  });
  const failedRetry = await retryingProvider.send({
    recipientAddress: 'elena@example.org',
    recipientName: 'Elena',
    subject: 'Test',
    textBody: 'Body',
    idempotencyKey: 'k1',
  });
  assert.equal(attempts, 2);
  assert.equal(failedRetry.ok, false);
  assert.equal(failedRetry.deliveryStatus, 'failed');

  const okProvider = new ResendEmailProvider({
    configOverride: { apiKey: 're_live_mock_123456', fromEmail: 'alerts@safestride.example.org' },
    fetchImpl: async (_url, init) => {
      const hdrs = init?.headers as Record<string, string>;
      assert.equal(hdrs['Idempotency-Key'], 'k2');
      return new Response(JSON.stringify({ id: 'msg_resend_123' }), { status: 200 });
    },
  });
  const okSend = await okProvider.send({
    recipientAddress: 'elena@example.org',
    recipientName: 'Elena',
    subject: 'Alert',
    textBody: 'Body',
    idempotencyKey: 'k2',
  });
  assert.equal(okSend.ok, true);
  assert.equal(okSend.deliveryStatus, 'provider_accepted');
  assert.equal(okSend.providerMessageId, 'msg_resend_123');
});

// ---------------------------------------------------------------------------
// Scenario 7–11: Location Tracking Consent, WGS84 Bounds, Dedup & Stop Cascade
// ---------------------------------------------------------------------------

test('7-11: Tracking sessions require consent, validate coordinates, deduplicate updates, reject expired/closed, and stop cleanly', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const sessionId = '66666666-6666-4666-8666-666666666666';

  // Scenario 7: Consent mandatory
  const noConsent = await runHttp(
    '/api/tracking',
    createTrackingRouter({
      authMiddleware: makeAuthMiddleware(userId, createMockSupabase({}).client),
    }),
    'POST',
    '/api/tracking/sessions',
    { body: { consent_granted: false } }
  );
  assert.equal(noConsent.status, 400);
  assert.equal(noConsent.json.code, 'CONSENT_REQUIRED');

  const startMock = createMockSupabase({
    onRpc: (fn, args) => {
      assert.equal(fn, 'fn_start_location_tracking_session');
      assert.equal(args.p_consent_granted, true);
      return {
        data: [
          {
            session_id: sessionId,
            user_id: userId,
            sos_event_id: null,
            status: 'active',
            consent_timestamp: '2026-12-10T10:00:00Z',
            started_at: '2026-12-10T10:00:00Z',
            expires_at: '2026-12-10T11:00:00Z',
          },
        ],
        error: null,
      };
    },
  });
  const started = await runHttp(
    '/api/tracking',
    createTrackingRouter({
      authMiddleware: makeAuthMiddleware(userId, startMock.client),
    }),
    'POST',
    '/api/tracking/sessions',
    { body: { consent_granted: true, duration_minutes: 60 } }
  );
  assert.equal(started.status, 201);

  // Scenario 8: Out-of-bounds WGS84 rejected
  const badLat = await runHttp(
    '/api/tracking',
    createTrackingRouter({
      authMiddleware: makeAuthMiddleware(userId, createMockSupabase({}).client),
    }),
    'POST',
    '/api/tracking/updates',
    {
      body: {
        tracking_session_id: sessionId,
        client_event_id: 'loc_1234',
        latitude: 95.1,
        longitude: 13.4,
        accuracy_meters: 12,
      },
    }
  );
  assert.equal(badLat.status, 400);

  // Scenario 9: Duplicate client_event_id returns 200 duplicate_ignored
  const dupUpdate = await runHttp(
    '/api/tracking',
    createTrackingRouter({
      authMiddleware: makeAuthMiddleware(
        userId,
        createMockSupabase({
          onRpc: () => ({
            data: [{ location_update_id: 'u1', duplicate_ignored: true }],
            error: null,
          }),
        }).client
      ),
    }),
    'POST',
    '/api/tracking/updates',
    {
      body: {
        tracking_session_id: sessionId,
        client_event_id: 'loc_dup_1',
        latitude: 52.52,
        longitude: 13.405,
        accuracy_meters: 14,
      },
    }
  );
  assert.equal(dupUpdate.status, 200);
  assert.equal((dupUpdate.json.update as { duplicate_ignored: boolean }).duplicate_ignored, true);

  // Scenario 10: Stopped/expired session rejects update with 409
  const expiredUpdate = await runHttp(
    '/api/tracking',
    createTrackingRouter({
      authMiddleware: makeAuthMiddleware(
        userId,
        createMockSupabase({
          onRpc: () => ({
            data: null,
            error: { code: '23514', message: 'TRACKING_SESSION_EXPIRED' },
          }),
        }).client
      ),
    }),
    'POST',
    '/api/tracking/updates',
    {
      body: {
        tracking_session_id: sessionId,
        client_event_id: 'loc_exp_1',
        latitude: 52.52,
        longitude: 13.405,
        accuracy_meters: 14,
      },
    }
  );
  assert.equal(expiredUpdate.status, 409);
  assert.equal(expiredUpdate.json.code, 'TRACKING_SESSION_EXPIRED');

  // Scenario 11: Stop tracking session returns cascade summary
  const stopped = await runHttp(
    '/api/tracking',
    createTrackingRouter({
      authMiddleware: makeAuthMiddleware(
        userId,
        createMockSupabase({
          onRpc: (fn) => {
            assert.equal(fn, 'fn_stop_location_tracking_session');
            return { data: [{ session_id: sessionId, status: 'resolved', tokens_revoked: 1 }], error: null };
          },
        }).client
      ),
    }),
    'POST',
    `/api/tracking/sessions/${sessionId}/stop`,
    { body: { status: 'resolved' } }
  );
  assert.equal(stopped.status, 200);
});

// ---------------------------------------------------------------------------
// Scenario 12–18: HMAC Secret Gating, Contact Consent, Single-Use OTP & Separate Cookie Session
// ---------------------------------------------------------------------------

test('12-18: Sharing enforces HMAC readiness, contact consent, keyed-HMAC OTP, HttpOnly cookie session binding, and link-only blocking', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const sessionId = '66666666-6666-4666-8666-666666666666';
  const contactId = '33333333-3333-4333-8333-333333333333';
  const unverifiedContactId = '55555555-5555-4555-8555-555555555555';

  // Scenario 12 & 13: Localhost/HTTP or missing HMAC secret disables real sharing cleanly
  const localReadiness = evaluateSharingReadiness({
    publicAppUrl: 'http://localhost:3000',
    serviceRoleConfigured: true,
    emailConfigured: true,
    hmacSecretConfigured: true,
  });
  assert.equal(localReadiness.enabled, false);
  assert.equal(localReadiness.publicHttpsConfigured, false);

  const missingHmacReadiness = evaluateSharingReadiness({
    publicAppUrl: 'https://safestride.example.org',
    serviceRoleConfigured: true,
    emailConfigured: true,
    hmacSecretConfigured: false,
  });
  assert.equal(missingHmacReadiness.enabled, false);
  assert.equal(missingHmacReadiness.hmacSecretConfigured, false);

  const disabledRes = await runHttp(
    '/api/sharing',
    createSharingRouter({
      authMiddleware: makeAuthMiddleware(userId, createMockSupabase({}).client),
      getReadiness: () => missingHmacReadiness,
      getHmacSecret: () => undefined,
    }),
    'POST',
    '/api/sharing/issue',
    { body: { tracking_session_id: sessionId, emergency_contact_id: contactId } }
  );
  assert.equal(disabledRes.status, 503);
  assert.equal(disabledRes.json.code, 'REAL_SHARING_DISABLED');

  // Unconsented / unverified contact blocked from live sharing with 403
  const unconsentedOwnerMock = createMockSupabase({
    tables: {
      emergency_contacts: [
        {
          id: unverifiedContactId,
          user_id: userId,
          contact_name: 'Pending Consent',
          relationship: 'Friend',
          email: 'pending@example.org',
          is_active: true,
          recipient_consent_granted: false,
          recipient_verified_at: null,
        },
      ],
    },
  });
  const unconsentedIssueRes = await runHttp(
    '/api/sharing',
    createSharingRouter({
      authMiddleware: makeAuthMiddleware(userId, unconsentedOwnerMock.client),
      getServiceSupabase: () => createMockSupabase({}).client as never,
      getEmailProvider: () => ({
        channel: 'email',
        providerName: 'resend',
        isConfigured: () => true,
        send: async () => {
          throw new Error('Must not send for unverified contact');
        },
      }),
      getReadiness: () => READY_SHARING,
      getHmacSecret: () => TEST_HMAC_SECRET,
    }),
    'POST',
    '/api/sharing/issue',
    { body: { tracking_session_id: sessionId, emergency_contact_id: unverifiedContactId } }
  );
  assert.equal(unconsentedIssueRes.status, 403);
  assert.equal(unconsentedIssueRes.json.code, 'CONTACT_CONSENT_VERIFICATION_REQUIRED');

  // Scenario 14: Issuance passes keyed HMAC OTP hash only to DB & revokes if email delivery fails
  let capturedIssueArgs: Record<string, unknown> = {};
  let capturedOtpPlaintext = '';
  let revokedTokenId: string | null = null;
  const ownerMock = createMockSupabase({
    tables: {
      emergency_contacts: [
        {
          id: contactId,
          user_id: userId,
          contact_name: 'Trusted Friend',
          relationship: 'Friend',
          email: 'friend@example.org',
          is_active: true,
          recipient_consent_granted: true,
          recipient_verified_at: '2026-12-10T09:00:00Z',
        },
      ],
    },
    onRpc: (fn, args) => {
      if (fn === 'fn_revoke_location_sharing_token') {
        revokedTokenId = String(args.p_token_id);
      }
      return { data: [{ token_id: 'tok-fail-1', status: 'revoked' }], error: null };
    },
  });
  const serviceMockFailEmail = createMockSupabase({
    onRpc: (fn, args) => {
      if (fn === 'fn_issue_verified_location_share') {
        capturedIssueArgs = args;
        return {
          data: [
            {
              token_id: 'tok-fail-1',
              verification_id: 'ver-1',
              tracking_session_id: sessionId,
              emergency_contact_id: contactId,
              token_expires_at: '2026-12-10T12:00:00Z',
              otp_expires_at: '2026-12-10T10:30:00Z',
            },
          ],
          error: null,
        };
      }
      return { data: null, error: null };
    },
  });
  const failingProvider: NotificationProvider = {
    channel: 'email',
    providerName: 'mock-fail',
    isConfigured: () => true,
    send: async (input) => {
      const m = input.textBody.match(/Single-use verification code:\s*(\d{6})/);
      capturedOtpPlaintext = m ? m[1] : '';
      return {
        ok: false,
        configured: true,
        providerName: 'mock-fail',
        channel: 'email',
        deliveryStatus: 'failed',
        providerMessageId: null,
        attemptsUsed: 1,
        errorCode: 'SEND_ERR',
        errorMessage: 'Delivery bounced',
      };
    },
  };

  const failEmailRes = await runHttp(
    '/api/sharing',
    createSharingRouter({
      authMiddleware: makeAuthMiddleware(userId, ownerMock.client),
      getServiceSupabase: () => serviceMockFailEmail.client as never,
      getEmailProvider: () => failingProvider,
      getReadiness: () => READY_SHARING,
      getHmacSecret: () => TEST_HMAC_SECRET,
    }),
    'POST',
    '/api/sharing/issue',
    { body: { tracking_session_id: sessionId, emergency_contact_id: contactId } }
  );
  assert.equal(failEmailRes.status, 502);
  assert.equal(revokedTokenId, 'tok-fail-1');
  assert.match(String(capturedIssueArgs.p_token_hash), /^[0-9a-f]{64}$/);
  assert.match(capturedOtpPlaintext, /^\d{6}$/);
  assert.equal(
    capturedIssueArgs.p_otp_hash,
    hmacOtpHex(capturedOtpPlaintext, String(capturedIssueArgs.p_token_hash), TEST_HMAC_SECRET)
  );
  assert.notEqual(capturedIssueArgs.p_otp_hash, sha256Hex(capturedOtpPlaintext));
  assert.equal(
    capturedIssueArgs.p_contact_channel_hash,
    sha256Hex('friend@example.org')
  );

  let directEmail = '';
  let directActivation: Record<string, unknown> = {};
  const directIssueMock = createMockSupabase({ onRpc: (fn, args) => {
    if (fn === 'fn_issue_verified_location_share') return { data: [{ token_id: 'direct-test', tracking_session_id: sessionId, emergency_contact_id: contactId, token_expires_at: new Date(Date.now() + 3600000).toISOString() }], error: null };
    if (fn === 'fn_verify_location_share_otp') { directActivation = args; return { data: [{ verified: true }], error: null }; }
    return { data: null, error: null };
  }});
  const directIssue = await runHttp('/api/sharing', createSharingRouter({
    authMiddleware: makeAuthMiddleware(userId, ownerMock.client),
    getServiceSupabase: () => directIssueMock.client as never,
    getReadiness: () => READY_SHARING,
    getHmacSecret: () => TEST_HMAC_SECRET,
    getEmailProvider: () => ({ ...failingProvider, send: async input => {
      directEmail = input.textBody;
      return { ...(await failingProvider.send(input)), ok: true, deliveryStatus: 'provider_accepted' as const };
    } }),
  }), 'POST', '/api/sharing/issue-link', { body: { tracking_session_id: sessionId, emergency_contact_id: contactId } });
  assert.equal(directIssue.status, 201);
  assert.equal((directIssue.json.share as { status: string }).status, 'active');
  assert.doesNotMatch(directEmail, /verification code/i);
  const directRaw = new URL(directEmail.match(/https:\/\/[^\s]+/)![0]).searchParams.get('share')!;
  assert.equal(directActivation.p_recipient_session_hash, hmacRecipientSessionHex(`direct-link:${directRaw}`, sha256Hex(directRaw), TEST_HMAC_SECRET));

  // Scenario 15, 16, 17, 18: Keyed HMAC OTP verification, HttpOnly SameSite=None Partitioned cookie,
  // link-only already_claimed protection, single-use replay rejection, minimal polling & revocation
  const rawToken = 'safestride_high_entropy_test_token_1234567890';
  const tokenHash = sha256Hex(rawToken);
  const validOtp = '482910';
  const expectedOtpHmac = hmacOtpHex(validOtp, tokenHash, TEST_HMAC_SECRET);
  const futureExp = new Date(Date.now() + 3600_000).toISOString();
  let otpVerifiedOnce = false;
  let storedSessionHash: string | null = null;
  let shareStopped = false;

  const verifRowsState: Array<Record<string, unknown>> = [
    {
      sharing_token_id: 'tok-ok-1',
      status: 'pending',
      verified_at: null,
      expires_at: futureExp,
      recipient_session_hash: null,
      created_at: new Date().toISOString(),
    },
  ];
  const tokenRowsState: Array<Record<string, unknown>> = [
    {
      id: 'tok-ok-1',
      token_hash: tokenHash,
      tracking_session_id: sessionId,
      emergency_contact_id: contactId,
      user_id: userId,
      status: 'pending',
      expires_at: futureExp,
      revoked_at: null,
    },
  ];

  const verifyServiceMock = createMockSupabase({
    tables: {
      location_sharing_tokens: tokenRowsState,
      location_tracking_sessions: [
        {
          id: sessionId,
          user_id: userId,
          status: 'active',
          consent_granted: true,
          ended_at: null,
          expires_at: futureExp,
          sos_event_id: null,
        },
      ],
      location_share_verifications: verifRowsState,
      emergency_contacts: [
        {
          id: contactId,
          user_id: userId,
          email: 'friend@example.org',
          is_active: true,
          recipient_consent_granted: true,
          recipient_verified_at: '2026-12-10T09:00:00Z',
        },
      ],
    },
    onRpc: (fn, args) => {
      if (fn === 'fn_verify_location_share_otp') {
        if (otpVerifiedOnce) {
          return {
            data: [{ verified: false, reason_code: 'OTP_ALREADY_CONSUMED', attempts_remaining: 0 }],
            error: null,
          };
        }
        if (args.p_otp_hash !== expectedOtpHmac) {
          return {
            data: [{ verified: false, reason_code: 'OTP_MISMATCH', attempts_remaining: 4 }],
            error: null,
          };
        }
        assert.match(String(args.p_recipient_session_hash), /^[0-9a-f]{64}$/);
        otpVerifiedOnce = true;
        storedSessionHash = String(args.p_recipient_session_hash);
        verifRowsState[0].status = 'verified';
        verifRowsState[0].verified_at = new Date().toISOString();
        verifRowsState[0].recipient_session_hash = storedSessionHash;
        tokenRowsState[0].status = 'active';
        return {
          data: [
            {
              verified: true,
              reason_code: 'VERIFIED',
              tracking_session_id: sessionId,
              token_expires_at: futureExp,
              attempts_remaining: 5,
            },
          ],
          error: null,
        };
      }
      if (fn === 'fn_get_authorized_shared_location') {
        if (
          shareStopped ||
          !storedSessionHash ||
          args.p_recipient_session_hash !== storedSessionHash
        ) {
          return { data: [], error: null };
        }
        return {
          data: [
            {
              tracking_session_id: sessionId,
              latitude: 52.52,
              longitude: 13.405,
              accuracy_meters: 15,
              recorded_at: '2026-12-10T10:15:00Z',
              received_at: '2026-12-10T10:15:01Z',
              session_expires_at: futureExp,
              token_expires_at: futureExp,
            },
          ],
          error: null,
        };
      }
      return { data: null, error: null };
    },
  });

  const sharingRouter = createSharingRouter({
    authMiddleware: makeAuthMiddleware(userId, ownerMock.client),
    getServiceSupabase: () => verifyServiceMock.client as never,
    getReadiness: () => READY_SHARING,
    getHmacSecret: () => TEST_HMAC_SECRET,
  });

  // Pre-verification status shows verification_required
  const preStatusRes = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/status', {
    headers: { 'x-safestride-share-token': rawToken },
  });
  assert.equal(preStatusRes.status, 200);
  assert.equal(preStatusRes.json.status, 'verification_required');

  // Wrong OTP -> 401
  const wrongOtpRes = await runHttp('/api/sharing', sharingRouter, 'POST', '/api/sharing/public/verify', {
    headers: { 'x-safestride-share-token': rawToken },
    body: { otp: '000000' },
  });
  assert.equal(wrongOtpRes.status, 401);
  assert.equal(wrongOtpRes.json.code, 'OTP_MISMATCH');

  // Correct OTP -> verified + Set-Cookie (HttpOnly; Secure; SameSite=None; Partitioned) + NO recipientProof in JSON
  const goodOtpRes = await runHttp('/api/sharing', sharingRouter, 'POST', '/api/sharing/public/verify', {
    headers: { 'x-safestride-share-token': rawToken },
    body: { otp: validOtp },
  });
  assert.equal(goodOtpRes.status, 200);
  assert.equal(goodOtpRes.json.verified, true);
  assert.equal(goodOtpRes.json.recipientProof, undefined);
  assert.equal(goodOtpRes.headers.get('referrer-policy'), 'no-referrer');
  const setCookieHeader = goodOtpRes.headers.get('set-cookie') || '';
  assert.match(setCookieHeader, new RegExp(`${RECIPIENT_SESSION_COOKIE_NAME}=`));
  assert.match(setCookieHeader, /HttpOnly/i);
  assert.match(setCookieHeader, /Secure/i);
  assert.match(setCookieHeader, /SameSite=None/i);
  assert.match(setCookieHeader, /Partitioned/i);
  assert.match(setCookieHeader, /Path=\/api\/sharing\/public/);
  const cookiePair = setCookieHeader.split(';')[0];

  // Replay same single-use OTP -> 403 OTP_ALREADY_CONSUMED
  const replayOtpRes = await runHttp('/api/sharing', sharingRouter, 'POST', '/api/sharing/public/verify', {
    headers: { 'x-safestride-share-token': rawToken },
    body: { otp: validOtp },
  });
  assert.equal(replayOtpRes.status, 403);
  assert.equal(replayOtpRes.json.code, 'OTP_ALREADY_CONSUMED');

  // Link-only /status WITHOUT cookie after share is verified -> 403 SHARE_ALREADY_CLAIMED
  const linkOnlyStatus = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/status', {
    headers: { 'x-safestride-share-token': rawToken },
  });
  assert.equal(linkOnlyStatus.status, 403);
  assert.equal(linkOnlyStatus.json.code, 'SHARE_ALREADY_CLAIMED');

  // Authorized /status WITH valid cookie -> 200 verified
  const authedStatus = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/status', {
    headers: {
      'x-safestride-share-token': rawToken,
      Cookie: cookiePair,
    },
  });
  assert.equal(authedStatus.status, 200);
  assert.equal(authedStatus.json.status, 'verified');

  // Link-only /location WITHOUT cookie -> 401
  const noCookiePoll = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/location', {
    headers: { 'x-safestride-share-token': rawToken },
  });
  assert.equal(noCookiePoll.status, 401);
  assert.equal(noCookiePoll.json.code, 'RECIPIENT_VERIFICATION_REQUIRED');

  // Tampered cookie -> 401 INVALID_RECIPIENT_SESSION
  const tamperedPoll = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/location', {
    headers: {
      'x-safestride-share-token': rawToken,
      Cookie: `${RECIPIENT_SESSION_COOKIE_NAME}=fake.9999999999999.invalidsig`,
    },
  });
  assert.equal(tamperedPoll.status, 401);
  assert.equal(tamperedPoll.json.code, 'INVALID_RECIPIENT_SESSION');

  // Authorized polling WITH valid cookie returns only minimal location object (zero user PII)
  const pollRes = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/location', {
    headers: {
      'x-safestride-share-token': rawToken,
      Cookie: cookiePair,
    },
  });
  assert.equal(pollRes.status, 200);
  const loc = pollRes.json.location as Record<string, unknown>;
  assert.equal(loc.latitude, 52.52);
  assert.equal(loc.user_id, undefined);
  assert.equal(loc.email, undefined);

  // Contact change / revocation -> 404 SHARE_STOPPED_OR_UNAVAILABLE + Max-Age=0 cookie clear
  shareStopped = true;
  const revokedPoll = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/location', {
    headers: {
      'x-safestride-share-token': rawToken,
      Cookie: cookiePair,
    },
  });
  assert.equal(revokedPoll.status, 404);
  assert.equal(revokedPoll.json.code, 'SHARE_STOPPED_OR_UNAVAILABLE');
  assert.match(revokedPoll.headers.get('set-cookie') || '', /Max-Age=0/);

  // New direct links do not require a cookie or typed OTP; old links still do.
  shareStopped = false;
  storedSessionHash = hmacRecipientSessionHex(`direct-link:${rawToken}`, tokenHash, TEST_HMAC_SECRET);
  verifRowsState[0].recipient_session_hash = storedSessionHash;
  const directHeaders = { 'x-safestride-share-token': rawToken };
  const directStatus = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/status', { headers: directHeaders });
  assert.equal(directStatus.status, 200);
  assert.equal(directStatus.json.status, 'verified');
  const directLocation = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/location', { headers: directHeaders });
  assert.equal(directLocation.status, 200);
  shareStopped = true;
  const stoppedDirect = await runHttp('/api/sharing', sharingRouter, 'GET', '/api/sharing/public/location', { headers: directHeaders });
  assert.equal(stoppedDirect.status, 404);

});

// ---------------------------------------------------------------------------
// Scenario 19–22: Haversine, Nearby Services Fallback, Streaming API, SSR Checks
// ---------------------------------------------------------------------------

test('19-20: Haversine calculation & Nearby Safety Services handle Overpass success, outage fallback, and confidential shelter protection', async () => {
  assert.equal(isValidWgs84Coordinate(52.52, 13.405), true);
  assert.equal(isValidWgs84Coordinate(Number.NaN, 13.4), false);

  const distKm = calculateHaversineKm(52.5219, 13.4132, 52.5096, 13.3761);
  assert.ok(distKm > 2.5 && distKm < 3.2, `Expected ~2.85 km, got ${distKm}`);

  const overpassSuccess = await lookupNearbySafetyServices({
    latitude: 52.52,
    longitude: 13.405,
    radiusKm: 3,
    categories: ['police', 'womens_support'],
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          elements: [
            {
              id: 9001,
              lat: 52.522,
              lon: 13.409,
              tags: {
                amenity: 'police',
                name: 'Polizeiabschnitt Mitte',
                'addr:street': 'Keibelstraße',
                'addr:housenumber': '36',
              },
            },
          ],
        }),
        { status: 200 }
      ),
  });
  assert.equal(overpassSuccess.osmStatus, 'ok');
  assert.ok(overpassSuccess.services.some((s) => s.name === 'Polizeiabschnitt Mitte'));
  const shelters = overpassSuccess.services.filter((s) => s.category === 'womens_support');
  assert.ok(shelters.length >= 1);
  assert.ok(shelters.every((s) => s.latitude === null && s.longitude === null));
  assert.ok(
    shelters
      .filter((s) => s.addressLabel.toLowerCase().includes('shelter'))
      .every((s) => s.addressConfidential === true)
  );

  const overpassRouter = createSafetyServicesRouter({
    authMiddleware: makeAuthMiddleware('u1', createMockSupabase({}).client),
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  const outageRes = await runHttp(
    '/api/safety-services',
    overpassRouter,
    'GET',
    '/api/safety-services/nearby?lat=52.52&lng=13.405&radiusKm=3'
  );
  assert.equal(outageRes.status, 200);
  assert.equal(outageRes.json.osmStatus, 'unavailable');
  const services = outageRes.json.services as Array<{ sourceType: string }>;
  assert.ok(services.every((s) => s.sourceType === 'verified_safestride_directory'));
});

test('21: Authenticated streaming summary reads synthetic-only metrics artifact safely', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-stream-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'latest_metrics.json'),
      JSON.stringify({
        is_synthetic: true,
        generated_at: '2026-12-10T10:30:00Z',
        source_batch_count: 2,
        total_events_processed: 16,
        valid_event_count: 8,
        rejected_event_count: 8,
        duplicate_dropped_count: 2,
        rejection_reasons: { DUPLICATE_EVENT: 2, INVALID_LATITUDE: 2 },
        windowed_aggregates: [
          {
            window_start: '2026-12-10T10:29:00Z',
            window_end: '2026-12-10T10:30:00Z',
            event_type: 'location_update',
            valid_event_count: 6,
            avg_accuracy_meters: 15.2,
            max_accuracy_meters: 22.0,
          },
        ],
        rejected_samples: [],
      })
    );

    const streamRes = await runHttp(
      '/api/streaming',
      createStreamingRouter({
        authMiddleware: makeAuthMiddleware('u1', createMockSupabase({}).client),
        outputDirOverride: tmpDir,
      }),
      'GET',
      '/api/streaming/summary'
    );
    assert.equal(streamRes.status, 200);
    assert.equal(streamRes.json.available, true);
    assert.equal(streamRes.json.isSyntheticOnly, true);
    assert.equal(streamRes.json.validEventCount, 8);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('22: SosPage and RecipientSharePage SSR output expose German emergency call links & preserve plain-language safety controls', () => {
  const mockAuth: AuthContextValue = {
    isConfigured: true,
    configMessage: null,
    session: { access_token: 'mock-jwt', user: { id: 'u-1' } } as never,
    user: { id: 'u-1', email: 'maya@example.com' } as never,
    profile: null,
    authLoading: false,
    profileLoading: false,
    profileError: null,
    sessionExpiredMessage: null,
    passwordRecoveryMode: false,
    clearSessionExpiredMessage: () => {},
    clearPasswordRecoveryMode: () => {},
    signUpWithEmail: async () => ({ ok: true, message: '' }),
    signInWithEmail: async () => ({ ok: true, message: '' }),
    resendConfirmationEmail: async () => ({ ok: true, message: '' }),
    requestPasswordReset: async () => ({ ok: true, message: '' }),
    completePasswordReset: async () => ({ ok: true, message: '' }),
    refreshProfile: async () => {},
    updateProfile: async () => ({ ok: true, message: '' }),
    handleSessionExpired: async () => {},
    signOut: async () => {},
  };

  const sosHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(AuthContext.Provider, { value: mockAuth }, React.createElement(SosPage))
    )
  );
  assert.match(sosHtml, /href="tel:110"/);
  assert.match(sosHtml, /href="tel:112"/);
  assert.match(sosHtml, /href="tel:116016"/);
  assert.match(sosHtml, /Personal Safety SOS/);
  assert.doesNotMatch(sosHtml, /Demonstration Mode/);

  const recipientHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(RecipientSharePage, {
        shareToken: 'tok_abc_123456789012345678901234',
        onExitShareView: () => {},
      })
    )
  );
  assert.match(recipientHtml, /Shared Live Safety Location/);
  assert.match(recipientHtml, /No personal profile, health, or message history/i);
});
