import { Router } from 'express';

const router = Router();

router.get('/', (_req, res) => {
  const hasSupabase = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY
  );
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);

  res.json({
    application: 'Safestride',
    phase: 'Day 1 - Frontend Development (Standalone Preview)',
    status: 'ok',
    externalCredentialsRequired: false,
    integrations: {
      postgresqlSupabase: hasSupabase ? 'env_present_unused_day1' : 'optional_not_configured',
      firebaseFirestore: 'optional_not_configured',
      geminiAssistant: hasGemini ? 'env_present_unused_day1' : 'optional_not_configured',
      sosNotifications: 'demonstration_mode_only',
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
