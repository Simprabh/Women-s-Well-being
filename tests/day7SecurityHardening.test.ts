import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createSosRouter } from '../src/server/routes/sos.js';
import type { AuthenticatedRequest } from '../src/server/middleware/requireAuth.js';

interface RecordedRpcCall {
  fn: string;
  args: Record<string, unknown>;
}

interface MockSosSupabaseOptions {
  userId: string;
  events?: Array<Record<string, unknown>>;
  notifications?: Array<Record<string, unknown>>;
  contacts?: Array<Record<string, unknown>>;
  onRpc?: (fn: string, args: Record<string, unknown>) => {
    data: unknown;
    error: { code?: string; message?: string } | null;
  };
}

function createMockSosSupabase(options: MockSosSupabaseOptions) {
  const rpcCalls: RecordedRpcCall[] = [];
  const directMutations: Array<{ table: string; op: string }> = [];

  const supabase = {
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
        const source =
          table === 'sos_events'
            ? options.events ?? []
            : table === 'sos_notifications'
              ? options.notifications ?? []
              : table === 'emergency_contacts'
                ? options.contacts ?? []
                : [];
        return source.filter((row) => {
          const eqOk = filters.every((f) => row[f.col] === f.val);
          const inOk = !inFilter || inFilter.vals.includes(row[inFilter.col]);
          return eqOk && inOk;
        });
      };

      const chain = {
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
        limit: () => Promise.resolve({ data: resolveRows(), error: null }),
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
        insert: () => {
          directMutations.push({ table, op: 'insert' });
          return chain;
        },
        update: () => {
          directMutations.push({ table, op: 'update' });
          return chain;
        },
        delete: () => {
          directMutations.push({ table, op: 'delete' });
          return chain;
        },
      };

      return chain;
    },
  };

  return { supabase, rpcCalls, directMutations };
}

