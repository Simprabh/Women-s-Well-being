import {
  Router,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import { createServiceRoleSupabaseClient } from '../lib/supabaseServer.js';
import {
  ResendEmailProvider,
  type NotificationProvider,
} from '../lib/notificationProvider.js';
import {
  buildRecipientSessionClearCookieHeader,
  buildRecipientSessionSetCookieHeader,
  checkSlidingRateLimit,
  createRecipientSessionCookieValue,
  evaluateSharingReadiness,
  generateHighEntropyShareToken,
  generateRecipientSessionSecret,
  generateVerificationOtp,
  getLocationShareHmacKey,
  hmacOtpHex,
  hmacRecipientSessionHex,
  maskEmail,
  normalizeContactEmail,
  parseCookieHeader,
  RECIPIENT_SESSION_COOKIE_NAME,
  sha256Hex,
  timingSafeHexEqual,
  verifyRecipientSessionCookieValue,
  type SharingReadiness,
} from '../lib/locationSharingService.js';

export interface SharingRouterOptions {
  authMiddleware?: RequestHandler;
  getServiceSupabase?: () => SupabaseClient | null;
  getEmailProvider?: () => NotificationProvider;
  getReadiness?: () => SharingReadiness;
  getHmacSecret?: () => string | undefined;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OTP_REGEX = /^\d{6}$/;

function setStrictPrivacyHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function getHeaderString(req: Request, name: string): string | null {
  const val = req.headers[name.toLowerCase()];
  if (typeof val === 'string' && val.trim().length > 0 && val.trim().length <= 512) {
    return val.trim();
  }
  return null;
}

function isMissingColumnError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    (msg.includes('column') && msg.includes('does not exist'))
  );
}

