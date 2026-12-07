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

function isValidSupabaseUrl(value: string | undefined): value is string {
  if (!value || isPlaceholderValue(value)) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

const env = (import.meta as { env?: Record<string, unknown> }).env;
const rawUrl = env?.VITE_SUPABASE_URL as string | undefined;
const rawKey =
  (env?.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  (env?.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined);

const validUrl = isValidSupabaseUrl(rawUrl) ? rawUrl.trim() : null;
const validKey = !isPlaceholderValue(rawKey) && rawKey ? rawKey.trim() : null;

export const isSupabaseConfigured = Boolean(validUrl && validKey);

export const supabaseConfigMessage = isSupabaseConfigured
  ? null
  : 'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured yet. Public educational pages remain accessible while authentication is inactive.';

export const supabase: SupabaseClient | null =
  validUrl && validKey
    ? createClient(validUrl, validKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
        },
      })
    : null;
