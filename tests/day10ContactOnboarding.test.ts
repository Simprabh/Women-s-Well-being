import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext.js';
import { ThemeProvider } from '../src/context/ThemeContext.js';
import { RecipientInvitePage } from '../src/features/sos/RecipientInvitePage.js';
import { SosPage } from '../src/features/sos/SosPage.js';
import { createContactsRouter } from '../src/server/routes/contacts.js';
import { createContactInvitationsRouter } from '../src/server/routes/invitations.js';
import { createSharingRouter } from '../src/server/routes/sharing.js';
import { createSosRouter } from '../src/server/routes/sos.js';
import type { NotificationProvider } from '../src/server/lib/notificationProvider.js';
import {
  getContactInvitationTtlHours,
  hmacContactInviteOtpHex,
  sha256Hex,
  type SharingReadiness,
} from '../src/server/lib/locationSharingService.js';

interface RecordedRpc {
  fn: string;
  args: Record<string, unknown>;
}

const TEST_HMAC_SECRET =
  'safestride_prompt34b_test_hmac_secret_with_at_least_64_characters_total';

const READY_SHARING: SharingReadiness = {
  enabled: true,
  publicHttpsConfigured: true,
  serviceRoleConfigured: true,
  emailProviderConfigured: true,
  hmacSecretConfigured: true,
  publicShareOrigin: 'https://safestride.example.org',
  blockingReasons: [],
};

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

function createOnboardingMockSupabase(options: {
  tables?: Record<string, Array<Record<string, unknown>>>;
  onRpc?: (fn: string, args: Record<string, unknown>) => {
    data: unknown;
    error: { code?: string; message?: string } | null;
  };
}) {
  const rpcCalls: RecordedRpc[] = [];
  const selectColumnsSeen: Array<{ table: string; columns: string }> = [];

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
      let pendingInsert: Record<string, unknown> | null = null;
      let pendingUpdate: Record<string, unknown> | null = null;

      const resolveRows = (): Array<Record<string, unknown>> => {
        const rows = options.tables?.[table] ?? [];
        return rows.filter((row) => filters.every((f) => row[f.col] === f.val));
      };

      const applyMutation = (): Array<Record<string, unknown>> => {
        if (pendingInsert) {
          const tableRows = (options.tables ??= {})[table] ?? (options.tables[table] = []);
          const row = {
            id: '99999999-9999-4999-8999-999999999999',
            created_at: '2026-12-10T12:00:00Z',
            updated_at: '2026-12-10T12:00:00Z',
            ...pendingInsert,
          };
          tableRows.push(row);
          pendingInsert = null;
          return [row];
        }
        if (pendingUpdate) {
          const matched = resolveRows();
          for (const r of matched) {
            Object.assign(r, pendingUpdate);
          }
          pendingUpdate = null;
          return matched;
        }
        return resolveRows();
      };

      const chain: Record<string, unknown> = {
        select: (cols = '*') => {
          selectColumnsSeen.push({ table, columns: cols });
          return chain;
        },
        insert: (payload: Record<string, unknown>) => {
          pendingInsert = payload;
          return chain;
        },
        update: (payload: Record<string, unknown>) => {
          pendingUpdate = payload;
          return chain;
        },
        delete: () => chain,
        eq: (col: string, val: unknown) => {
          filters.push({ col, val });
          return chain;
        },
        order: () => chain,
        limit: () => chain,
        single: () => {
          const rows = applyMutation();
          return Promise.resolve({
            data: rows[0] ?? null,
            error: rows.length === 0 ? { code: 'PGRST116', message: 'Not found' } : null,
          });
        },
        maybeSingle: () => {
          const rows = applyMutation();
          return Promise.resolve({ data: rows[0] ?? null, error: null });
        },
        then: (resolve: (val: unknown) => void) => {
          resolve({ data: applyMutation(), error: null });
        },
      };

      return chain;
    },
  };

  return { client, rpcCalls, selectColumnsSeen };
}