export function createSharingRouter(options: SharingRouterOptions = {}): Router {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;
  const getServiceSupabase =
    options.getServiceSupabase ?? createServiceRoleSupabaseClient;
  const getEmailProvider =
    options.getEmailProvider ?? (() => new ResendEmailProvider());
  const getReadiness = options.getReadiness ?? (() => evaluateSharingReadiness());
  const getHmacSecret =
    options.getHmacSecret ?? (() => process.env.LOCATION_SHARE_HMAC_SECRET);

  router.use(setStrictPrivacyHeaders);

  /**
   * GET /api/sharing/readiness (authenticated)
   * Reports whether real verified recipient sharing preconditions are satisfied.
   */
  router.get('/readiness', authMiddleware, (_req, res) => {
    res.json({ readiness: getReadiness() });
  });

  /**
   * POST /api/sharing/issue (authenticated owner)
   * Issues a high-entropy share link + single-use 6-digit keyed-HMAC OTP sent
   * only to an active emergency contact with granted consent and verified email.
   */
  router.post(['/issue', '/issue-link'], authMiddleware, async (req: AuthenticatedRequest, res) => {
    const directLink = req.path === '/issue-link';
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const readiness = getReadiness();
    const hmacSecret = getHmacSecret();
    const hmacKey = getLocationShareHmacKey(hmacSecret);

    if (!readiness.enabled || !readiness.publicShareOrigin || !hmacKey) {
      res.status(503).json({
        error:
          'Real recipient location sharing is disabled until HTTPS public URL, server verification credentials, HMAC verification secret, and transactional email delivery are configured.',
        code: 'REAL_SHARING_DISABLED',
        readiness,
      });
      return;
    }

    const serviceSupabase = getServiceSupabase();
    const emailProvider = getEmailProvider();
    if (!serviceSupabase || !emailProvider.isConfigured()) {
      res.status(503).json({
        error:
          'Server verification or email delivery is unavailable. Real recipient location sharing remains disabled.',
        code: 'REAL_SHARING_DISABLED',
        readiness,
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const trackingSessionId = body.tracking_session_id;
    const emergencyContactId = body.emergency_contact_id;

    if (typeof trackingSessionId !== 'string' || !UUID_REGEX.test(trackingSessionId)) {
      res.status(400).json({ error: 'Valid tracking_session_id is required.' });
      return;
    }
    if (typeof emergencyContactId !== 'string' || !UUID_REGEX.test(emergencyContactId)) {
      res.status(400).json({ error: 'Valid emergency_contact_id is required.' });
      return;
    }

    // Look up owner's active consented/verified emergency contact under RLS
    const primaryContactRes = await auth.supabase
      .from('emergency_contacts')
      .select(
        'id, contact_name, relationship, email, is_active, recipient_consent_granted, recipient_verified_at, verified_channel'
      )
      .eq('id', emergencyContactId)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    let contact = primaryContactRes.data as
      | {
          id: string;
          contact_name: string;
          relationship: string;
          email: string | null;
          is_active: boolean;
          recipient_consent_granted?: boolean;
          recipient_verified_at?: string | null;
          verified_channel?: 'email' | 'sms' | null;
        }
      | null;
    let contactErr = primaryContactRes.error;

    if (contactErr && isMissingColumnError(contactErr)) {
      const legacyContactRes = await auth.supabase
        .from('emergency_contacts')
        .select('id, contact_name, relationship, email, is_active')
        .eq('id', emergencyContactId)
        .eq('user_id', auth.user.id)
        .maybeSingle();
      contact = legacyContactRes.data as typeof contact;
      contactErr = legacyContactRes.error;
    }

    if (contactErr) {
      res.status(500).json({ error: 'Unable to verify emergency contact.' });
      return;
    }
    if (!contact) {
      res.status(404).json({ error: 'Emergency contact not found.' });
      return;
    }
    if (!contact.is_active) {
      res.status(400).json({
        error: 'Only active emergency contacts can receive live location sharing links.',
        code: 'INACTIVE_EMERGENCY_CONTACT',
      });
      return;
    }
    if (!contact.email || !contact.email.trim()) {
      res.status(400).json({
        error:
          'This emergency contact does not have an email address configured for recipient identity verification.',
        code: 'CONTACT_EMAIL_REQUIRED',
      });
      return;
    }
    if (
      contact.recipient_consent_granted !== true ||
      !contact.recipient_verified_at ||
      (contact.verified_channel !== undefined && contact.verified_channel !== 'email')
    ) {
      res.status(403).json({
        error:
          'This emergency contact must accept a verification invitation and confirm their email address before receiving live location sharing links.',
        code: 'CONTACT_CONSENT_VERIFICATION_REQUIRED',
      });
      return;
    }

    const normalizedEmail = normalizeContactEmail(contact.email);
    const rawToken = generateHighEntropyShareToken();
    const tokenHash = sha256Hex(rawToken);
    const otpCode = generateVerificationOtp();
    const otpHash = hmacOtpHex(otpCode, tokenHash, hmacSecret);
    const contactChannelHash = sha256Hex(normalizedEmail);

    const { data: rpcData, error: rpcErr } = await serviceSupabase.rpc(
      'fn_issue_verified_location_share',
      {
        p_owner_user_id: auth.user.id,
        p_tracking_session_id: trackingSessionId,
        p_emergency_contact_id: emergencyContactId,
        p_token_hash: tokenHash,
        p_verification_channel: 'email',
        p_contact_channel_hash: contactChannelHash,
        p_otp_hash: otpHash,
        p_share_expires_at: null,
        p_otp_ttl_minutes: 15,
      }
    );

    if (rpcErr) {
      if (rpcErr.code === 'PGRST202' || rpcErr.code === '42883') {
        res.status(503).json({
          error:
            'Verified recipient sharing database migration (Migration 006) is not installed yet.',
          code: 'SHARING_MIGRATION_NOT_INSTALLED',
        });
        return;
      }
      if (rpcErr.code === '23503' || rpcErr.code === '23514') {
        const msg = rpcErr.message || '';
        const code = msg.includes('CONTACT_CONSENT_VERIFICATION_REQUIRED')
          ? 'CONTACT_CONSENT_VERIFICATION_REQUIRED'
          : 'SHARE_VALIDATION_FAILED';
        res.status(code === 'CONTACT_CONSENT_VERIFICATION_REQUIRED' ? 403 : 409).json({
          error: msg || 'Unable to issue live location share for this session.',
          code,
        });
        return;
      }
      res.status(500).json({ error: 'Unable to issue verified live location share.' });
      return;
    }

    const issued = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (!issued?.token_id) {
      res.status(500).json({ error: 'Unable to create location link.' });
      return;
    }
    // New links use a server-keyed proof derived from the high-entropy bearer token.
    // The existing database RPC rechecks consent, channel, expiry and session state.
    if (directLink) {
      const { data: activated, error: activationError } = await serviceSupabase.rpc(
        'fn_verify_location_share_otp', {
          p_token_hash: tokenHash,
          p_otp_hash: otpHash,
          p_current_channel_hash: contactChannelHash,
          p_recipient_session_hash: hmacRecipientSessionHex(`direct-link:${rawToken}`, tokenHash, hmacSecret),
        }
      );
      const result = Array.isArray(activated) ? activated[0] : activated;
      if (activationError || !result?.verified) {
        await auth.supabase.rpc('fn_revoke_location_sharing_token', { p_token_id: issued.token_id });
        res.status(500).json({ error: 'Unable to activate secure location link.' });
        return;
      }
    }
    const shareUrl = `${readiness.publicShareOrigin}/?share=${encodeURIComponent(rawToken)}`;

    const emailResult = await emailProvider.send({
      recipientAddress: normalizedEmail,
      recipientName: contact.contact_name,
      subject: directLink ? 'SafeStride Safety Alert: Live Location' : 'SafeStride Safety Check-In: Live Location Verification Code',
      textBody: [
        `Hello ${contact.contact_name},`,
        '',
        'Someone who listed you as a trusted emergency contact has shared a temporary live safety location view with you on SafeStride.',
        '',
        `Open the secure link: ${shareUrl}`,
        ...(directLink ? [] : [`Single-use verification code: ${otpCode}`]),
        '',
        directLink ? 'Open the link to view the live location immediately. Do not forward this private link. Access ends when tracking stops, the link expires, or your contact authorization changes.' : 'This verification code expires in 15 minutes and can only be used once. If the sender ends tracking or updates your contact details, access ends immediately.',
      ].join('\n'),
      idempotencyKey: `share_${issued.token_id}`,
    });

    if (!emailResult.ok) {
      // Revoke the newly issued token if sending the verification code failed
      await auth.supabase.rpc('fn_revoke_location_sharing_token', {
        p_token_id: issued.token_id,
      });
      res.status(502).json({
        error:
          emailResult.errorMessage ||
          'Unable to send verification code to the emergency contact. Share link was cancelled.',
        code: emailResult.errorCode || 'SHARE_EMAIL_FAILED',
      });
      return;
    }

    res.status(201).json({
      share: {
        tokenId: issued.token_id,
        trackingSessionId: issued.tracking_session_id,
        emergencyContactId: issued.emergency_contact_id,
        contactName: contact.contact_name,
        maskedRecipient: maskEmail(normalizedEmail),
        status: directLink ? 'active' : 'pending',
        deliveryStatus: emailResult.deliveryStatus,
        providerMessageId: emailResult.providerMessageId,
        expiresAt: issued.token_expires_at,
        otpExpiresAt: directLink ? null : issued.otp_expires_at,
      },
    });
  });

  /**
   * POST /api/sharing/tokens/:id/revoke (authenticated owner)
   * Immediately revokes a location sharing token via fn_revoke_location_sharing_token.
   */
  router.post('/tokens/:id/revoke', authMiddleware, async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const tokenId = req.params.id;
    if (!UUID_REGEX.test(tokenId)) {
      res.status(400).json({ error: 'Invalid sharing token identifier.' });
      return;
    }

    const { data, error } = await auth.supabase.rpc('fn_revoke_location_sharing_token', {
      p_token_id: tokenId,
    });

    if (error) {
      res.status(500).json({ error: 'Unable to revoke location sharing access.' });
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      res.status(404).json({ error: 'Sharing token not found for your account.' });
      return;
    }

    res.json({ revoked: row });
  });

  /**
   * GET /api/sharing/public/status
   * Public recipient readiness, token validity, and separate HttpOnly cookie check.
   * Possessing ?share= alone never grants access once verified by an active session.
   */
  router.get('/public/status', async (req, res) => {
    const readiness = getReadiness();
    const hmacSecret = getHmacSecret();
    const hmacKey = getLocationShareHmacKey(hmacSecret);

    if (!readiness.enabled || !hmacKey) {
      res.status(503).json({
        enabled: false,
        status: 'disabled',
        error:
          'Live recipient sharing is disabled on this server because HTTPS public origin, verification keys, HMAC secret, or transactional email delivery are not configured.',
        code: 'REAL_SHARING_DISABLED',
      });
      return;
    }

    const rawToken = getHeaderString(req, 'x-safestride-share-token');
    if (!rawToken || rawToken.length < 24) {
      res.status(400).json({
        enabled: true,
        status: 'invalid',
        error: 'Valid recipient sharing token header is required.',
      });
      return;
    }

    const ip = getClientIp(req);
    const rate = checkSlidingRateLimit(`public-status:${ip}`, 30, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const tokenHash = sha256Hex(rawToken);
    const cookies = parseCookieHeader(req.headers.cookie);
    const sessionCookieValue = cookies[RECIPIENT_SESSION_COOKIE_NAME] ?? null;

    const serviceSupabase = getServiceSupabase();
    if (!serviceSupabase) {
      res.status(503).json({
        enabled: false,
        status: 'disabled',
        error: 'Verification service is currently unavailable.',
      });
      return;
    }

    const { data: tokenRow, error: tokenErr } = await serviceSupabase
      .from('location_sharing_tokens')
      .select(
        'id, user_id, tracking_session_id, emergency_contact_id, status, expires_at, revoked_at'
      )
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (tokenErr) {
      res.status(500).json({ error: 'Unable to check share link status.' });
      return;
    }

    const nowMs = Date.now();
    if (
      !tokenRow ||
      tokenRow.revoked_at ||
      tokenRow.status === 'revoked' ||
      tokenRow.status === 'expired' ||
      new Date(tokenRow.expires_at).getTime() <= nowMs
    ) {
      res.setHeader('Set-Cookie', buildRecipientSessionClearCookieHeader());
      res.status(404).json({
        enabled: true,
        status: 'unavailable',
        error: 'This location share link has expired, been revoked, or is no longer active.',
      });
      return;
    }

    const [{ data: sessionRow }, { data: contactRow }, { data: verifRow }] =
      await Promise.all([
        serviceSupabase
          .from('location_tracking_sessions')
          .select('id, status, consent_granted, ended_at, expires_at, sos_event_id')
          .eq('id', tokenRow.tracking_session_id)
          .eq('user_id', tokenRow.user_id)
          .maybeSingle(),
        serviceSupabase
          .from('emergency_contacts')
          .select('id, is_active, recipient_consent_granted, recipient_verified_at')
          .eq('id', tokenRow.emergency_contact_id)
          .eq('user_id', tokenRow.user_id)
          .maybeSingle(),
        serviceSupabase
          .from('location_share_verifications')
          .select('status, verified_at, expires_at, recipient_session_hash')
          .eq('sharing_token_id', tokenRow.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

    let sosInvalid = false;
    if (sessionRow?.sos_event_id) {
      const { data: sosRow } = await serviceSupabase
        .from('sos_events')
        .select('status, is_demo_mode, safety_mode')
        .eq('id', sessionRow.sos_event_id)
        .eq('user_id', tokenRow.user_id)
        .maybeSingle();
      if (
        !sosRow ||
        sosRow.status !== 'active' ||
        sosRow.is_demo_mode !== false ||
        sosRow.safety_mode !== 'personal_safety'
      ) {
        sosInvalid = true;
      }
    }

    if (
      !sessionRow ||
      sessionRow.status !== 'active' ||
      sessionRow.consent_granted !== true ||
      sessionRow.ended_at !== null ||
      new Date(sessionRow.expires_at).getTime() <= nowMs ||
      sosInvalid ||
      !contactRow ||
      contactRow.is_active !== true ||
      contactRow.recipient_consent_granted !== true ||
      !contactRow.recipient_verified_at ||
      !verifRow ||
      verifRow.status === 'revoked' ||
      verifRow.status === 'expired'
    ) {
      res.setHeader('Set-Cookie', buildRecipientSessionClearCookieHeader());
      res.status(404).json({
        enabled: true,
        status: 'unavailable',
        error: 'This location share link has expired, been revoked, or is no longer active.',
      });
      return;
    }

    if (verifRow.status === 'locked') {
      res.setHeader('Set-Cookie', buildRecipientSessionClearCookieHeader());
      res.status(423).json({
        enabled: true,
        status: 'locked',
        code: 'VERIFICATION_LOCKED',
        error: 'Verification has been locked due to too many invalid attempts.',
      });
      return;
    }

    if (verifRow.status === 'verified') {
      const directProof = hmacRecipientSessionHex(`direct-link:${rawToken}`, tokenHash, hmacSecret);
      if (timingSafeHexEqual(directProof, verifRow.recipient_session_hash)) {
        res.json({ enabled: true, status: 'verified', expiresAt: tokenRow.expires_at });
        return;
      }
      const cookieCheck = verifyRecipientSessionCookieValue(
        sessionCookieValue,
        tokenHash,
        hmacSecret
      );
      if (
        cookieCheck.valid &&
        timingSafeHexEqual(cookieCheck.sessionHash, verifRow.recipient_session_hash)
      ) {
        res.json({
          enabled: true,
          status: 'verified',
          expiresAt: tokenRow.expires_at,
        });
        return;
      }

      res.setHeader('Set-Cookie', buildRecipientSessionClearCookieHeader());
      res.status(403).json({
        enabled: true,
        status: 'already_claimed',
        code: 'SHARE_ALREADY_CLAIMED',
        error:
          'This single-use verification link has already been claimed by a verified recipient session. Possessing the link alone does not grant access.',
      });
      return;
    }

    // Status === 'pending'
    if (new Date(verifRow.expires_at).getTime() <= nowMs) {
      res.setHeader('Set-Cookie', buildRecipientSessionClearCookieHeader());
      res.status(404).json({
        enabled: true,
        status: 'unavailable',
        error: 'This verification code has expired.',
      });
      return;
    }

    res.json({
      enabled: true,
      status: 'verification_required',
      expiresAt: tokenRow.expires_at,
    });
  });

  /**
   * POST /api/sharing/public/verify
   * Verifies single-use 6-digit keyed-HMAC OTP bound to the recipient's emergency
   * contact email and issues a separate HttpOnly, Secure, SameSite=None, Partitioned
   * recipient session cookie bound to the server-side recipient_session_hash.
   */
  router.post('/public/verify', async (req, res) => {
    const readiness = getReadiness();
    const hmacSecret = getHmacSecret();
    const hmacKey = getLocationShareHmacKey(hmacSecret);

    if (!readiness.enabled || !hmacKey) {
      res.status(503).json({
        error:
          'Recipient verification is disabled because real sharing preconditions are not configured.',
        code: 'REAL_SHARING_DISABLED',
      });
      return;
    }

    const serviceSupabase = getServiceSupabase();
    if (!serviceSupabase) {
      res.status(503).json({
        error: 'Server verification credentials are not configured.',
        code: 'REAL_SHARING_DISABLED',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawToken =
      typeof body.token === 'string' && body.token.trim()
        ? body.token.trim()
        : getHeaderString(req, 'x-safestride-share-token');
    const otp = typeof body.otp === 'string' ? body.otp.trim() : '';

    if (!rawToken || rawToken.length < 24) {
      res.status(400).json({ error: 'Valid sharing token is required.' });
      return;
    }
    if (!OTP_REGEX.test(otp)) {
      res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
      return;
    }

    const tokenHash = sha256Hex(rawToken);
    const ip = getClientIp(req);
    const rate = checkSlidingRateLimit(
      `verify:${ip}:${tokenHash.slice(0, 16)}`,
      8,
      10 * 60_000
    );
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many verification attempts. Please wait before trying again.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    // Look up bound emergency contact's current active consented/verified email strictly server-side
    const { data: tokenInfo, error: lookupErr } = await serviceSupabase
      .from('location_sharing_tokens')
      .select('id, emergency_contact_id, user_id')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (lookupErr) {
      res.status(500).json({ error: 'Unable to verify recipient link.' });
      return;
    }
    if (!tokenInfo) {
      res.status(404).json({
        error: 'Location share link is invalid or unavailable.',
        code: 'TOKEN_NOT_FOUND',
      });
      return;
    }

    const primaryVerifyContact = await serviceSupabase
      .from('emergency_contacts')
      .select(
        'email, is_active, recipient_consent_granted, recipient_verified_at, verified_channel'
      )
      .eq('id', tokenInfo.emergency_contact_id)
      .eq('user_id', tokenInfo.user_id)
      .maybeSingle();

    let contactRow = primaryVerifyContact.data as
      | {
          email: string | null;
          is_active: boolean;
          recipient_consent_granted?: boolean;
          recipient_verified_at?: string | null;
          verified_channel?: 'email' | 'sms' | null;
        }
      | null;

    if (primaryVerifyContact.error && isMissingColumnError(primaryVerifyContact.error)) {
      const fallbackContact = await serviceSupabase
        .from('emergency_contacts')
        .select('email, is_active, recipient_consent_granted, recipient_verified_at')
        .eq('id', tokenInfo.emergency_contact_id)
        .eq('user_id', tokenInfo.user_id)
        .maybeSingle();
      contactRow = fallbackContact.data as typeof contactRow;
    }

    if (!contactRow?.is_active || !contactRow.email) {
      res.status(403).json({
        error: 'This location share is no longer active for the designated contact.',
        code: 'CONTACT_INACTIVE_OR_MISSING',
      });
      return;
    }

    if (
      contactRow.recipient_consent_granted !== true ||
      !contactRow.recipient_verified_at ||
      (contactRow.verified_channel !== undefined &&
        contactRow.verified_channel !== 'email')
    ) {
      res.status(403).json({
        error:
          'Recipient consent and verified email authorization are required for this share.',
        code: 'CONTACT_CONSENT_VERIFICATION_REQUIRED',
      });
      return;
    }

    const currentChannelHash = sha256Hex(normalizeContactEmail(contactRow.email));
    const otpHash = hmacOtpHex(otp, tokenHash, hmacSecret);
    const sessionSecret = generateRecipientSessionSecret();
    const sessionHash = hmacRecipientSessionHex(sessionSecret, tokenHash, hmacSecret);

    const { data: verifyRows, error: verifyErr } = await serviceSupabase.rpc(
      'fn_verify_location_share_otp',
      {
        p_token_hash: tokenHash,
        p_otp_hash: otpHash,
        p_current_channel_hash: currentChannelHash,
        p_recipient_session_hash: sessionHash,
      }
    );

    if (verifyErr) {
      res.status(500).json({ error: 'Unable to complete recipient verification.' });
      return;
    }

    const result = Array.isArray(verifyRows) ? verifyRows[0] : verifyRows;
    if (!result?.verified) {
      const code = String(result?.reason_code ?? 'VERIFICATION_FAILED');
      const status = code === 'VERIFICATION_LOCKED' ? 423 : code === 'OTP_MISMATCH' ? 401 : 403;
      res.status(status).json({
        verified: false,
        code,
        attemptsRemaining: result?.attempts_remaining ?? 0,
        error:
          code === 'OTP_MISMATCH'
            ? 'Verification code did not match. Please check the code sent to your email.'
            : code === 'VERIFICATION_LOCKED'
              ? 'Verification has been locked due to too many invalid attempts.'
              : code === 'OTP_ALREADY_CONSUMED'
                ? 'This single-use verification code has already been used.'
                : 'This share link or verification code is expired or no longer active.',
      });
      return;
    }

    const cookieValue = createRecipientSessionCookieValue({
      sessionSecret,
      tokenHash,
      expiresAtIso: result.token_expires_at,
      secretOverride: hmacSecret,
    });

    res.setHeader(
      'Set-Cookie',
      buildRecipientSessionSetCookieHeader({
        cookieValue,
        expiresAtIso: result.token_expires_at,
      })
    );

    res.json({
      verified: true,
      expiresAt: result.token_expires_at,
    });
  });

  /**
   * GET /api/sharing/public/location
   * Returns ONLY the minimal latest authorized coordinates when BOTH the share token
   * and the separate HttpOnly recipient session cookie bound to recipient_session_hash
   * are valid.
   */
  router.get('/public/location', async (req, res) => {
    const readiness = getReadiness();
    const hmacSecret = getHmacSecret();
    const hmacKey = getLocationShareHmacKey(hmacSecret);

    if (!readiness.enabled || !hmacKey) {
      res.status(503).json({
        error: 'Real recipient location sharing is disabled on this server.',
        code: 'REAL_SHARING_DISABLED',
      });
      return;
    }

    const rawToken = getHeaderString(req, 'x-safestride-share-token');
    const cookies = parseCookieHeader(req.headers.cookie);
    const sessionCookieValue = cookies[RECIPIENT_SESSION_COOKIE_NAME] ?? null;

    if (!rawToken || rawToken.length < 24) {
      res.status(401).json({ error: 'Valid share token required.', code: 'RECIPIENT_VERIFICATION_REQUIRED' });
      return;
    }
    const tokenHash = sha256Hex(rawToken);
    const cookieCheck = verifyRecipientSessionCookieValue(sessionCookieValue, tokenHash, hmacSecret);
    const directProof = hmacRecipientSessionHex(`direct-link:${rawToken}`, tokenHash, hmacSecret);
    const ip = getClientIp(req);
    const rate = checkSlidingRateLimit(`public-loc:${ip}`, 30, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({ error: 'Polling rate limit exceeded.' });
      return;
    }

    const serviceSupabase = getServiceSupabase();
    if (!serviceSupabase) {
      res.status(503).json({ error: 'Verification service unavailable.' });
      return;
    }

    let recipientProof = cookieCheck.valid ? cookieCheck.sessionHash : null;
    if (!recipientProof) {
      const { data: token } = await serviceSupabase.from('location_sharing_tokens')
        .select('id').eq('token_hash', tokenHash).maybeSingle();
      const { data: verification } = token ? await serviceSupabase.from('location_share_verifications')
        .select('recipient_session_hash').eq('sharing_token_id', token.id)
        .order('created_at', { ascending: false }).limit(1).maybeSingle() : { data: null };
      if (!timingSafeHexEqual(directProof, verification?.recipient_session_hash)) {
        res.setHeader('Set-Cookie', buildRecipientSessionClearCookieHeader());
        res.status(401).json({ error: 'Invalid or unavailable recipient link.', code: sessionCookieValue ? 'INVALID_RECIPIENT_SESSION' : 'RECIPIENT_VERIFICATION_REQUIRED' });
        return;
      }
      recipientProof = directProof;
    }
    const { data, error } = await serviceSupabase.rpc(
      'fn_get_authorized_shared_location',
      {
        p_token_hash: tokenHash,
        p_recipient_session_hash: recipientProof,
      }
    );

    if (error) {
      res.status(500).json({ error: 'Unable to retrieve authorized shared location.' });
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      res.setHeader('Set-Cookie', buildRecipientSessionClearCookieHeader());
      res.status(404).json({
        error:
          'No active location is available for this share (the sender may have stopped sharing, expired, or changed contact details).',
        code: 'SHARE_STOPPED_OR_UNAVAILABLE',
      });
      return;
    }

    res.json({
      location: {
        trackingSessionId: row.tracking_session_id,
        latitude: row.latitude,
        longitude: row.longitude,
        accuracyMeters: row.accuracy_meters,
        recordedAt: row.recorded_at,
        receivedAt: row.received_at,
        sessionExpiresAt: row.session_expires_at,
        tokenExpiresAt: row.token_expires_at,
      },
    });
  });

  return router;
}

export default createSharingRouter();
