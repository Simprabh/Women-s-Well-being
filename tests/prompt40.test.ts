import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import express, { type RequestHandler } from 'express';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext.js';
import { ThemeProvider } from '../src/context/ThemeContext.js';
import { EmergencyChannelsPanel } from '../src/features/sos/EmergencyChannelsPanel.js';
import { SafeRidePage } from '../src/features/saferide/SafeRidePage.js';
import {
  buildEmergencyCheckInMessage,
  buildSmsUrl,
  buildWhatsAppUrl,
  isSafeExternalMessageHref,
  normalizeInternationalPhone,
} from '../src/lib/emergencyMessaging.js';
import {
  canTransitionBookingStatus,
  canTransitionRideStatus,
  sanitizeSaferideSearch,
  validateBookingRequestInput,
  validateCreateRideInput,
  validateReportInput,
  validateSaferideProfileInput,
} from '../src/server/lib/saferideValidation.js';
import { createSaferideRouter } from '../src/server/routes/saferide.js';
import type { AuthenticatedRequest } from '../src/server/middleware/requireAuth.js';
import type {
  EmergencyContact,
  SafeRideBooking,
  SafeRideOffer,
  SafeRideProfile,
  SafeRideReportRecord,
} from '../src/types/safestride.js';

const ROOT = process.cwd();
const TECHNICAL_JARGON_PATTERN =
  /PostgreSQL|Firestore|Supabase|Row-Level Security|fn_trigger_demo_sos|IT505|HTTP 503|\/api\/|demo_awareness_001|\bDay\s+[1367](?!\s*–)/i;

const SAMPLE_CONTACTS: EmergencyContact[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    user_id: 'user-a',
    contact_name: 'Amara Okafor',
    relationship: 'Sister',
    phone_number: '+49 170 5550199',
    email: 'amara@example.test',
    priority_order: 1,
    is_active: true,
    recipient_consent_granted: true,
    recipient_verified_at: '2026-12-10T10:00:00.000Z',
    verified_channel: 'email',
    created_at: '2026-12-10T10:00:00.000Z',
    updated_at: '2026-12-10T10:00:00.000Z',
  },
];

function createMockAuth(userId: string): AuthContextValue {
  return {
    isConfigured: true,
    configMessage: null,
    session: { access_token: 'mock-jwt', user: { id: userId } } as never,
    user: { id: userId, email: 'test@example.test' } as never,
    profile: {
      id: userId,
      full_name: 'Maya Patel',
      preferred_language: 'en',
      discreet_mode_enabled: false,
      created_at: '2026-12-01T10:00:00.000Z',
      updated_at: '2026-12-01T10:00:00.000Z',
    },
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
}

function renderWithProviders(element: React.ReactElement, userId = 'user-p40'): string {
  return renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        AuthContext.Provider,
        { value: createMockAuth(userId) },
        element
      )
    )
  );
}

async function withServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

/* ============================================================================
 * Task A — WhatsApp & SMS External Messaging Helpers & Isolation
 * ============================================================================ */

test('Prompt 40 Task A: normalizes valid international phone numbers and rejects unsafe/invalid ones', () => {
  const de = normalizeInternationalPhone('+49 170 555-0199');
  assert.equal(de.ok, true);
  if (de.ok) {
    assert.equal(de.e164, '+491705550199');
    assert.equal(de.waDigits, '491705550199');
  }

  const dblZero = normalizeInternationalPhone('0044 (20) 7946 0958');
  assert.equal(dblZero.ok, true);
  if (dblZero.ok) {
    assert.equal(dblZero.e164, '+442079460958');
  }

  // Missing international country code
  assert.equal(normalizeInternationalPhone('0170 5550199').ok, false);
  // Short emergency numbers must use direct tel: dialer
  assert.equal(normalizeInternationalPhone('110').ok, false);
  assert.equal(normalizeInternationalPhone('112').ok, false);
  assert.equal(normalizeInternationalPhone('116 016').ok, false);
  // Injection / invalid characters / leading zero after +
  assert.equal(normalizeInternationalPhone('javascript:alert(1)').ok, false);
  assert.equal(normalizeInternationalPhone('+0123456789').ok, false);
  assert.equal(normalizeInternationalPhone('+49abc123456').ok, false);
  assert.equal(normalizeInternationalPhone('+12345').ok, false);
});