async function runHttp(
  mountPath: string,
  router: express.Router,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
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

// ---------------------------------------------------------------------------
// 1. Invitation TTL Configuration & Readiness Headers
// ---------------------------------------------------------------------------

test('1: getContactInvitationTtlHours clamps 1..72 and GET /readiness returns strict privacy headers', async () => {
  const prev = process.env.CONTACT_INVITATION_TTL_HOURS;
  try {
    delete process.env.CONTACT_INVITATION_TTL_HOURS;
    assert.equal(getContactInvitationTtlHours(), 24);

    process.env.CONTACT_INVITATION_TTL_HOURS = '12';
    assert.equal(getContactInvitationTtlHours(), 12);

    process.env.CONTACT_INVITATION_TTL_HOURS = '0';
    assert.equal(getContactInvitationTtlHours(), 24);

    process.env.CONTACT_INVITATION_TTL_HOURS = '72';
    assert.equal(getContactInvitationTtlHours(), 72);

    process.env.CONTACT_INVITATION_TTL_HOURS = '500';
    assert.equal(getContactInvitationTtlHours(), 24);

    process.env.CONTACT_INVITATION_TTL_HOURS = 'not-a-number';
    assert.equal(getContactInvitationTtlHours(), 24);
  } finally {
    if (prev === undefined) {
      delete process.env.CONTACT_INVITATION_TTL_HOURS;
    } else {
      process.env.CONTACT_INVITATION_TTL_HOURS = prev;
    }
  }

  const userId = '11111111-1111-4111-8111-111111111111';
  const router = createContactInvitationsRouter({
    authMiddleware: makeAuthMiddleware(userId, createOnboardingMockSupabase({}).client),
    getReadiness: () => READY_SHARING,
    getTtlHours: () => 24,
  });

  const res = await runHttp('/api/contact-invitations', router, 'GET', '/api/contact-invitations/readiness');
  assert.equal(res.status, 200);
  assert.equal(res.json.ttlHours, 24);
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.match(res.headers.get('cache-control') || '', /no-store/);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
});

// ---------------------------------------------------------------------------
// 2. Contact Save/Edit Never Auto-Sends Invites & Blocks Server Fields
// ---------------------------------------------------------------------------

test('2: Contacts API never auto-sends invitations on create/edit, blocks client verification fields, and enriches onboarding statuses safely', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const c1 = '22222222-2222-4222-8222-222222222221';
  const c2 = '22222222-2222-4222-8222-222222222222';
  const c3 = '22222222-2222-4222-8222-222222222223';

  const mockDb = createOnboardingMockSupabase({
    tables: {
      emergency_contacts: [
        {
          id: c1,
          user_id: userId,
          contact_name: 'Hannah Becker',
          relationship: 'Sister',
          phone_number: '+49 170 1111111',
          email: 'hannah@example.org',
          priority_order: 1,
          is_active: true,
          recipient_consent_granted: true,
          recipient_verified_at: '2026-12-10T10:00:00Z',
          verified_channel: 'email',
        },
        {
          id: c2,
          user_id: userId,
          contact_name: 'Lina Schulz',
          relationship: 'Friend',
          phone_number: '+49 170 2222222',
          email: 'lina@example.org',
          priority_order: 2,
          is_active: true,
          recipient_consent_granted: false,
          recipient_verified_at: null,
          verified_channel: null,
        },
        {
          id: c3,
          user_id: userId,
          contact_name: 'Nadia Patel',
          relationship: 'Partner',
          phone_number: '+49 170 3333333',
          email: 'nadia@example.org',
          priority_order: 3,
          is_active: true,
          recipient_consent_granted: false,
          recipient_verified_at: null,
          verified_channel: null,
        },
      ],
      emergency_contact_invitations: [
        {
          id: '44444444-4444-4444-8444-444444444442',
          user_id: userId,
          emergency_contact_id: c2,
          channel: 'email',
          status: 'pending',
          expires_at: '2099-12-10T12:00:00Z',
          created_at: '2026-12-10T11:00:00Z',
        },
        {
          id: '44444444-4444-4444-8444-444444444443',
          user_id: userId,
          emergency_contact_id: c3,
          channel: 'email',
          status: 'pending',
          expires_at: '2020-01-01T00:00:00Z',
          created_at: '2026-12-10T11:00:00Z',
        },
      ],
    },
  });

  const router = createContactsRouter({
    authMiddleware: makeAuthMiddleware(userId, mockDb.client),
  });

  // GET /api/contacts enriches status & never selects secret hash columns
  const listRes = await runHttp('/api/contacts', router, 'GET', '/api/contacts');
  assert.equal(listRes.status, 200);
  const contacts = listRes.json.contacts as Array<Record<string, unknown>>;
  assert.equal(contacts[0].onboarding_status, 'verified');
  assert.equal(contacts[1].onboarding_status, 'pending');
  assert.equal(contacts[2].onboarding_status, 'expired');

  const invSelect = mockDb.selectColumnsSeen.find(
    (s) => s.table === 'emergency_contact_invitations'
  );
  assert(invSelect);
  assert.equal(invSelect.columns.includes('token_hash'), false);
  assert.equal(invSelect.columns.includes('otp_hash'), false);
  assert.equal(invSelect.columns.includes('withdrawal_token_hash'), false);

  // POST creating contact succeeds with zero invitation RPC calls
  const createRes = await runHttp('/api/contacts', router, 'POST', '/api/contacts', {
    body: {
      contact_name: 'Klara Novak',
      relationship: 'Aunt',
      phone_number: '+49 170 4444444',
      email: 'klara@example.org',
      priority_order: 4,
    },
  });
  assert.equal(createRes.status, 201);
  assert.equal(mockDb.rpcCalls.length, 0);

  // Client cannot supply verified_channel, recipient_consent_granted, or recipient_verified_at
  for (const field of ['verified_channel', 'recipient_consent_granted', 'recipient_verified_at']) {
    const postForbidden = await runHttp('/api/contacts', router, 'POST', '/api/contacts', {
      body: {
        contact_name: 'Spoofed',
        relationship: 'Friend',
        phone_number: '+49 170 5555555',
        priority_order: 5,
        [field]: field === 'verified_channel' ? 'email' : true,
      },
    });
    assert.equal(postForbidden.status, 403);

    const patchForbidden = await runHttp('/api/contacts', router, 'PATCH', `/api/contacts/${c2}`, {
      body: { [field]: field === 'verified_channel' ? 'email' : '2026-12-10T00:00:00Z' },
    });
    assert.equal(patchForbidden.status, 403);
  }

  // PATCH email runs cleanly without invoking any invitation RPCs
  const patchRes = await runHttp('/api/contacts', router, 'PATCH', `/api/contacts/${c2}`, {
    body: { email: 'lina.new@example.org' },
  });
  assert.equal(patchRes.status, 200);
  assert.equal(mockDb.rpcCalls.length, 0);
});

