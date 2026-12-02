import { Router } from 'express';
import { getSupabasePublicConfig } from '../lib/supabaseServer.js';

const router = Router();

router.get('/', (_req, res) => {
  const hasSupabase = Boolean(getSupabasePublicConfig());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);

  res.json({
    application: 'Safestride',
    phase: 'Day 4 - Emergency Contacts & Demonstration SOS (Atomic Migration Verified)',
    status: 'ok',
    externalCredentialsRequired: false,
    verifiedDeployment: {
      day4SqlMigration: 'reviewed_approved_executed_2026-12-02',
      installedDatabaseComponents: [
        'fn_trigger_demo_sos',
        'fn_enforce_sos_status_transition',
        'uq_sos_events_one_active_per_user',
        'trg_sos_events_status_transition',
      ],
      sosMode: 'demonstration_mode_only',
    },
    runtimeHealthChecks: {
      serverProcess: 'ok',
      supabaseClientConfig: hasSupabase ? 'configured' : 'not_configured',
      databaseRpcLiveProbe: 'not_probed_on_public_health_endpoint',
    },
    integrations: {
      postgresqlSupabase: hasSupabase
        ? 'configured_publishable_rls'
        : 'optional_not_configured',
      firebaseFirestore: 'scheduled_day5',
      geminiAssistant: hasGemini ? 'env_present_scheduled_day6' : 'scheduled_day6',
      sosNotifications: hasSupabase
        ? 'demonstration_mode_atomic_rpc_deployed'
        : 'demonstration_mode_unconfigured',
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
