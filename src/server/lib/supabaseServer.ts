import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return (
    trimmed.includes('your-project-ref') ||
    trimmed.startsWith('YOUR_') ||
    trimmed.startsWith('MY_')
  );
}

export function getSupabasePublicConfig(): { url: string; anonKey: string } | null {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL)?.trim();
  const anonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY
  )?.trim();

  if (isPlaceholderValue(url) || isPlaceholderValue(anonKey) || !url || !anonKey) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if (
      parsed.protocol !== 'https:' &&
      parsed.hostname !== 'localhost' &&
      parsed.hostname !== '127.0.0.1'
    ) {
      return null;
    }
  } catch {
    return null;
  }

  return { url, anonKey };
}

/**
 * Creates a user-scoped Supabase client using the caller's verified JWT access token.
 * Uses only the publishable/anon key so PostgreSQL Row-Level Security (RLS)
 * and column-level grants remain strictly enforced.
 */
export function createUserScopedSupabaseClient(accessToken: string): SupabaseClient | null {
  const config = getSupabasePublicConfig();
  if (!config) return null;

  return createClient(config.url, config.anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function getSupabaseServiceConfig(): { url: string; serviceRoleKey: string } | null {
  const publicConfig = getSupabasePublicConfig();
  if (!publicConfig) return null;

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (isPlaceholderValue(serviceRoleKey) || !serviceRoleKey) {
    return null;
  }

  return {
    url: publicConfig.url,
    serviceRoleKey,
  };
}

/**
 * Server-side ONLY privileged client for hashed token / OTP recipient verification
 * and transactional notification recording RPCs, plus validated learning-progress insertion. Never exposed to browser clients.
 */
export function createServiceRoleSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseServiceConfig();
  if (!config) return null;

  return createClient(config.url, config.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