// ---------------------------------------------------------------------------
// 3. Manual Invitation Issuance, Validation, Minimal PII & Auto-Cancel on Failure
// ---------------------------------------------------------------------------

test('3: POST /issue validates contact state/channel, sends minimal-PII email, and auto-cancels on provider failure', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const activeId = '22222222-2222-4222-8222-222222222221';
  const inactiveId = '22222222-2222-4222-8222-222222222222';
  const noEmailId = '22222222-2222-4222-8222-222222222223';
  const verifiedId = '22222222-2222-4222-8222-222222222224';
  const invitationId = '55555555-5555-4555-8555-555555555555';

  const sentPayloads: Array<{
    recipientAddress: string;
    subject: string;
    textBody: string;
  }> = [];

  let failEmail = false;
  const emailProvider: NotificationProvider = {
    providerName: 'resend',
    channel: 'email',
    isConfigured: () => true,
    send: async (req) => {
      sentPayloads.push({
        recipientAddress: req.recipientAddress,
        subject: req.subject,
        textBody: req.textBody,
      });
      if (failEmail) {
        return {
          ok: false,
          configured: true,
          channel: 'email',
          attemptsUsed: 1,
          deliveryStatus: 'failed',
          providerName: 'resend',
          providerMessageId: null,
          errorCode: 'RESEND_422',
          errorMessage: 'Bounce',
        };
      }
      return {
        ok: true,
        configured: true,
        channel: 'email',
        attemptsUsed: 1,
        deliveryStatus: 'provider_accepted',
        providerName: 'resend',
        providerMessageId: 're_invite_1',
        errorCode: null,
        errorMessage: null,
      };
    },
  };

  const db = createOnboardingMockSupabase({
    tables: {
      user_profiles: [
        {
          id: userId,
          full_name: 'Maya Lin-Schmidt',
          email: 'private.requester@example.org',
        },
      ],
      emergency_contacts: [
        {
          id: activeId,
          user_id: userId,
          contact_name: 'Hannah Becker',
          relationship: 'Sister',
          email: 'hannah@example.org',
          is_active: true,
          recipient_consent_granted: false,
          recipient_verified_at: null,
          verified_channel: null,
        },
        {
          id: inactiveId,
          user_id: userId,
          contact_name: 'Inactive',
          relationship: 'Friend',
          email: 'inactive@example.org',
          is_active: false,
        },
        {
          id: noEmailId,
          user_id: userId,
          contact_name: 'Phone Only',
          relationship: 'Friend',
          email: null,
          is_active: true,
        },
        {
          id: verifiedId,
          user_id: userId,
          contact_name: 'Already Verified',
          relationship: 'Parent',
          email: 'verified@example.org',
          is_active: true,
          recipient_consent_granted: true,
          recipient_verified_at: '2026-12-10T10:00:00Z',
          verified_channel: 'email',
        },
      ],
    },
    onRpc: (fn) => {
      if (fn === 'fn_issue_emergency_contact_invitation') {
        return {
          data: [
            {
              invitation_id: invitationId,
              emergency_contact_id: activeId,
              channel: 'email',
              status: 'pending',
              expires_at: '2026-12-11T12:00:00Z',
              created_at: '2026-12-10T12:00:00Z',
            },
          ],
          error: null,
        };
      }
      if (fn === 'fn_cancel_emergency_contact_invitation') {
        return { data: [{ invitation_id: invitationId, status: 'cancelled' }], error: null };
      }
      return { data: null, error: null };
    },
  });

  const router = createContactInvitationsRouter({
    authMiddleware: makeAuthMiddleware(userId, db.client),
    getServiceSupabase: () => db.client as never,
    getEmailProvider: () => emailProvider,
    getReadiness: () => READY_SHARING,
    getHmacSecret: () => TEST_HMAC_SECRET,
    getTtlHours: () => 24,
  });

  // SMS channel blocked
  const smsRes = await runHttp('/api/contact-invitations', router, 'POST', '/api/contact-invitations/issue', {
    body: { emergency_contact_id: activeId, channel: 'sms' },
  });
  assert.equal(smsRes.status, 400);
  assert.equal(smsRes.json.code, 'SMS_CHANNEL_UNSUPPORTED');

  // Inactive blocked
  const inactiveRes = await runHttp('/api/contact-invitations', router, 'POST', '/api/contact-invitations/issue', {
    body: { emergency_contact_id: inactiveId },
  });
  assert.equal(inactiveRes.status, 400);
  assert.equal(inactiveRes.json.code, 'INACTIVE_EMERGENCY_CONTACT');

  // Missing email blocked
  const noEmailRes = await runHttp('/api/contact-invitations', router, 'POST', '/api/contact-invitations/issue', {
    body: { emergency_contact_id: noEmailId },
  });
  assert.equal(noEmailRes.status, 400);
  assert.equal(noEmailRes.json.code, 'CONTACT_EMAIL_REQUIRED');

  // Already verified blocked
  const verifiedRes = await runHttp('/api/contact-invitations', router, 'POST', '/api/contact-invitations/issue', {
    body: { emergency_contact_id: verifiedId },
  });
  assert.equal(verifiedRes.status, 409);
  assert.equal(verifiedRes.json.code, 'CONTACT_ALREADY_VERIFIED');

  // Valid invitation email succeeds with minimal requester PII
  const okRes = await runHttp('/api/contact-invitations', router, 'POST', '/api/contact-invitations/issue', {
    body: { emergency_contact_id: activeId },
  });
  assert.equal(okRes.status, 201);
  assert.equal(sentPayloads.length, 1);
  assert.match(sentPayloads[0].textBody, /\?invite=/);
  assert.match(sentPayloads[0].textBody, /\b\d{6}\b/);
  assert.match(sentPayloads[0].textBody, /Maya \(Sister\)/);
  assert.equal(sentPayloads[0].textBody.includes('private.requester@example.org'), false);
  assert.equal(sentPayloads[0].textBody.includes('Lin-Schmidt'), false);

  // Email delivery failure auto-cancels the newly issued invitation
  failEmail = true;
  const failRes = await runHttp('/api/contact-invitations', router, 'POST', '/api/contact-invitations/issue', {
    body: { emergency_contact_id: activeId },
  });
  assert.equal(failRes.status, 502);
  assert.ok(
    db.rpcCalls.some(
      (c) =>
        c.fn === 'fn_cancel_emergency_contact_invitation' &&
        c.args.p_invitation_id === invitationId
    )
  );

  // Unready server returns 503
  const disabledRouter = createContactInvitationsRouter({
    authMiddleware: makeAuthMiddleware(userId, db.client),
    getReadiness: () => ({ ...READY_SHARING, enabled: false }),
  });
  const disabledRes = await runHttp(
    '/api/contact-invitations',
    disabledRouter,
    'POST',
    '/api/contact-invitations/issue',
    { body: { emergency_contact_id: activeId } }
  );
  assert.equal(disabledRes.status, 503);
  assert.equal(disabledRes.json.code, 'ONBOARDING_EMAIL_DISABLED');
});