test('Prompt 40 Task A: builds safe URL-encoded WhatsApp and SMS links without private tokens or GPS', () => {
  const msg = buildEmergencyCheckInMessage({
    contactName: 'Amara',
    senderName: 'Maya',
    customNote: 'Walking near main station & library?',
  });

  assert.match(msg, /Hi Amara,/);
  assert.match(msg, /does not include live GPS coordinates or a private tracking link/i);
  assert.equal(/https?:\/\//i.test(msg), false);

  const wa = buildWhatsAppUrl('+49 170 5550199', msg);
  assert.equal(wa.ok, true);
  if (wa.ok) {
    assert.ok(wa.href.startsWith('https://wa.me/491705550199?text='));
    assert.equal(wa.href.includes(' '), false);
    assert.equal(isSafeExternalMessageHref(wa.href), true);
  }

  const smsAndroid = buildSmsUrl('+49 170 5550199', msg, 'android');
  assert.equal(smsAndroid.ok, true);
  if (smsAndroid.ok) {
    assert.ok(smsAndroid.href.startsWith('sms:+491705550199?body='));
    assert.ok(smsAndroid.copyText.includes('To: +491705550199'));
    assert.equal(isSafeExternalMessageHref(smsAndroid.href), true);
  }

  const smsIos = buildSmsUrl('+49 170 5550199', msg, 'ios');
  assert.equal(smsIos.ok, true);
  if (smsIos.ok) {
    assert.ok(smsIos.href.startsWith('sms:+491705550199&body='));
    assert.equal(isSafeExternalMessageHref(smsIos.href), true);
  }

  assert.equal(buildWhatsAppUrl('+49 170 5550199', 'Hi\ud800').ok, true);
  assert.equal(isSafeExternalMessageHref('javascript:alert(1)'), false);
  assert.equal(isSafeExternalMessageHref('https://evil.example/wa.me/491705550199'), false);
  assert.equal(isSafeExternalMessageHref('data:text/html,<script>alert(1)</script>'), false);
});

test('Prompt 40 Task A UI: Demo Mode disables external links and Personal Safety Mode separates all 3 channels cleanly', () => {
  const demoHtml = renderWithProviders(
    React.createElement(EmergencyChannelsPanel, {
      mode: 'demo',
      contacts: SAMPLE_CONTACTS,
      emailConfigured: false,
      sharingReadiness: null,
    })
  );
  assert.match(demoHtml, /External Apps Disabled/i);
  assert.equal(demoHtml.includes('wa.me'), false);
  assert.equal(demoHtml.includes('sms:+'), false);
  assert.equal(TECHNICAL_JARGON_PATTERN.test(demoHtml), false);

  const liveHtml = renderWithProviders(
    React.createElement(EmergencyChannelsPanel, {
      mode: 'personal_safety',
      contacts: SAMPLE_CONTACTS,
      emailConfigured: true,
      sharingReadiness: {
        enabled: true,
        publicHttpsConfigured: true,
        serviceRoleConfigured: true,
        emailProviderConfigured: true,
        hmacSecretConfigured: true,
        publicShareOrigin: 'https://safestride.example.org',
        blockingReasons: [],
      },
    })
  );
  assert.match(liveHtml, /Email/);
  assert.match(liveHtml, /Automatic/);
  assert.match(liveHtml, /WhatsApp/);
  assert.match(liveHtml, /SMS/);
  assert.match(liveHtml, /does <strong>not<\/strong> confirm that a message was delivered/i);
  assert.match(liveHtml, /Copy Message Fallback|Open SMS App/);
  assert.equal(TECHNICAL_JARGON_PATTERN.test(liveHtml), false);
});

/* ============================================================================
 * Task B — SafeRide Validation, State Machine & Atomic API Integration
 * ============================================================================ */

test('Prompt 40 Task B: validates SafeRide profiles, rides, bookings, reports, and transitions', () => {
  assert.equal(
    validateSaferideProfileInput({
      display_name: 'Nadia',
      community_opt_in: true,
      eligibility_self_attested: false,
      guidelines_accepted: true,
    }).ok,
    false
  );
  assert.equal(
    validateSaferideProfileInput({
      display_name: 'Nadia',
      community_opt_in: true,
      eligibility_self_attested: true,
      guidelines_accepted: true,
      vehicle_summary: 'Blue compact',
    }).ok,
    true
  );

  const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const validRide = validateCreateRideInput({
    departure_area: 'Central Station',
    destination_area: 'University Campus',
    departure_date: futureDate,
    departure_time: '09:30',
    seats_total: 2,
  });
  assert.equal(validRide.ok, true);

  // Same departure & destination rejected
  assert.equal(
    validateCreateRideInput({
      departure_area: 'Central Station',
      destination_area: ' central station ',
      departure_date: futureDate,
      departure_time: '09:30',
      seats_total: 2,
    }).ok,
    false
  );

  // Past departure rejected
  assert.equal(
    validateCreateRideInput({
      departure_area: 'Old Town',
      destination_area: 'Campus',
      departure_date: '2020-01-01',
      departure_time: '08:00',
      seats_total: 2,
    }).ok,
    false
  );

  // Seats out of range rejected
  assert.equal(
    validateCreateRideInput({
      departure_area: 'Old Town',
      destination_area: 'Campus',
      departure_date: futureDate,
      departure_time: '09:30',
      seats_total: 9,
    }).ok,
    false
  );

  assert.equal(validateBookingRequestInput({ seats_requested: 0 }).ok, false);
  assert.equal(validateBookingRequestInput({ seats_requested: 5 }).ok, false);
  assert.equal(validateBookingRequestInput({ seats_requested: 1, note: 'Bus bay A' }).ok, true);

  assert.equal(
    validateReportInput({ reason_category: 'bad_reason', details: 'Valid details string' }).ok,
    false
  );
  assert.equal(
    validateReportInput({ reason_category: 'safety_concern', details: 'too short' }).ok,
    false
  );
  assert.equal(
    validateReportInput({
      reason_category: 'privacy_violation',
      details: 'Listing included a private residential address publicly.',
    }).ok,
    true
  );

  assert.equal(sanitizeSaferideSearch('Central_%\\Station'), 'CentralStation');

  assert.equal(canTransitionRideStatus('available', 'completed'), true);
  assert.equal(canTransitionRideStatus('available', 'cancelled'), true);
  assert.equal(canTransitionRideStatus('completed', 'cancelled'), false);
  assert.equal(canTransitionRideStatus('cancelled', 'available'), false);

  assert.equal(canTransitionBookingStatus('requested', 'accepted'), true);
  assert.equal(canTransitionBookingStatus('requested', 'declined'), true);
  assert.equal(canTransitionBookingStatus('accepted', 'cancelled'), true);
  assert.equal(canTransitionBookingStatus('declined', 'accepted'), false);
  assert.equal(canTransitionBookingStatus('cancelled', 'accepted'), false);
});

interface MockSaferideState {
  profiles: Map<string, SafeRideProfile>;
  rides: SafeRideOffer[];
  bookings: SafeRideBooking[];
  reports: SafeRideReportRecord[];
}

function createMockSaferideSupabase(state: MockSaferideState, userId: string) {
  let idCounter = 100;
  const nextUuid = () =>
    `20000000-0000-4000-8000-${String(++idCounter).padStart(12, '0')}`;

  return {
    async rpc(fnName: string, args: Record<string, unknown>) {
      const now = new Date().toISOString();

      if (fnName === 'fn_saferide_upsert_profile') {
        const optedIn = Boolean(args.p_community_opt_in);
        const attested = Boolean(args.p_eligibility_self_attested);
        const guidelines = Boolean(args.p_guidelines_accepted);
        if (optedIn && (!attested || !guidelines)) {
          return { data: null, error: { code: '23514', message: 'SAFERIDE_ATTESTATION_REQUIRED' } };
        }
        const row: SafeRideProfile = {
          user_id: userId,
          display_name: String(args.p_display_name),
          community_opt_in: optedIn,
          eligibility_self_attested: attested,
          eligibility_attested_at: attested ? now : null,
          guidelines_accepted_at: guidelines ? now : null,
          vehicle_summary: (args.p_vehicle_summary as string | null) ?? null,
          created_at: now,
          updated_at: now,
        };
        state.profiles.set(userId, row);
        return { data: row, error: null };
      }

      if (fnName === 'fn_saferide_create_ride') {
        const profile = state.profiles.get(userId);
        if (!profile?.community_opt_in) {
          return { data: null, error: { code: '42501', message: 'SAFERIDE_OPT_IN_REQUIRED' } };
        }
        const ride: SafeRideOffer = {
          id: nextUuid(),
          driver_user_id: userId,
          driver_display_name: profile.display_name,
          departure_area: String(args.p_departure_area),
          destination_area: String(args.p_destination_area),
          departure_date: String(args.p_departure_date),
          departure_time: String(args.p_departure_time),
          estimated_departure_at: String(args.p_estimated_departure_at),
          seats_total: Number(args.p_seats_total),
          seats_available: Number(args.p_seats_total),
          vehicle_info: (args.p_vehicle_info as string | null) ?? profile.vehicle_summary,
          notes: (args.p_notes as string | null) ?? null,
          status: 'available',
          is_demo_data: false,
          cancelled_at: null,
          completed_at: null,
          created_at: now,
          updated_at: now,
        };
        state.rides.push(ride);
        return { data: ride, error: null };
      }

      if (fnName === 'fn_saferide_request_seat') {
        const profile = state.profiles.get(userId);
        if (!profile?.community_opt_in) {
          return { data: null, error: { code: '42501', message: 'SAFERIDE_OPT_IN_REQUIRED' } };
        }
        const ride = state.rides.find((r) => r.id === args.p_ride_id);
        if (!ride || ride.is_demo_data) {
          return { data: null, error: { code: 'P0002', message: 'SAFERIDE_RIDE_NOT_FOUND' } };
        }
        if (ride.driver_user_id === userId) {
          return { data: null, error: { code: '23514', message: 'SAFERIDE_SELF_BOOKING_NOT_ALLOWED' } };
        }
        if (ride.status !== 'available') {
          return { data: null, error: { code: '23514', message: 'SAFERIDE_RIDE_NOT_AVAILABLE' } };
        }
        const dup = state.bookings.find(
          (b) =>
            b.ride_id === ride.id &&
            b.passenger_user_id === userId &&
            (b.status === 'requested' || b.status === 'accepted')
        );
        if (dup) {
          return { data: null, error: { code: '23505', message: 'duplicate key value' } };
        }
        const seats = Number(args.p_seats_requested);
        if (seats > ride.seats_available) {
          return { data: null, error: { code: '23514', message: 'SAFERIDE_INSUFFICIENT_SEATS' } };
        }
        const booking: SafeRideBooking = {
          id: nextUuid(),
          ride_id: ride.id,
          passenger_user_id: userId,
          passenger_display_name: profile.display_name,
          seats_requested: seats,
          status: 'requested',
          note: (args.p_note as string | null) ?? null,
          decided_at: null,
          cancelled_at: null,
          completed_at: null,
          created_at: now,
          updated_at: now,
        };
        state.bookings.push(booking);
        return { data: booking, error: null };
      }

      if (fnName === 'fn_saferide_decide_booking') {
        const booking = state.bookings.find((b) => b.id === args.p_booking_id);
        if (!booking) return { data: null, error: { code: 'P0002', message: 'NOT_FOUND' } };
        const ride = state.rides.find((r) => r.id === booking.ride_id);
        if (!ride) return { data: null, error: { code: 'P0002', message: 'NOT_FOUND' } };
        if (ride.driver_user_id !== userId) {
          return { data: null, error: { code: '42501', message: 'SAFERIDE_FORBIDDEN' } };
        }
        if (ride.status !== 'available') {
          return { data: null, error: { code: '23514', message: 'SAFERIDE_RIDE_NOT_AVAILABLE' } };
        }
        if (booking.status !== 'requested') {
          return { data: null, error: { code: '23514', message: 'SAFERIDE_INVALID_TRANSITION' } };
        }
        const decision = String(args.p_decision) as 'accepted' | 'declined';
        if (decision === 'accepted') {
          if (ride.seats_available < booking.seats_requested) {
            return { data: null, error: { code: '23514', message: 'SAFERIDE_INSUFFICIENT_SEATS' } };
          }
          ride.seats_available -= booking.seats_requested;
        }
        booking.status = decision;
        booking.decided_at = now;
        return { data: booking, error: null };
      }

      if (fnName === 'fn_saferide_cancel_booking') {
        const booking = state.bookings.find((b) => b.id === args.p_booking_id);
        if (!booking) return { data: null, error: { code: 'P0002', message: 'NOT_FOUND' } };
        if (booking.passenger_user_id !== userId) {
          return { data: null, error: { code: '42501', message: 'SAFERIDE_FORBIDDEN' } };
        }
        if (booking.status !== 'requested' && booking.status !== 'accepted') {
          return { data: null, error: { code: '23514', message: 'SAFERIDE_INVALID_TRANSITION' } };
        }
        const ride = state.rides.find((r) => r.id === booking.ride_id);
        if (booking.status === 'accepted' && ride && ride.status === 'available') {
          ride.seats_available = Math.min(ride.seats_total, ride.seats_available + booking.seats_requested);
        }
        booking.status = 'cancelled';
        booking.cancelled_at = now;
        return { data: booking, error: null };
      }

      if (fnName === 'fn_saferide_update_ride_status') {
        const ride = state.rides.find((r) => r.id === args.p_ride_id);
        if (!ride) return { data: null, error: { code: 'P0002', message: 'NOT_FOUND' } };
        if (ride.driver_user_id !== userId) {
          return { data: null, error: { code: '42501', message: 'SAFERIDE_FORBIDDEN' } };
        }
        if (ride.status !== 'available') {
          return { data: null, error: { code: '23514', message: 'SAFERIDE_INVALID_TRANSITION' } };
        }
        const next = String(args.p_next_status) as 'cancelled' | 'completed';
        if (next === 'cancelled') {
          for (const b of state.bookings) {
            if (b.ride_id === ride.id && (b.status === 'requested' || b.status === 'accepted')) {
              b.status = 'cancelled';
              b.cancelled_at = now;
            }
          }
          ride.seats_available = ride.seats_total;
          ride.status = 'cancelled';
          ride.cancelled_at = now;
        } else {
          for (const b of state.bookings) {
            if (b.ride_id === ride.id && b.status === 'accepted') {
              b.status = 'completed';
              b.completed_at = now;
            } else if (b.ride_id === ride.id && b.status === 'requested') {
              b.status = 'declined';
              b.decided_at = now;
            }
          }
          ride.status = 'completed';
          ride.completed_at = now;
        }
        return { data: ride, error: null };
      }

      return { data: null, error: { code: '42883', message: 'unknown rpc' } };
    },

    from(table: string) {
      const filters: Array<(row: Record<string, unknown>) => boolean> = [];
      let pendingInsert: Record<string, unknown> | null = null;

      const rowsForTable = (): Array<Record<string, unknown>> => {
        if (table === 'saferide_profiles') {
          return Array.from(state.profiles.values()) as unknown as Array<Record<string, unknown>>;
        }
        if (table === 'saferide_rides') {
          return state.rides as unknown as Array<Record<string, unknown>>;
        }
        if (table === 'saferide_bookings') {
          return state.bookings as unknown as Array<Record<string, unknown>>;
        }
        if (table === 'saferide_reports') {
          return state.reports as unknown as Array<Record<string, unknown>>;
        }
        return [];
      };

      const applyFilters = () => rowsForTable().filter((r) => filters.every((f) => f(r)));

      const builder: Record<string, unknown> = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          filters.push((r) => r[col] === val);
          return builder;
        },
        in(col: string, vals: unknown[]) {
          filters.push((r) => vals.includes(r[col]));
          return builder;
        },
        order() {
          return builder;
        },
        insert(payload: Record<string, unknown>) {
          pendingInsert = payload;
          return builder;
        },
        async maybeSingle() {
          const matches = applyFilters();
          return { data: matches[0] ?? null, error: null };
        },
        async single() {
          if (table === 'saferide_reports' && pendingInsert) {
            const now = new Date().toISOString();
            const rep: SafeRideReportRecord = {
              id: nextUuid(),
              reporter_user_id: String(pendingInsert.reporter_user_id),
              ride_id: (pendingInsert.ride_id as string | null) ?? null,
              booking_id: (pendingInsert.booking_id as string | null) ?? null,
              reason_category: pendingInsert.reason_category as SafeRideReportRecord['reason_category'],
              details: String(pendingInsert.details),
              status: 'submitted',
              created_at: now,
              updated_at: now,
            };
            state.reports.push(rep);
            return { data: rep, error: null };
          }
          return { data: applyFilters()[0] ?? null, error: null };
        },
        then(resolve: (value: { data: unknown; error: null }) => void) {
          resolve({ data: applyFilters(), error: null });
        },
      };
      return builder;
    },
  };
}

