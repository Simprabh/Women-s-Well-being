import { Router } from 'express';
import { getSupabasePublicConfig } from '../lib/supabaseServer.js';

const router = Router();

router.get('/', (_req, res) => {
  const hasSupabase = Boolean(getSupabasePublicConfig());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);

  res.json({
    application: 'Safestride',
    phase: 'Day 3 - Supabase Integration & Email Authentication',
    status: 'ok',
    externalCredentialsRequired: false,
    integrations: {
      postgresqlSupabase: hasSupabase
        ? 'configured_publishable_rls'
        : 'optional_not_configured',
      firebaseFirestore: 'scheduled_day5',
      geminiAssistant: hasGemini ? 'env_present_scheduled_day6' : 'scheduled_day6',
      sosNotifications: 'demonstration_mode_only',
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