// ---------------------------------------------------------------------------
// 4. Owner Cancel & Public Scanner-Safe Status + OTP Lockout / Accept / Decline / Withdraw
// ---------------------------------------------------------------------------

test('4: Public onboarding enforces scanner-safe GET, OTP lockout (5 attempts), Accept/Decline/Withdraw, and replay rejection', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const contactId = '22222222-2222-4222-8222-222222222221';
  const inviteId = '66666666-6666-4666-8666-666666666666';

  const rawInviteToken = 'inv_raw_token_abcdef_1234567890_abcdef_123456';
  const tokenHash = sha256Hex(rawInviteToken);
  const declineRawToken = 'inv_decline_token_zyx_1234567890_abcdef_1234';
  const declineTokenHash = sha256Hex(declineRawToken);
  const realOtp = '492817';
  const realOtpHash = hmacContactInviteOtpHex(realOtp, tokenHash, TEST_HMAC_SECRET);
  const contactEmail = 'hannah@example.org';
  const contactEmailHash = sha256Hex(contactEmail);

  let inviteStatus = 'pending';
  let declineStatus = 'pending';
  let attempts = 0;
  let storedWithdrawHash: string | null = null;
  let consentWithdrawn = false;
  const confirmationEmails: string[] = [];

  const db = createOnboardingMockSupabase({
    tables: {
      user_profiles: [{ id: userId, full_name: 'Maya Schmidt' }],
      emergency_contacts: [
        {
          id: contactId,
          user_id: userId,
          contact_name: 'Hannah Becker',
          relationship: 'Sister',
          email: contactEmail,
          is_active: true,
        },
      ],
      emergency_contact_invitations: [
        {
          id: inviteId,
          user_id: userId,
          emergency_contact_id: contactId,
          channel: 'email',
          contact_channel_hash: contactEmailHash,
          token_hash: tokenHash,
          attempt_count: 0,
          status: 'pending',
          expires_at: '2099-12-10T12:00:00Z',
        },
        {
          id: '66666666-6666-4666-8666-666666666667',
          user_id: userId,
          emergency_contact_id: contactId,
          channel: 'email',
          contact_channel_hash: contactEmailHash,
          token_hash: declineTokenHash,
          attempt_count: 0,
          status: 'pending',
          expires_at: '2099-12-10T12:00:00Z',
        },
      ],
    },
    onRpc: (fn, args) => {
      if (fn === 'fn_cancel_emergency_contact_invitation') {
        if (args.p_invitation_id === inviteId) {
          return { data: [{ invitation_id: inviteId, status: 'cancelled' }], error: null };
        }
        return { data: [], error: null };
      }

      if (fn === 'fn_respond_emergency_contact_invitation') {
        if (args.p_token_hash === declineTokenHash) {
          if (declineStatus === 'declined') {
            return {
              data: [{ succeeded: false, reason_code: 'INVITATION_ALREADY_DECLINED' }],
              error: null,
            };
          }
          if (args.p_decision === 'decline') {
            declineStatus = 'declined';
            return {
              data: [{ succeeded: true, reason_code: 'DECLINED', invitation_id: '66666666-6666-4666-8666-666666666667' }],
              error: null,
            };
          }
        }
        if (inviteStatus === 'accepted') {
          return {
            data: [{ succeeded: false, reason_code: 'INVITATION_ALREADY_USED' }],
            error: null,
          };
        }
        if (inviteStatus === 'declined') {
          return {
            data: [{ succeeded: false, reason_code: 'INVITATION_ALREADY_DECLINED' }],
            error: null,
          };
        }
        if (args.p_decision === 'decline') {
          inviteStatus = 'declined';
          return {
            data: [{ succeeded: true, reason_code: 'DECLINED', invitation_id: inviteId }],
            error: null,
          };
        }
        if (args.p_otp_hash !== realOtpHash) {
          attempts += 1;
          if (attempts >= 5) {
            inviteStatus = 'locked';
            return {
              data: [
                {
                  succeeded: false,
                  reason_code: 'VERIFICATION_LOCKED',
                  attempts_remaining: 0,
                },
              ],
              error: null,
            };
          }
          return {
            data: [
              {
                succeeded: false,
                reason_code: 'OTP_MISMATCH',
                attempts_remaining: 5 - attempts,
              },
            ],
            error: null,
          };
        }
        inviteStatus = 'accepted';
        storedWithdrawHash = String(args.p_withdrawal_token_hash);
        return {
          data: [
            {
              succeeded: true,
              reason_code: 'ACCEPTED',
              invitation_id: inviteId,
              emergency_contact_id: contactId,
            },
          ],
          error: null,
        };
      }

      if (fn === 'fn_withdraw_emergency_contact_consent') {
        if (!storedWithdrawHash || args.p_withdrawal_token_hash !== storedWithdrawHash) {
          return {
            data: [{ withdrawn: false, reason_code: 'WITHDRAWAL_TOKEN_NOT_FOUND' }],
            error: null,
          };
        }
        if (consentWithdrawn) {
          return {
            data: [{ withdrawn: false, reason_code: 'CONSENT_ALREADY_WITHDRAWN' }],
            error: null,
          };
        }
        consentWithdrawn = true;
        return {
          data: [{ withdrawn: true, reason_code: 'WITHDRAWN' }],
          error: null,
        };
      }

      return { data: null, error: null };
    },
  });

  const router = createContactInvitationsRouter({
    authMiddleware: makeAuthMiddleware(userId, db.client),
    getServiceSupabase: () => db.client as never,
    getReadiness: () => READY_SHARING,
    getHmacSecret: () => TEST_HMAC_SECRET,
    getEmailProvider: () => ({
      providerName: 'resend',
      channel: 'email',
      isConfigured: () => true,
      send: async (r) => {
        confirmationEmails.push(r.textBody);
        return {
          ok: true,
          configured: true,
          channel: 'email',
          attemptsUsed: 1,
          deliveryStatus: 'provider_accepted',
          providerName: 'resend',
          providerMessageId: 're_confirm_1',
          errorCode: null,
          errorMessage: null,
        };
      },
    }),
  });

  // Cancel owned vs non-owned
  const cancelOk = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    `/api/contact-invitations/${inviteId}/cancel`
  );
  assert.equal(cancelOk.status, 200);
  const cancelMissing = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/77777777-7777-4777-8777-777777777777/cancel'
  );
  assert.equal(cancelMissing.status, 404);

  // Scanner-safe GET status does zero RPC mutations & returns first-name + masked email
  const statusRes = await runHttp(
    '/api/contact-invitations',
    router,
    'GET',
    '/api/contact-invitations/public/status',
    { headers: { 'x-safestride-invite-token': rawInviteToken } }
  );
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.json.requesterFirstName, 'Maya');
  assert.equal(statusRes.json.relationship, 'Sister');
  assert.equal(statusRes.json.status, 'pending');
  assert.equal(
    db.rpcCalls.some((c) => c.fn === 'fn_respond_emergency_contact_invitation'),
    false
  );

  // Missing consent checkbox rejected
  const missingConsent = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/respond',
    {
      body: { token: rawInviteToken, decision: 'accept', consent_accepted: false, otp: realOtp },
    }
  );
  assert.equal(missingConsent.status, 400);
  assert.equal(missingConsent.json.code, 'CONSENT_REQUIRED');

  // Bad OTP format rejected
  const badFmt = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/respond',
    {
      body: { token: rawInviteToken, decision: 'accept', consent_accepted: true, otp: 'abc' },
    }
  );
  assert.equal(badFmt.status, 400);
  assert.equal(badFmt.json.code, 'INVALID_OTP_FORMAT');

  // 4 wrong OTPs -> 401, 5th -> 423 VERIFICATION_LOCKED
  for (let i = 1; i <= 4; i++) {
    const wrong = await runHttp(
      '/api/contact-invitations',
      router,
      'POST',
      '/api/contact-invitations/public/respond',
      {
        body: { token: rawInviteToken, decision: 'accept', consent_accepted: true, otp: '000000' },
      }
    );
    assert.equal(wrong.status, 401);
    assert.equal(wrong.json.attemptsRemaining, 5 - i);
  }
  const locked = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/respond',
    {
      body: { token: rawInviteToken, decision: 'accept', consent_accepted: true, otp: '000000' },
    }
  );
  assert.equal(locked.status, 423);
  assert.equal(locked.json.code, 'VERIFICATION_LOCKED');

  // Reset state & test valid Accept + confirmation email + withdrawUrl + replay block
  inviteStatus = 'pending';
  attempts = 0;
  const acceptRes = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/respond',
    {
      body: { token: rawInviteToken, decision: 'accept', consent_accepted: true, otp: realOtp },
    }
  );
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.json.succeeded, true);
  assert.equal(acceptRes.json.reasonCode, 'ACCEPTED');
  assert.match(String(acceptRes.json.withdrawUrl), /\?withdraw=/);
  assert.equal(confirmationEmails.length, 1);
  assert.match(confirmationEmails[0], /\?withdraw=/);

  const replayRes = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/respond',
    {
      body: { token: rawInviteToken, decision: 'accept', consent_accepted: true, otp: realOtp },
    }
  );
  assert.equal(replayRes.status, 409);
  assert.equal(replayRes.json.code, 'INVITATION_ALREADY_USED');

  // Withdraw consent + idempotent repeat + unknown token
  const rawWithdrawToken = new URL(String(acceptRes.json.withdrawUrl)).searchParams.get('withdraw');
  assert(rawWithdrawToken);

  const withdrawRes = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/withdraw',
    { body: { token: rawWithdrawToken } }
  );
  assert.equal(withdrawRes.status, 200);
  assert.equal(withdrawRes.json.withdrawn, true);

  const repeatWithdraw = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/withdraw',
    { body: { token: rawWithdrawToken } }
  );
  assert.equal(repeatWithdraw.status, 200);
  assert.equal(repeatWithdraw.json.alreadyWithdrawn, true);

  const unknownWithdraw = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/withdraw',
    { body: { token: 'unknown_withdraw_token_123456789012345' } }
  );
  assert.equal(unknownWithdraw.status, 404);

  // Decline requires no OTP/consent & blocks subsequent accept
  const declineRes = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/respond',
    { body: { token: declineRawToken, decision: 'decline' } }
  );
  assert.equal(declineRes.status, 200);
  assert.equal(declineRes.json.reasonCode, 'DECLINED');

  const acceptAfterDecline = await runHttp(
    '/api/contact-invitations',
    router,
    'POST',
    '/api/contact-invitations/public/respond',
    {
      body: { token: declineRawToken, decision: 'accept', consent_accepted: true, otp: realOtp },
    }
  );
  assert.equal(acceptAfterDecline.status, 409);
  assert.equal(acceptAfterDecline.json.code, 'INVITATION_ALREADY_DECLINED');
});

