import crypto from 'node:crypto';
import { getResendEmailConfig } from './notificationProvider.js';
import { getSupabaseServiceConfig } from './supabaseServer.js';

export const RECIPIENT_SESSION_COOKIE_NAME = 'safestride_recipient_session';

export interface SharingReadiness {
  enabled: boolean;
  publicHttpsConfigured: boolean;
  serviceRoleConfigured: boolean;
  emailProviderConfigured: boolean;
  hmacSecretConfigured: boolean;
  publicShareOrigin: string | null;
  blockingReasons: string[];
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generateHighEntropyShareToken(): string {
  // 256 bits of CSPRNG entropy encoded URL-safely
  return crypto.randomBytes(32).toString('base64url');
}

export function generateVerificationOtp(): string {
  // 6-digit single-use CSPRNG verification code
  return crypto.randomInt(100000, 1000000).toString();
}

export function generateRecipientSessionSecret(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function normalizeContactEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeContactPhone(phone: string): string {
  return phone.trim();
}

export function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 1) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export function isValidLocationShareHmacSecret(rawSecret: string | undefined): boolean {
  if (!rawSecret) return false;
  const trimmed = rawSecret.trim();
  if (!trimmed || trimmed.length < 32) return false;
  if (
    trimmed.startsWith('YOUR_') ||
    trimmed.startsWith('MY_') ||
    trimmed.toLowerCase().includes('placeholder') ||
    trimmed.toLowerCase().includes('changeme')
  ) {
    return false;
  }
  return true;
}

export function getLocationShareHmacKey(secretOverride?: string): Buffer | null {
  const candidate = (secretOverride ?? process.env.LOCATION_SHARE_HMAC_SECRET)?.trim();
  if (!isValidLocationShareHmacSecret(candidate)) {
    return null;
  }
  return Buffer.from(candidate!, 'utf8');
}

export function getContactInvitationTtlHours(rawOverride?: string): number {
  const raw = (rawOverride ?? process.env.CONTACT_INVITATION_TTL_HOURS ?? '').trim();
  if (!raw) return 24;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 72) {
    return 24;
  }
  return parsed;
}

export function hmacOtpHex(
  otpCode: string,
  tokenHash: string,
  secretOverride?: string
): string {
  const key = getLocationShareHmacKey(secretOverride);
  if (!key) {
    throw new Error('LOCATION_SHARE_HMAC_SECRET is not configured.');
  }
  return crypto
    .createHmac('sha256', key)
    .update(`otp:${tokenHash}:${otpCode}`, 'utf8')
    .digest('hex');
}

export function hmacContactInviteOtpHex(
  otpCode: string,
  tokenHash: string,
  secretOverride?: string
): string {
  const key = getLocationShareHmacKey(secretOverride);
  if (!key) {
    throw new Error('LOCATION_SHARE_HMAC_SECRET is not configured.');
  }
  return crypto
    .createHmac('sha256', key)
    .update(`invite_otp:${tokenHash}:${otpCode}`, 'utf8')
    .digest('hex');
}

export function hmacRecipientSessionHex(
  sessionSecret: string,
  tokenHash: string,
  secretOverride?: string
): string {
  const key = getLocationShareHmacKey(secretOverride);
  if (!key) {
    throw new Error('LOCATION_SHARE_HMAC_SECRET is not configured.');
  }
  return crypto
    .createHmac('sha256', key)
    .update(`recipient_session:${tokenHash}:${sessionSecret}`, 'utf8')
    .digest('hex');
}

