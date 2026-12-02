import { Router } from 'express';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import type { SupportedLanguage } from '../../types/safestride.js';

const router = Router();
const ALLOWED_LANGUAGES = new Set<SupportedLanguage>(['en', 'fr', 'es', 'sw']);
const PROFILE_SELECT_COLUMNS =
  'id, full_name, preferred_language, discreet_mode_enabled, created_at, updated_at';

const FORBIDDEN_SYSTEM_FIELDS = [
  'id',
  'is_synthetic_test_user',
  'created_at',
  'updated_at',
] as const;

function sanitizeDisplayName(raw: unknown, fallbackEmail?: string): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim().replace(/\s+/g, ' ');
    if (trimmed.length >= 1) {
      return trimmed.slice(0, 120);
    }
  }
  if (fallbackEmail) {
    const localPart = fallbackEmail.split('@')[0]?.trim();
    if (localPart) {
      return localPart.slice(0, 120);
    }
  }
  return 'Safestride Member';
}

// All profile routes require a valid Supabase Auth Bearer token
router.use(requireSupabaseAuth);

/**
 * GET /api/profile
 * Retrieves the authenticated user's own public.user_profiles record under RLS.
 */
router.get('/', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { data, error } = await auth.supabase
    .from('user_profiles')
    .select(PROFILE_SELECT_COLUMNS)
    .eq('id', auth.user.id)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: 'Unable to load user profile.' });
    return;
  }

  if (!data) {
    res.status(404).json({ error: 'User profile not found.', code: 'PROFILE_NOT_FOUND' });
    return;
  }

  res.json({ profile: data });
});

/**
 * POST /api/profile/ensure
 * Safely creates public.user_profiles for the authenticated user ONLY if it
 * does not already exist. The profile ID matches auth.user.id, and
 * system-managed attributes (is_synthetic_test_user) rely on DB defaults/RLS.
 */
router.post('/ensure', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { data: existing, error: selectError } = await auth.supabase
    .from('user_profiles')
    .select(PROFILE_SELECT_COLUMNS)
    .eq('id', auth.user.id)
    .maybeSingle();

  if (selectError) {
    res.status(500).json({ error: 'Unable to verify existing user profile.' });
    return;
  }

  if (existing) {
    res.json({ profile: existing, created: false });
    return;
  }

  const metadataName =
    typeof auth.user.user_metadata?.full_name === 'string'
      ? auth.user.user_metadata.full_name
      : undefined;
  const requestedName =
    typeof req.body?.full_name === 'string' ? req.body.full_name : undefined;

  const fullName = sanitizeDisplayName(requestedName ?? metadataName, auth.user.email);

  const { data: inserted, error: insertError } = await auth.supabase
    .from('user_profiles')
    .insert({
      id: auth.user.id,
      full_name: fullName,
      preferred_language: 'en',
      discreet_mode_enabled: false,
    })
    .select(PROFILE_SELECT_COLUMNS)
    .single();

  if (insertError) {
    // Handle concurrent creation race safely (PostgreSQL unique_violation 23505)
    if (insertError.code === '23505') {
      const { data: concurrentProfile, error: retryError } = await auth.supabase
        .from('user_profiles')
        .select(PROFILE_SELECT_COLUMNS)
        .eq('id', auth.user.id)
        .single();

      if (!retryError && concurrentProfile) {
        res.json({ profile: concurrentProfile, created: false });
        return;
      }
    }

    res.status(500).json({ error: 'Unable to initialize user profile.' });
    return;
  }

  res.status(201).json({ profile: inserted, created: true });
});

/**
 * PATCH /api/profile
 * Updates only user-editable columns (full_name, preferred_language, discreet_mode_enabled)
 * on the authenticated user's own public.user_profiles record.
 */
router.patch('/', async (req: AuthenticatedRequest, res) => {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Invalid request body.' });
    return;
  }

  for (const field of FORBIDDEN_SYSTEM_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      res.status(403).json({
        error: `Field "${field}" is system-managed and cannot be modified.`,
      });
      return;
    }
  }

  const updates: {
    full_name?: string;
    preferred_language?: SupportedLanguage;
    discreet_mode_enabled?: boolean;
  } = {};

  if (Object.prototype.hasOwnProperty.call(body, 'full_name')) {
    if (typeof body.full_name !== 'string') {
      res.status(400).json({ error: 'Full name must be text.' });
      return;
    }
    const trimmed = body.full_name.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 1 || trimmed.length > 120) {
      res.status(400).json({
        error: 'Full name must be between 1 and 120 characters.',
      });
      return;
    }
    updates.full_name = trimmed;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'preferred_language')) {
    if (
      typeof body.preferred_language !== 'string' ||
      !ALLOWED_LANGUAGES.has(body.preferred_language as SupportedLanguage)
    ) {
      res.status(400).json({
        error: 'Preferred language must be one of: en, fr, es, sw.',
      });
      return;
    }
    updates.preferred_language = body.preferred_language as SupportedLanguage;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'discreet_mode_enabled')) {
    if (typeof body.discreet_mode_enabled !== 'boolean') {
      res.status(400).json({ error: 'Discreet mode preference must be a boolean.' });
      return;
    }
    updates.discreet_mode_enabled = body.discreet_mode_enabled;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'No valid profile fields were provided to update.' });
    return;
  }

  const { data, error } = await auth.supabase
    .from('user_profiles')
    .update(updates)
    .eq('id', auth.user.id)
    .select(PROFILE_SELECT_COLUMNS)
    .single();

  if (error || !data) {
    res.status(500).json({ error: 'Unable to update user profile.' });
    return;
  }

  res.json({ profile: data });
});

export default router;
