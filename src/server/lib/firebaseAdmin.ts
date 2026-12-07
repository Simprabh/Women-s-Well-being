import {
  applicationDefault,
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export type FirebaseCredentialSource =
  | 'none'
  | 'service_account_json'
  | 'split_env_vars'
  | 'application_default_credentials';

export type FirestoreConnectivityState =
  | 'not_configured'
  | 'not_yet_tested'
  | 'verified'
  | 'unavailable';

export interface FirebaseHealthSnapshot {
  configurationAvailable: boolean;
  credentialSource: FirebaseCredentialSource;
  adminInitialized: boolean;
  liveConnectivity: FirestoreConnectivityState;
  lastCheckedAt: string | null;
  projectIdConfigured: boolean;
}

const PLACEHOLDER_MARKERS = [
  'YOUR_FIREBASE_PROJECT_ID',
  'YOUR_FIREBASE_CLIENT_EMAIL',
  'YOUR_FIREBASE_SERVER_PRIVATE_KEY',
  'REPLACE_WITH_',
  'example.test',
] as const;

function isUnsetOrPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return PLACEHOLDER_MARKERS.some((marker) => trimmed.includes(marker));
}

function normalizePrivateKey(rawKey: string): string {
  return rawKey.replace(/\\n/g, '\n').trim();
}

interface ResolvedCredentialConfig {
  source: FirebaseCredentialSource;
  projectId?: string;
  serviceAccount?: ServiceAccount;
  useAdc?: boolean;
}

export function resolveFirebaseCredentialConfig(
  env: NodeJS.ProcessEnv = process.env
): ResolvedCredentialConfig {
  const rawJson = env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!isUnsetOrPlaceholder(rawJson)) {
    try {
      const parsed = JSON.parse(rawJson as string) as Record<string, unknown>;
      const projectId =
        typeof parsed.project_id === 'string' ? parsed.project_id.trim() : '';
      const clientEmail =
        typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '';
      const privateKey =
        typeof parsed.private_key === 'string'
          ? normalizePrivateKey(parsed.private_key)
          : '';

      if (
        !isUnsetOrPlaceholder(projectId) &&
        !isUnsetOrPlaceholder(clientEmail) &&
        !isUnsetOrPlaceholder(privateKey) &&
        privateKey.includes('BEGIN PRIVATE KEY')
      ) {
        return {
          source: 'service_account_json',
          projectId,
          serviceAccount: {
            projectId,
            clientEmail,
            privateKey,
          },
        };
      }
    } catch {
      // Malformed JSON is treated safely as unconfigured/invalid without leaking details
      return { source: 'none' };
    }
    return { source: 'none' };
  }

  const envProjectId = env.FIREBASE_PROJECT_ID;
  const envClientEmail = env.FIREBASE_CLIENT_EMAIL;
  const envPrivateKey = env.FIREBASE_PRIVATE_KEY;

  if (
    !isUnsetOrPlaceholder(envProjectId) &&
    !isUnsetOrPlaceholder(envClientEmail) &&
    !isUnsetOrPlaceholder(envPrivateKey)
  ) {
    const normalizedKey = normalizePrivateKey(envPrivateKey as string);
    if (normalizedKey.includes('BEGIN PRIVATE KEY')) {
      return {
        source: 'split_env_vars',
        projectId: (envProjectId as string).trim(),
        serviceAccount: {
          projectId: (envProjectId as string).trim(),
          clientEmail: (envClientEmail as string).trim(),
          privateKey: normalizedKey,
        },
      };
    }
  }

  const gacPath = env.GOOGLE_APPLICATION_CREDENTIALS;
  const useAdcFlag = env.FIREBASE_USE_ADC === 'true';
  if (!isUnsetOrPlaceholder(gacPath) || useAdcFlag) {
    return {
      source: 'application_default_credentials',
      projectId: !isUnsetOrPlaceholder(envProjectId)
        ? (envProjectId as string).trim()
        : undefined,
      useAdc: true,
    };
  }

  return { source: 'none' };
}

let cachedApp: App | null = null;
let cachedFirestore: Firestore | null = null;
let lastConnectivityState: FirestoreConnectivityState | null = null;
let lastCheckedAt: string | null = null;
let lastInitFailed = false;

export function getOrInitFirebaseApp(
  env: NodeJS.ProcessEnv = process.env
): App | null {
  if (cachedApp) {
    return cachedApp;
  }

  const existingApps = getApps();
  if (existingApps.length > 0) {
    cachedApp = getApp();
    if (lastConnectivityState === null) {
      lastConnectivityState = 'not_yet_tested';
    }
    return cachedApp;
  }

  const resolved = resolveFirebaseCredentialConfig(env);
  if (resolved.source === 'none') {
    return null;
  }

  try {
    if (resolved.serviceAccount) {
      cachedApp = initializeApp({
        credential: cert(resolved.serviceAccount),
        projectId: resolved.projectId,
      });
    } else if (resolved.useAdc) {
      cachedApp = initializeApp({
        credential: applicationDefault(),
        ...(resolved.projectId ? { projectId: resolved.projectId } : {}),
      });
    } else {
      return null;
    }

    lastInitFailed = false;
    if (lastConnectivityState === null || lastConnectivityState === 'not_configured') {
      lastConnectivityState = 'not_yet_tested';
    }
    return cachedApp;
  } catch {
    lastInitFailed = true;
    lastConnectivityState = 'unavailable';
    lastCheckedAt = new Date().toISOString();
    return null;
  }
}

export function getFirestoreInstance(
  env: NodeJS.ProcessEnv = process.env
): Firestore | null {
  if (cachedFirestore) {
    return cachedFirestore;
  }

  const app = getOrInitFirebaseApp(env);
  if (!app) {
    return null;
  }

  try {
    cachedFirestore = getFirestore(app);
    return cachedFirestore;
  } catch {
    lastInitFailed = true;
    lastConnectivityState = 'unavailable';
    lastCheckedAt = new Date().toISOString();
    return null;
  }
}

export function markFirestoreConnectivityVerified(): void {
  lastConnectivityState = 'verified';
  lastCheckedAt = new Date().toISOString();
}

export function markFirestoreConnectivityUnavailable(): void {
  lastConnectivityState = 'unavailable';
  lastCheckedAt = new Date().toISOString();
}

export function getFirebaseHealthSnapshot(
  env: NodeJS.ProcessEnv = process.env
): FirebaseHealthSnapshot {
  const resolved = resolveFirebaseCredentialConfig(env);
  const configurationAvailable = resolved.source !== 'none';
  const adminInitialized = Boolean(cachedApp) || getApps().length > 0;

  let liveConnectivity: FirestoreConnectivityState;
  if (!configurationAvailable && !adminInitialized) {
    liveConnectivity = 'not_configured';
  } else if (lastInitFailed) {
    liveConnectivity = 'unavailable';
  } else if (lastConnectivityState && lastConnectivityState !== 'not_configured') {
    liveConnectivity = lastConnectivityState;
  } else {
    liveConnectivity = 'not_yet_tested';
  }

  return {
    configurationAvailable,
    credentialSource: resolved.source,
    adminInitialized,
    liveConnectivity,
    lastCheckedAt,
    projectIdConfigured: Boolean(resolved.projectId),
  };
}

export function resetFirebaseAdminStateForTests(): void {
  cachedApp = null;
  cachedFirestore = null;
  lastConnectivityState = null;
  lastCheckedAt = null;
  lastInitFailed = false;
}
