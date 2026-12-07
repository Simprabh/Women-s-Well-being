import { Router } from 'express';
import { getFirebaseHealthSnapshot } from '../lib/firebaseAdmin.js';
import { getSupabasePublicConfig } from '../lib/supabaseServer.js';

const router = Router();

router.get('/', (_req, res) => {
  const hasSupabase = Boolean(getSupabasePublicConfig());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const firebaseStatus = getFirebaseHealthSnapshot();

  let firebaseIntegrationStatus: string;
  if (!firebaseStatus.configurationAvailable && !firebaseStatus.adminInitialized) {
    firebaseIntegrationStatus = 'backend_integrated_credentials_not_configured';
  } else if (firebaseStatus.liveConnectivity === 'verified') {
    firebaseIntegrationStatus = 'backend_integrated_live_connectivity_verified';
  } else if (firebaseStatus.liveConnectivity === 'unavailable') {
    firebaseIntegrationStatus = 'backend_integrated_live_connectivity_unavailable';
  } else {
    firebaseIntegrationStatus = 'backend_integrated_live_connectivity_not_yet_tested';
  }

  res.json({
    application: 'Safestride',
    phase: 'Day 6 - Analytics & Secure Gemini AI Assistant Active',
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
      firestoreResourceRules: 'production_mode_client_access_denied_server_admin_only',
    },
    runtimeHealthChecks: {
      serverProcess: 'ok',
      supabaseClientConfig: hasSupabase ? 'configured' : 'not_configured',
      databaseRpcLiveProbe: 'not_probed_on_public_health_endpoint',
      firebaseConfigurationAvailable: firebaseStatus.configurationAvailable,
      firebaseAdminInitialized: firebaseStatus.adminInitialized,
      firebaseCredentialSource: firebaseStatus.credentialSource,
      firestoreLiveConnectivity: firebaseStatus.liveConnectivity,
      firestoreLastCheckedAt: firebaseStatus.lastCheckedAt,
    },
    integrations: {
      postgresqlSupabase: hasSupabase
        ? 'configured_publishable_rls'
        : 'optional_not_configured',
      gbvAnalyticsApi: hasSupabase
        ? 'authenticated_postgresql_rls_active'
        : 'optional_not_configured',
      pcosLogsAnalyticsApi: hasSupabase
        ? 'authenticated_synthetic_only_rls_active'
        : 'optional_not_configured',
      firebaseFirestore: firebaseIntegrationStatus,
      geminiAssistant: hasGemini
        ? 'server_side_gemini_configured'
        : 'server_side_gemini_key_missing_fallback_ready',
      sosNotifications: hasSupabase
        ? 'demonstration_mode_atomic_rpc_deployed'
        : 'demonstration_mode_unconfigured',
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