test('Prompt 40 Task B API: enforces opt-in, self-booking, duplicate booking, capacity race, authorization, and lifecycle transitions', async () => {
  const state: MockSaferideState = {
    profiles: new Map(),
    rides: [],
    bookings: [],
    reports: [],
  };

  const mockAuth: RequestHandler = (req, res, next) => {
    const uid = req.headers['x-test-user'];
    if (typeof uid !== 'string' || !uid) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    (req as AuthenticatedRequest).auth = {
      user: { id: uid } as never,
      accessToken: 'mock',
      supabase: createMockSaferideSupabase(state, uid) as never,
    };
    next();
  };

  const app = express();
  app.use(express.json());
  app.use('/api/saferide', createSaferideRouter({ authMiddleware: mockAuth }));

  const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  await withServer(app, async (base) => {
    // 1. Unauthenticated blocked
    const unauth = await fetch(`${base}/api/saferide/rides`);
    assert.equal(unauth.status, 401);

    // 2. Non-opted-in driver cannot create ride
    const noOptIn = await fetch(`${base}/api/saferide/rides`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'driver-1' },
      body: JSON.stringify({
        departure_area: 'Central Station',
        destination_area: 'Science Campus',
        departure_date: futureDate,
        departure_time: '08:30',
        seats_total: 1,
      }),
    });
    assert.equal(noOptIn.status, 403);

    // 3. Opt in driver-1, passenger-1, passenger-2
    for (const [uid, name] of [
      ['driver-1', 'Nadia'],
      ['passenger-1', 'Claire'],
      ['passenger-2', 'Maya'],
    ]) {
      const res = await fetch(`${base}/api/saferide/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-test-user': uid },
        body: JSON.stringify({
          display_name: name,
          community_opt_in: true,
          eligibility_self_attested: true,
          guidelines_accepted: true,
        }),
      });
      assert.equal(res.status, 200);
    }

    // 4. Create 1-seat ride
    const createRes = await fetch(`${base}/api/saferide/rides`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'driver-1' },
      body: JSON.stringify({
        departure_area: 'Central Station',
        destination_area: 'Science Campus',
        departure_date: futureDate,
        departure_time: '08:30',
        seats_total: 1,
        vehicle_info: 'Silver compact',
      }),
    });
    assert.equal(createRes.status, 201);
    const { ride } = (await createRes.json()) as { ride: SafeRideOffer };
    assert.equal(ride.seats_available, 1);
    assert.equal(ride.is_demo_data, false);

    // 5. Self-booking blocked
    const selfBook = await fetch(`${base}/api/saferide/rides/${ride.id}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'driver-1' },
      body: JSON.stringify({ seats_requested: 1 }),
    });
    assert.equal(selfBook.status, 400);

    // 6. Both passengers request the 1 seat
    const req1Res = await fetch(`${base}/api/saferide/rides/${ride.id}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'passenger-1' },
      body: JSON.stringify({ seats_requested: 1, note: 'Main bus stop' }),
    });
    assert.equal(req1Res.status, 201);
    const { booking: b1 } = (await req1Res.json()) as { booking: SafeRideBooking };

    // Duplicate booking blocked
    const dupRes = await fetch(`${base}/api/saferide/rides/${ride.id}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'passenger-1' },
      body: JSON.stringify({ seats_requested: 1 }),
    });
    assert.equal(dupRes.status, 409);

    const req2Res = await fetch(`${base}/api/saferide/rides/${ride.id}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'passenger-2' },
      body: JSON.stringify({ seats_requested: 1 }),
    });
    assert.equal(req2Res.status, 201);
    const { booking: b2 } = (await req2Res.json()) as { booking: SafeRideBooking };

    // 7. Passenger cannot approve own booking (authorization check)
    const selfApprove = await fetch(`${base}/api/saferide/bookings/${b1.id}/decision`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'passenger-1' },
      body: JSON.stringify({ decision: 'accepted' }),
    });
    assert.equal(selfApprove.status, 403);

    // 8. Concurrent acceptance for 1 available seat -> exactly 1 succeeds, 1 fails 409
    const [accept1, accept2] = await Promise.all([
      fetch(`${base}/api/saferide/bookings/${b1.id}/decision`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-test-user': 'driver-1' },
        body: JSON.stringify({ decision: 'accepted' }),
      }),
      fetch(`${base}/api/saferide/bookings/${b2.id}/decision`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-test-user': 'driver-1' },
        body: JSON.stringify({ decision: 'accepted' }),
      }),
    ]);
    const statuses = [accept1.status, accept2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const acceptedId = accept1.status === 200 ? b1.id : b2.id;
    const winnerUid = accept1.status === 200 ? 'passenger-1' : 'passenger-2';
    const loserUid = accept1.status === 200 ? 'passenger-2' : 'passenger-1';

    // 9. Another passenger cannot cancel someone else's booking
    const crossCancel = await fetch(`${base}/api/saferide/bookings/${acceptedId}/cancel`, {
      method: 'POST',
      headers: { 'x-test-user': loserUid },
    });
    assert.equal(crossCancel.status, 403);

    // 10. Winning passenger cancels -> seat restored atomically to 1
    const cancelRes = await fetch(`${base}/api/saferide/bookings/${acceptedId}/cancel`, {
      method: 'POST',
      headers: { 'x-test-user': winnerUid },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(state.rides[0].seats_available, 1);

    // 11. Passenger cannot complete ride
    const crossComplete = await fetch(`${base}/api/saferide/rides/${ride.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'passenger-1' },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(crossComplete.status, 403);

    // 12. Driver completes ride -> terminal state prevents subsequent cancel
    const completeRes = await fetch(`${base}/api/saferide/rides/${ride.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'driver-1' },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(completeRes.status, 200);

    const postCompleteCancel = await fetch(`${base}/api/saferide/rides/${ride.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'driver-1' },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert.equal(postCompleteCancel.status, 409);

    // 13. Safety report submission works
    const reportRes = await fetch(`${base}/api/saferide/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'passenger-1' },
      body: JSON.stringify({
        ride_id: ride.id,
        reason_category: 'no_show_or_cancellation',
        details: 'Pickup timing changed unexpectedly without notice.',
      }),
    });
    assert.equal(reportRes.status, 201);
  });
});

test('Prompt 40 Migration 008 & SafeRidePage UI: enforces RLS, row locking, no payments/fake rides, and plain-language copy', () => {
  const mig008 = fs.readFileSync(
    path.resolve(ROOT, 'database/migrations/008_saferide_shared_mobility.sql'),
    'utf8'
  );
  for (const tbl of [
    'saferide_profiles',
    'saferide_rides',
    'saferide_bookings',
    'saferide_reports',
  ]) {
    assert.match(mig008, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${tbl}`));
    assert.match(mig008, new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY`));
    assert.match(mig008, new RegExp(`REVOKE ALL ON TABLE public\\.${tbl} FROM PUBLIC, anon`));
  }
  assert.match(mig008, /uq_saferide_active_booking_per_passenger/);
  assert.match(mig008, /FOR UPDATE/);
  assert.match(mig008, /SET search_path = pg_catalog, public/);
  assert.equal(/INSERT INTO public\.saferide_rides/i.test(mig008), true); // inside fn_saferide_create_ride only
  assert.equal(/stripe|commission|payment/i.test(mig008.replace(/no payments, commissions/gi, '')), false);

  const sqlVerify = fs.readFileSync(
    path.resolve(ROOT, 'database/tests/day14_prompt40_saferide_verification.sql'),
    'utf8'
  );
  assert.match(sqlVerify, /^[\s\S]*BEGIN;[\s\S]*ROLLBACK;/);

  const html = renderWithProviders(React.createElement(SafeRidePage));
  assert.match(html, /SafeRide Shared Mobility/);
  assert.match(html, /academic community carpooling prototype/i);
  assert.match(html, /self-attested and not independently verified/i);
  assert.equal(TECHNICAL_JARGON_PATTERN.test(html), false);
});