// ---------------------------------------------------------------------------
// 5. Channel-Specific Enforcement & 0-Verified-Contact Usability in SOS/Sharing
// ---------------------------------------------------------------------------

test('5: SOS & Sharing enforce verified_channel === email while keeping SOS functional with 0 verified contacts', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const trackingId = '33333333-3333-4333-8333-333333333333';
  const smsVerifiedContactId = '44444444-4444-4444-8444-444444444441';
  const emailVerifiedContactId = '44444444-4444-4444-8444-444444444442';

  const dispatchedTo: string[] = [];

  // Personal Safety SOS with 1 sms-verified (Priority 1) + 1 email-verified (Priority 2)
  const sosDb = createOnboardingMockSupabase({
    tables: {
      user_profiles: [{ id: userId, full_name: 'Maya' }],
      emergency_contacts: [
        {
          id: smsVerifiedContactId,
          user_id: userId,
          contact_name: 'SMS Contact',
          relationship: 'Friend',
          priority_order: 1,
          email: 'smsonly@example.org',
          is_active: true,
          recipient_consent_granted: true,
          recipient_verified_at: '2026-12-10T09:00:00Z',
          verified_channel: 'sms',
        },
        {
          id: emailVerifiedContactId,
          user_id: userId,
          contact_name: 'Email Contact',
          relationship: 'Sister',
          priority_order: 2,
          email: 'emailok@example.org',
          is_active: true,
          recipient_consent_granted: true,
          recipient_verified_at: '2026-12-10T09:00:00Z',
          verified_channel: 'email',
        },
      ],
    },
    onRpc: (fn) => {
      if (fn === 'fn_trigger_personal_safety_sos') {
        return { data: [{ sos_event_id: eventId }], error: null };
      }
      if (fn === 'fn_reserve_personal_safety_notification_attempt') {
        return { data: [{ reserved: true, attempt_number: 1 }], error: null };
      }
      return { data: null, error: null };
    },
  });

  const sosRouter = createSosRouter({
    authMiddleware: makeAuthMiddleware(userId, sosDb.client),
    getServiceSupabase: () => sosDb.client as never,
    getEmailProvider: () => ({
      providerName: 'resend',
      channel: 'email',
      isConfigured: () => true,
      send: async (r) => {
        dispatchedTo.push(r.recipientAddress);
        return {
          ok: true,
          configured: true,
          channel: 'email',
          attemptsUsed: 1,
          deliveryStatus: 'provider_accepted',
          providerName: 'resend',
          providerMessageId: 're_sos_1',
          errorCode: null,
          errorMessage: null,
        };
      },
    }),
  });

  const sosRes = await runHttp('/api/sos', sosRouter, 'POST', '/api/sos/personal-safety/trigger', {
    body: { consent_granted: true, location_authorized: true },
  });
  assert.equal(sosRes.status, 201);
  assert.deepEqual(dispatchedTo, ['emailok@example.org']);

  const summary = sosRes.json.dispatchSummary as Array<{
    contactId: string;
    status: string;
    errorCode: string | null;
  }>;
  assert.equal(summary[0].contactId, smsVerifiedContactId);
  assert.equal(summary[0].status, 'skipped');
  assert.equal(summary[0].errorCode, 'CONTACT_CONSENT_VERIFICATION_REQUIRED');
  assert.equal(summary[1].contactId, emailVerifiedContactId);
  assert.equal(summary[1].status, 'provider_accepted');

  // Personal Safety SOS remains fully functional with 0 active/verified contacts
  const zeroContactDb = createOnboardingMockSupabase({
    tables: { user_profiles: [{ id: userId, full_name: 'Maya' }], emergency_contacts: [] },
    onRpc: (fn) =>
      fn === 'fn_trigger_personal_safety_sos'
        ? { data: [{ sos_event_id: eventId }], error: null }
        : { data: null, error: null },
  });
  const zeroContactSos = await runHttp(
    '/api/sos',
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, zeroContactDb.client),
      getServiceSupabase: () => zeroContactDb.client as never,
    }),
    'POST',
    '/api/sos/personal-safety/trigger',
    { body: { consent_granted: true, location_authorized: true } }
  );
  assert.equal(zeroContactSos.status, 201);
  assert.match(String(zeroContactSos.json.warning), /0 active emergency contacts/);

  // Sharing API rejects sms-verified contact for email sharing
  const shareRouter = createSharingRouter({
    authMiddleware: makeAuthMiddleware(userId, sosDb.client),
    getServiceSupabase: () => sosDb.client as never,
    getReadiness: () => READY_SHARING,
    getHmacSecret: () => TEST_HMAC_SECRET,
    getEmailProvider: () => ({
      providerName: 'resend',
      channel: 'email',
      isConfigured: () => true,
      send: async () => ({
        ok: true,
        configured: true,
        channel: 'email',
        attemptsUsed: 1,
        deliveryStatus: 'provider_accepted',
        providerName: 'resend',
        providerMessageId: 're_share_mock',
        errorCode: null,
        errorMessage: null,
      }),
    }),
  });
  const shareBlocked = await runHttp('/api/sharing', shareRouter, 'POST', '/api/sharing/issue', {
    body: {
      tracking_session_id: trackingId,
      emergency_contact_id: smsVerifiedContactId,
    },
  });
  assert.equal(shareBlocked.status, 403);
  assert.equal(shareBlocked.json.code, 'CONTACT_CONSENT_VERIFICATION_REQUIRED');
});

