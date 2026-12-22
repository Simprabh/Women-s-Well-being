import { Router, type RequestHandler } from 'express';
import {
  computePcosAnalytics,
  parsePcosLogsQuery,
  UUID_REGEX,
  validateCreatePcosLogBody,
} from '../lib/analyticsValidation.js';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import type { PcosLogRecord } from '../../types/safestride.js';

const PCOS_LOG_SELECT_COLUMNS =
  'id, user_id, log_date, cycle_day, pain_level, fatigue_level, acne_severity, sleep_hours, mood_category, is_synthetic_data, created_at, updated_at';

export interface PcosLogsRouterOptions {
  authMiddleware?: RequestHandler;
  personal?: boolean;
}

export function createPcosLogsRouter(options: PcosLogsRouterOptions = {}) {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;

  const personal = options.personal === true;
  const table = personal ? 'private_wellness_logs' : 'pcos_logs';
  const synthetic = !personal;
  const recordLabel = personal ? 'personal wellness' : 'synthetic PCOS';
  router.use(authMiddleware);
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

  /**
   * GET /api/pcos/logs
   * Lists authenticated user's own synthetic PCOS logs under RLS and returns interactive chart summaries.
   */
  router.get('/', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const parsed = parsePcosLogsQuery(req.query as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({
        error: parsed.error,
        code: 'INVALID_PCOS_QUERY_PARAMS',
      });
      return;
    }

    const filters = parsed.value;

    try {
      const BATCH_SIZE = 1000;
      const MAX_PCOS_SCAN_ROWS = 5000;

      let countQuery = auth.supabase
        .from(table)
        .select('id', { count: 'exact', head: true })
        .eq('user_id', auth.user.id)
        .eq('is_synthetic_data', synthetic);

      if (filters.startDate) {
        countQuery = countQuery.gte('log_date', filters.startDate);
      }
      if (filters.endDate) {
        countQuery = countQuery.lte('log_date', filters.endDate);
      }

      const countRes = await countQuery;
      if (countRes.error) {
        res.status(500).json({
          error: 'Unable to retrieve PCOS symptom logs from PostgreSQL.',
          code: 'PCOS_LOGS_QUERY_FAILED',
        });
        return;
      }

      const allRows: PcosLogRecord[] = [];
      let offset = 0;

      while (allRows.length < MAX_PCOS_SCAN_ROWS) {
        let queryBuilder = auth.supabase
          .from(table)
          .select(PCOS_LOG_SELECT_COLUMNS)
          .eq('user_id', auth.user.id)
          .eq('is_synthetic_data', synthetic);

        if (filters.startDate) {
          queryBuilder = queryBuilder.gte('log_date', filters.startDate);
        }
        if (filters.endDate) {
          queryBuilder = queryBuilder.lte('log_date', filters.endDate);
        }

        const { data: batch, error } = await queryBuilder
          .order('log_date', { ascending: false })
          .range(offset, offset + BATCH_SIZE - 1);

        if (error) {
          res.status(500).json({
            error: 'Unable to retrieve PCOS symptom logs from PostgreSQL.',
            code: 'PCOS_LOGS_QUERY_FAILED',
          });
          return;
        }

        const typedBatch = (batch ?? []) as PcosLogRecord[];
        allRows.push(...typedBatch);
        if (typedBatch.length < BATCH_SIZE) break;
        offset += BATCH_SIZE;
      }

      const totalMatchingCount = countRes.count ?? allRows.length;
      const isTruncated = totalMatchingCount > allRows.length;

      const analytics = computePcosAnalytics(allRows, filters, {
        totalMatchingCount,
        isTruncated,
        personal,
      });
      res.json({
        ...analytics,
        retrievedAt: new Date().toISOString(),
      });
    } catch {
      res.status(500).json({
        error: 'Unexpected error while loading PCOS symptom analytics.',
        code: 'PCOS_LOGS_UNEXPECTED_ERROR',
      });
    }
  });

  /**
   * POST /api/pcos/logs
   * Inserts a validated synthetic PCOS symptom log owned by the authenticated user.
   */
  router.post('/', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (personal && req.body?.consent !== true) {
      res.status(400).json({ error: 'Confirm that you want to save these personal wellness observations.' });
      return;
    }
    const validation = validateCreatePcosLogBody(req.body);
    if (!validation.ok) {
      res.status(validation.status).json({
        error: validation.error,
        code: validation.code,
      });
      return;
    }

    const payload = validation.value;

    try {
      // Rely on each table’s fixed source flag DEFAULT and owner RLS
      const { data, error } = await auth.supabase
        .from(table)
        .insert({
          user_id: auth.user.id,
          log_date: payload.log_date,
          cycle_day: payload.cycle_day,
          pain_level: payload.pain_level,
          fatigue_level: payload.fatigue_level,
          acne_severity: payload.acne_severity,
          sleep_hours: payload.sleep_hours,
          mood_category: payload.mood_category,
        })
        .select(PCOS_LOG_SELECT_COLUMNS)
        .single();

      if (error) {
        if (error.code === '23505') {
          res.status(409).json({
            error: `A ${recordLabel} log entry already exists for ${payload.log_date}. Choose another date or remove the existing entry first.`,
            code: 'DUPLICATE_PCOS_LOG_DATE',
          });
          return;
        }
        if (error.code === '23503') {
          res.status(409).json({
            error:
              'Your user profile is not initialized yet. Please open Profile & Settings to save your profile before logging symptoms.',
            code: 'PROFILE_REQUIRED',
          });
          return;
        }
        res.status(500).json({
          error: `Unable to save ${recordLabel} log to PostgreSQL.`,
          code: 'PCOS_LOG_INSERT_FAILED',
        });
        return;
      }

      res.status(201).json({ log: data });
    } catch {
      res.status(500).json({
        error: 'Unexpected error while saving PCOS log.',
        code: 'PCOS_LOG_INSERT_UNEXPECTED_ERROR',
      });
    }
  });

  /**
   * DELETE /api/pcos/logs/:id
   * Deletes an authenticated user's own synthetic PCOS log entry under RLS.
   */
  router.delete('/:id', async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const logId = req.params.id;
    if (!UUID_REGEX.test(logId)) {
      res.status(400).json({
        error: 'Invalid PCOS log identifier.',
        code: 'INVALID_PCOS_LOG_ID',
      });
      return;
    }

    try {
      const { data: deleted, error } = await auth.supabase
        .from(table)
        .delete()
        .eq('id', logId)
        .eq('user_id', auth.user.id)
        .eq('is_synthetic_data', synthetic)
        .select('id')
        .maybeSingle();

      if (error) {
        res.status(500).json({
          error: `Unable to delete ${recordLabel} log entry.`,
          code: 'PCOS_LOG_DELETE_FAILED',
        });
        return;
      }

      if (!deleted) {
        res.status(404).json({
          error: `The ${recordLabel} log was not found or you do not have access to delete it.`,
          code: 'PCOS_LOG_NOT_FOUND',
        });
        return;
      }

      res.json({ deletedId: deleted.id });
    } catch {
      res.status(500).json({
        error: 'Unexpected error while deleting wellness log.',
        code: 'PCOS_LOG_DELETE_UNEXPECTED_ERROR',
      });
    }
  });

  return router;
}

export default createPcosLogsRouter();