async function runRequest(
  router: express.Router,
  method: 'GET' | 'POST' | 'PATCH',
  urlPath: string,
  body?: unknown
): Promise<{ status: number; json: Record<string, unknown> }> {
  const app = express();
  app.use(express.json());
  app.use('/api/sos', router);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const address = server.address();
    assert(address && typeof address === 'object');
    const response = await fetch(`http://127.0.0.1:${address.port}${urlPath}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = (await response.json()) as Record<string, unknown>;
    return { status: response.status, json };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function makeAuthMiddleware(userId: string, supabase: unknown) {
  return (req: Request, _res: Response, next: NextFunction) => {
    (req as AuthenticatedRequest).auth = {
      user: { id: userId } as AuthenticatedRequest['auth'] extends { user: infer U } ? U : never,
      accessToken: 'mock-jwt',
      supabase: supabase as never,
    };
    next();
  };
}

test('PATCH /api/sos/events/:id uses fn_transition_demo_sos_status RPC instead of direct table UPDATE', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const contactId = '33333333-3333-4333-8333-333333333333';

  const mock = createMockSosSupabase({
    userId,
    notifications: [
      {
        id: '44444444-4444-4444-8444-444444444444',
        user_id: userId,
        sos_event_id: eventId,
        contact_id: contactId,
        is_demo_mode: true,
        channel: 'demo_preview',
        delivery_status: 'simulated',
        sent_at: '2026-12-08T12:00:00Z',
      },
    ],
    contacts: [
      {
        id: contactId,
        user_id: userId,
        contact_name: 'Trusted Sister',
        relationship: 'Sister',
        priority_order: 1,
      },
    ],
    onRpc: (fn, args) => {
      assert.equal(fn, 'fn_transition_demo_sos_status');
      assert.deepEqual(args, {
        p_sos_event_id: eventId,
        p_next_status: 'resolved',
      });
      return {
        data: [
          {
            id: eventId,
            user_id: userId,
            is_demo_mode: true,
            coarse_area_label: 'Demo Mode - Omitted',
            status: 'resolved',
            triggered_at: '2026-12-08T11:55:00Z',
            resolved_at: '2026-12-08T12:05:00Z',
            updated_at: '2026-12-08T12:05:00Z',
          },
        ],
        error: null,
      };
    },
  });

  const router = createSosRouter({
    authMiddleware: makeAuthMiddleware(userId, mock.supabase),
  });
  const res = await runRequest(router, 'PATCH', `/api/sos/events/${eventId}`, {
    status: 'resolved',
  });

  assert.equal(res.status, 200);
  assert.equal(mock.directMutations.length, 0);
  assert.equal(mock.rpcCalls.length, 1);
  assert.equal((res.json.event as { status: string }).status, 'resolved');
});

test('PATCH /api/sos/events/:id returns 404 when RPC returns empty (cross-user or missing event)', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const foreignEventId = '99999999-9999-4999-8999-999999999999';

  const mock = createMockSosSupabase({
    userId,
    onRpc: () => ({ data: [], error: null }),
  });

  const router = createSosRouter({
    authMiddleware: makeAuthMiddleware(userId, mock.supabase),
  });
  const res = await runRequest(router, 'PATCH', `/api/sos/events/${foreignEventId}`, {
    status: 'cancelled',
  });

  assert.equal(res.status, 404);
  assert.equal(mock.directMutations.length, 0);
});

test('PATCH /api/sos/events/:id maps 23514 terminal lock -> 409, missing RPC -> 503, and blocks client field overrides -> 403', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const eventId = '22222222-2222-4222-8222-222222222222';

  const blockedFields = await runRequest(
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, createMockSosSupabase({ userId }).supabase),
    }),
    'PATCH',
    `/api/sos/events/${eventId}`,
    { status: 'resolved', is_demo_mode: false }
  );
  assert.equal(blockedFields.status, 403);

  const terminalRes = await runRequest(
    createSosRouter({
      authMiddleware: makeAuthMiddleware(
        userId,
        createMockSosSupabase({
          userId,
          onRpc: () => ({
            data: null,
            error: { code: '23514', message: 'INVALID_STATUS_TRANSITION: already resolved' },
          }),
        }).supabase
      ),
    }),
    'PATCH',
    `/api/sos/events/${eventId}`,
    { status: 'cancelled' }
  );
  assert.equal(terminalRes.status, 409);
  assert.equal(terminalRes.json.code, 'INVALID_STATUS_TRANSITION');

  const missingRpcRes = await runRequest(
    createSosRouter({
      authMiddleware: makeAuthMiddleware(
        userId,
        createMockSosSupabase({
          userId,
          onRpc: () => ({
            data: null,
            error: { code: 'PGRST202', message: 'Could not find the function' },
          }),
        }).supabase
      ),
    }),
    'PATCH',
    `/api/sos/events/${eventId}`,
    { status: 'resolved' }
  );
  assert.equal(missingRpcRes.status, 503);
  assert.equal(missingRpcRes.json.code, 'SOS_HARDENING_MIGRATION_NOT_INSTALLED');
});

test('POST /api/sos/trigger calls fn_trigger_demo_sos and blocks disallowed fields while preserving demo-mode', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const createdId = '55555555-5555-4555-8555-555555555555';

  const disallowed = await runRequest(
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, createMockSosSupabase({ userId }).supabase),
    }),
    'POST',
    '/api/sos/trigger',
    { latitude: 51.5, longitude: -0.1 }
  );
  assert.equal(disallowed.status, 403);

  const mock = createMockSosSupabase({
    userId,
    events: [
      {
        id: createdId,
        user_id: userId,
        is_demo_mode: true,
        coarse_area_label: 'Demo Mode - Campus Sample Zone',
        status: 'active',
        triggered_at: '2026-12-08T12:10:00Z',
        resolved_at: null,
        updated_at: '2026-12-08T12:10:00Z',
      },
    ],
    notifications: [],
    contacts: [],
    onRpc: (fn, args) => {
      assert.equal(fn, 'fn_trigger_demo_sos');
      assert.deepEqual(args, { p_coarse_area_label: 'Demo Mode - Campus Sample Zone' });
      return { data: [{ sos_event_id: createdId, notifications_created: 0 }], error: null };
    },
  });

  const okRes = await runRequest(
    createSosRouter({
      authMiddleware: makeAuthMiddleware(userId, mock.supabase),
    }),
    'POST',
    '/api/sos/trigger',
    { coarse_area_label: 'Demo Mode - Campus Sample Zone' }
  );
  assert.equal(okRes.status, 201);
  assert.equal(okRes.json.atomicityMode, 'database_rpc');
});

test('Migration 004 enforces SOS grant revocation, RESTRICTIVE deny gates, SECURITY DEFINER guards, and schema invariance', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'database/migrations/004_day7_security_hardening.sql'),
    'utf8'
  );

  // Preserves 12 tables and 148 attributes (no DDL table/column creation or deletion)
  assert.doesNotMatch(sql, /\b(CREATE|ALTER|DROP)\s+TABLE\b/i);
  assert.doesNotMatch(sql, /\b(ADD|DROP)\s+COLUMN\b/i);

  // Revokes direct client write privileges while retaining owner SELECT
  assert.match(sql, /REVOKE ALL ON TABLE public\.sos_events\s+FROM PUBLIC, anon, authenticated;/i);
  assert.match(sql, /REVOKE ALL ON TABLE public\.sos_notifications\s+FROM PUBLIC, anon, authenticated;/i);
  assert.match(sql, /GRANT SELECT ON TABLE public\.sos_events\s+TO authenticated;/i);
  assert.match(sql, /GRANT SELECT ON TABLE public\.sos_notifications\s+TO authenticated;/i);

  // Explicit RESTRICTIVE policies blocking direct writes
  assert.match(sql, /CREATE POLICY pol_sos_events_deny_direct_insert[\s\S]+AS RESTRICTIVE/i);
  assert.match(sql, /CREATE POLICY pol_sos_events_deny_direct_update[\s\S]+AS RESTRICTIVE/i);
  assert.match(sql, /CREATE POLICY pol_sos_events_deny_direct_delete[\s\S]+AS RESTRICTIVE/i);
  assert.match(sql, /CREATE POLICY pol_sos_notifications_deny_direct_insert[\s\S]+AS RESTRICTIVE/i);
  assert.match(sql, /CREATE POLICY pol_sos_notifications_deny_direct_update[\s\S]+AS RESTRICTIVE/i);
  assert.match(sql, /CREATE POLICY pol_sos_notifications_deny_direct_delete[\s\S]+AS RESTRICTIVE/i);

  // Hardened SECURITY DEFINER RPCs with fixed search_path & auth.uid() checks
  assert.match(sql, /FUNCTION public\.fn_trigger_demo_sos[\s\S]+SECURITY DEFINER\s+SET search_path = pg_catalog, public/i);
  assert.match(sql, /FUNCTION public\.fn_transition_demo_sos_status[\s\S]+SECURITY DEFINER\s+SET search_path = pg_catalog, public/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.fn_transition_demo_sos_status\(UUID, VARCHAR\)\s+TO authenticated;/i);
  assert.match(sql, /REVOKE INSERT, UPDATE ON TABLE public\.emergency_contacts FROM authenticated;/i);
});