// ---------------------------------------------------------------------------
// 6. Frontend SSR Checks (RecipientInvitePage & SosPage)
// ---------------------------------------------------------------------------

test('6: RecipientInvitePage and SosPage render clear consent onboarding and withdrawal controls without secrets', () => {
  const inviteHtml = renderToStaticMarkup(
    React.createElement(RecipientInvitePage, {
      mode: 'invite',
      token: 'inv_raw_token_never_echoed_in_ssr',
      onExitView: () => {},
    })
  );
  assert.match(inviteHtml, /Trusted Emergency Contact Invitation/);
  assert.match(inviteHtml, /No Account Required/);
  assert.equal(inviteHtml.includes('inv_raw_token_never_echoed_in_ssr'), false);

  const withdrawHtml = renderToStaticMarkup(
    React.createElement(RecipientInvitePage, {
      mode: 'withdraw',
      token: 'wd_raw_token_never_echoed_in_ssr',
      onExitView: () => {},
    })
  );
  assert.match(withdrawHtml, /Withdraw Emergency Contact Consent/);
  assert.match(withdrawHtml, /Confirm Consent Withdrawal/);
  assert.equal(withdrawHtml.includes('wd_raw_token_never_echoed_in_ssr'), false);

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
  assert.match(sosHtml, /send a one-time email verification invitation below/i);
  assert.match(sosHtml, /Trusted Emergency Contacts/);
});

