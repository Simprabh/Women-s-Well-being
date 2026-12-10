import { Router, type RequestHandler } from 'express';
import { requireSupabaseAuth } from '../middleware/requireAuth.js';
import { getStreamingSummary } from '../lib/streamingMonitor.js';

export interface StreamingRouterOptions {
  authMiddleware?: RequestHandler;
  outputDirOverride?: string;
}

export function createStreamingRouter(options: StreamingRouterOptions = {}): Router {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;

  router.use(authMiddleware);

  /**
   * GET /api/streaming/summary
   * Authenticated Technical Monitoring endpoint returning synthetic-only
   * PySpark Structured Streaming micro-batch validation & windowed metrics.
   */
  router.get('/summary', (_req, res) => {
    res.json(getStreamingSummary(options.outputDirOverride));
  });

  return router;
}

export default createStreamingRouter();