export function timingSafeHexEqual(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  if (!a || !b || a.length !== b.length) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isValidPublicHttpsOrigin(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (
    !trimmed ||
    trimmed.startsWith('MY_') ||
    trimmed.startsWith('YOUR_') ||
    trimmed.includes('your-project-ref')
  ) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== 'https:') {
      return null;
    }
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local')
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function evaluateSharingReadiness(overrides?: {
  publicAppUrl?: string | undefined;
  serviceRoleConfigured?: boolean;
  emailConfigured?: boolean;
  hmacSecretConfigured?: boolean;
}): SharingReadiness {
  const publicShareOrigin = isValidPublicHttpsOrigin(
    overrides?.publicAppUrl ??
      process.env.PUBLIC_APP_URL ??
      process.env.APP_URL
  );
  const serviceRoleConfigured =
    overrides?.serviceRoleConfigured ?? Boolean(getSupabaseServiceConfig());
  const emailProviderConfigured =
    overrides?.emailConfigured ?? Boolean(getResendEmailConfig());
  const hmacSecretConfigured =
    overrides?.hmacSecretConfigured ??
    isValidLocationShareHmacSecret(process.env.LOCATION_SHARE_HMAC_SECRET);

  const blockingReasons: string[] = [];
  if (!publicShareOrigin) {
    blockingReasons.push(
      'Public HTTPS application URL (PUBLIC_APP_URL) is not configured for safe external share links.'
    );
  }
  if (!serviceRoleConfigured) {
    blockingReasons.push(
      'Server-side Supabase verification credentials (SUPABASE_SERVICE_ROLE_KEY) are not configured.'
    );
  }
  if (!emailProviderConfigured) {
    blockingReasons.push(
      'Transactional email delivery (RESEND_API_KEY / RESEND_FROM_EMAIL) is not configured to send single-use recipient verification codes.'
    );
  }
  if (!hmacSecretConfigured) {
    blockingReasons.push(
      'Dedicated server-side HMAC secret (LOCATION_SHARE_HMAC_SECRET, minimum 32 characters) is not configured for OTP hashing and recipient sessions.'
    );
  }

  return {
    enabled:
      Boolean(publicShareOrigin) &&
      serviceRoleConfigured &&
      emailProviderConfigured &&
      hmacSecretConfigured,
    publicHttpsConfigured: Boolean(publicShareOrigin),
    serviceRoleConfigured,
    emailProviderConfigured,
    hmacSecretConfigured,
    publicShareOrigin,
    blockingReasons,
  };
}

export function createRecipientSessionCookieValue(params: {
  sessionSecret: string;
  tokenHash: string;
  expiresAtIso: string;
  secretOverride?: string;
}): string {
  const key = getLocationShareHmacKey(params.secretOverride);
  if (!key) {
    throw new Error('LOCATION_SHARE_HMAC_SECRET is not configured.');
  }
  const expMs = new Date(params.expiresAtIso).getTime();
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    throw new Error('Invalid recipient session expiration.');
  }
  const payload = `${params.sessionSecret}.${expMs}`;
  const sig = crypto
    .createHmac('sha256', key)
    .update(`cookie:${params.tokenHash}:${payload}`, 'utf8')
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyRecipientSessionCookieValue(
  cookieValue: string | undefined | null,
  expectedTokenHash: string,
  secretOverride?: string
): { valid: true; sessionSecret: string; sessionHash: string } | { valid: false } {
  if (!cookieValue || typeof cookieValue !== 'string') {
    return { valid: false };
  }
  const key = getLocationShareHmacKey(secretOverride);
  if (!key) {
    return { valid: false };
  }

  const parts = cookieValue.split('.');
  if (parts.length !== 3) {
    return { valid: false };
  }

  const [sessionSecret, expStr, providedSig] = parts;
  if (!sessionSecret || sessionSecret.length < 24 || !providedSig) {
    return { valid: false };
  }

  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || Date.now() >= expMs) {
    return { valid: false };
  }

  const expectedSig = crypto
    .createHmac('sha256', key)
    .update(`cookie:${expectedTokenHash}:${sessionSecret}.${expStr}`, 'utf8')
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { valid: false };
  }

  const sessionHash = hmacRecipientSessionHex(
    sessionSecret,
    expectedTokenHash,
    secretOverride
  );
  return { valid: true, sessionSecret, sessionHash };
}

export function parseCookieHeader(
  cookieHeader: string | undefined
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return result;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!name) continue;
    try {
      result[name] = decodeURIComponent(rawVal);
    } catch {
      result[name] = rawVal;
    }
  }
  return result;
}

export function buildRecipientSessionSetCookieHeader(params: {
  cookieValue: string;
  expiresAtIso: string;
}): string {
  const maxAgeSeconds = Math.max(
    1,
    Math.min(7200, Math.floor((new Date(params.expiresAtIso).getTime() - Date.now()) / 1000))
  );
  return `${RECIPIENT_SESSION_COOKIE_NAME}=${encodeURIComponent(
    params.cookieValue
  )}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/api/sharing/public; Max-Age=${maxAgeSeconds}`;
}

export function buildRecipientSessionClearCookieHeader(): string {
  return `${RECIPIENT_SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/api/sharing/public; Max-Age=0`;
}

// Sliding-window rate limiter for public verification & polling endpoints
const rateBucket = new Map<string, { count: number; resetAt: number }>();

export function checkSlidingRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  if (rateBucket.size > 1000) {
    for (const [key, entry] of rateBucket.entries()) {
      if (now >= entry.resetAt) {
        rateBucket.delete(key);
      }
    }
  }
  const existing = rateBucket.get(bucketKey);

  if (!existing || now >= existing.resetAt) {
    rateBucket.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimiterForTests(): void {
  rateBucket.clear();
}