// ---------------------------------------------------------------------------
// 7. Static SQL Hygiene & Test Suite Integrity Checks
// ---------------------------------------------------------------------------

test('7: Migration 006 and Day 10 SQL tests enforce schema security, 17 tables / 218 attributes, and FS-T01..FS-T28', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'database/migrations/006_functional_safety_system.sql'
  );
  const sqlTestsPath = path.resolve(
    process.cwd(),
    'database/tests/day10_functional_safety_tests.sql'
  );

  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  const testsSql = fs.readFileSync(sqlTestsPath, 'utf8');

  assert.equal(/CREATE\s+EXTENSION/i.test(migrationSql), false);
  assert.equal(/cron\.schedule/i.test(migrationSql), false);
  assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS public\.emergency_contact_invitations/i);
  assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS verified_channel/i);
  assert.match(migrationSql, /fn_issue_emergency_contact_invitation/i);
  assert.match(migrationSql, /fn_cancel_emergency_contact_invitation/i);
  assert.match(migrationSql, /fn_respond_emergency_contact_invitation/i);
  assert.match(migrationSql, /fn_withdraw_emergency_contact_consent/i);
  assert.match(migrationSql, /token_hash,\s*otp_hash,\s*withdrawal_token_hash/i);

  assert.match(testsSql, /v_table_cnt = 17 AND v_attr_cnt = 218/);
  assert.match(testsSql, /v_tok_hash_2/);
  assert.match(testsSql, /v_tok_hash_stop/);
  for (let i = 1; i <= 28; i++) {
    const label = `FS-T${String(i).padStart(2, '0')}`;
    assert.ok(testsSql.includes(label), `Missing SQL test scenario ${label}`);
  }
});
