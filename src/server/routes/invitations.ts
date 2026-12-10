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
  checkSlidingRateLimit,
  evaluateSharingReadiness,
  generateHighEntropyShareToken,
  generateVerificationOtp,
  getContactInvitationTtlHours,
  getLocationShareHmacKey,
  hmacContactInviteOtpHex,
  maskEmail,
  normalizeContactEmail,
  sha256Hex,
  type SharingReadiness,
} from '../lib/locationSharingService.js';

export interface ContactInvitationsRouterOptions {
  authMiddleware?: RequestHandler;
  getServiceSupabase?: () => SupabaseClient | null;
  getEmailProvider?: () => NotificationProvider;
  getReadiness?: () => SharingReadiness;
  getHmacSecret?: () => string | undefined;
  getTtlHours?: () => number;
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

function isRpcMissingError(error: { code?: string; message?: string }): boolean {
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

function extractFirstName(fullName: string | null | undefined, fallback: string): string {
  if (!fullName || typeof fullName !== 'string') return fallback;
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return fallback;
  const firstToken = cleaned.split(' ')[0]?.slice(0, 40);
  return firstToken || fallback;
}

export function createContactInvitationsRouter(
  options: ContactInvitationsRouterOptions = {}
): Router {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;
  const getServiceSupabase =
    options.getServiceSupabase ?? createServiceRoleSupabaseClient;
  const getEmailProvider =
    options.getEmailProvider ?? (() => new ResendEmailProvider());
  const getReadiness = options.getReadiness ?? (() => evaluateSharingReadiness());
  const getHmacSecret =
    options.getHmacSecret ?? (() => process.env.LOCATION_SHARE_HMAC_SECRET);
  const getTtlHours =
    options.getTtlHours ?? (() => getContactInvitationTtlHours());

  router.use(setStrictPrivacyHeaders);

  /**
   * GET /api/contact-invitations/readiness (authenticated)
   * Reports whether onboarding email invitations can be delivered & verified.
   */
  router.get('/readiness', authMiddleware, (_req, res) => {
    res.json({
      readiness: getReadiness(),
      ttlHours: getTtlHours(),
    });
  });

  /**
   * POST /api/contact-invitations/issue (authenticated owner)
   * Explicitly sends a one-time onboarding verification invitation to an active
   * emergency contact via email. Never called automatically on contact save.
   */
  router.post('/issue', authMiddleware, async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const emergencyContactId = body.emergency_contact_id;
    const requestedChannel =
      body.channel === undefined ? 'email' : body.channel;

    if (typeof emergencyContactId !== 'string' || !UUID_REGEX.test(emergencyContactId)) {
      res.status(400).json({ error: 'Valid emergency_contact_id is required.' });
      return;
    }

    if (requestedChannel !== 'email') {
      res.status(400).json({
        error:
          'Only email contact verification invitations are supported in this deployment. SMS onboarding requires a configured SMS provider.',
        code: 'SMS_CHANNEL_UNSUPPORTED',
      });
      return;
    }

    const readiness = getReadiness();
    const hmacSecret = getHmacSecret();
    const hmacKey = getLocationShareHmacKey(hmacSecret);
    const serviceSupabase = getServiceSupabase();
    const emailProvider = getEmailProvider();

    if (
      !readiness.enabled ||
      !readiness.publicShareOrigin ||
      !hmacKey ||
      !serviceSupabase ||
      !emailProvider.isConfigured()
    ) {
      res.status(503).json({
        error:
          'Emergency contact verification invitations require a public HTTPS origin, server verification credentials, HMAC secret, and configured transactional email delivery.',
        code: 'ONBOARDING_EMAIL_DISABLED',
        readiness,
      });
      return;
    }

    const rate = checkSlidingRateLimit(`invite-issue:${auth.user.id}`, 15, 15 * 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many invitation requests. Please wait a few minutes before sending another.',
        code: 'RATE_LIMITED',
      });
      return;
    }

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
          verified_channel?: string | null;
        }
      | null;
    let contactErr = primaryContactRes.error;

    if (contactErr && isMissingColumnError(contactErr)) {
      const fallbackRes = await auth.supabase
        .from('emergency_contacts')
        .select('id, contact_name, relationship, email, is_active')
        .eq('id', emergencyContactId)
        .eq('user_id', auth.user.id)
        .maybeSingle();
      contact = fallbackRes.data as typeof contact;
      contactErr = fallbackRes.error;
    }

    if (contactErr) {
      res.status(500).json({ error: 'Unable to load emergency contact.' });
      return;
    }
    if (!contact) {
      res.status(404).json({ error: 'Emergency contact not found.' });
      return;
    }
    if (!contact.is_active) {
      res.status(400).json({
        error: 'Activate this emergency contact before sending a verification invitation.',
        code: 'INACTIVE_EMERGENCY_CONTACT',
      });
      return;
    }
    if (!contact.email || !contact.email.trim()) {
      res.status(400).json({
        error:
          'Add an email address to this emergency contact before sending an email verification invitation.',
        code: 'CONTACT_EMAIL_REQUIRED',
      });
      return;
    }
    if (
      contact.recipient_consent_granted === true &&
      Boolean(contact.recipient_verified_at) &&
      contact.verified_channel === 'email'
    ) {
      res.status(409).json({
        error: 'This emergency contact has already granted consent and verified their email address.',
        code: 'CONTACT_ALREADY_VERIFIED',
      });
      return;
    }

    const { data: profileRow } = await auth.supabase
      .from('user_profiles')
      .select('full_name')
      .eq('id', auth.user.id)
      .maybeSingle();

    const requesterFirstName = extractFirstName(
      (profileRow as { full_name?: string } | null)?.full_name,
      'A SafeStride user'
    );
    const normalizedEmail = normalizeContactEmail(contact.email);
    const contactChannelHash = sha256Hex(normalizedEmail);
    const rawToken = generateHighEntropyShareToken();
    const tokenHash = sha256Hex(rawToken);
    const otpCode = generateVerificationOtp();
    const otpHash = hmacContactInviteOtpHex(otpCode, tokenHash, hmacSecret);
    const ttlHours = Math.min(72, Math.max(1, getTtlHours()));

    const { data: rpcData, error: rpcErr } = await serviceSupabase.rpc(
      'fn_issue_emergency_contact_invitation',
      {
        p_owner_user_id: auth.user.id,
        p_emergency_contact_id: contact.id,
        p_channel: 'email',
        p_contact_channel_hash: contactChannelHash,
        p_token_hash: tokenHash,
        p_otp_hash: otpHash,
        p_ttl_hours: ttlHours,
      }
    );

    if (rpcErr) {
      if (isRpcMissingError(rpcErr)) {
        res.status(503).json({
          error:
            'Emergency contact onboarding requires Migration 006 (fn_issue_emergency_contact_invitation), which has not been installed yet.',
          code: 'ONBOARDING_MIGRATION_NOT_INSTALLED',
        });
        return;
      }
      if (rpcErr.code === '23503') {
        res.status(404).json({ error: 'Emergency contact not found for your account.' });
        return;
      }
      if (rpcErr.code === '23514') {
        const msg = rpcErr.message || '';
        const code = msg.includes('CONTACT_ALREADY_VERIFIED')
          ? 'CONTACT_ALREADY_VERIFIED'
          : msg.includes('INACTIVE_EMERGENCY_CONTACT')
            ? 'INACTIVE_EMERGENCY_CONTACT'
            : 'INVITATION_VALIDATION_FAILED';
        res.status(409).json({ error: msg || 'Unable to issue contact invitation.', code });
        return;
      }
      res.status(500).json({ error: 'Unable to issue emergency contact invitation.' });
      return;
    }

    const issued = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as
      | {
          invitation_id: string;
          emergency_contact_id: string;
          channel: 'email' | 'sms';
          status: string;
          expires_at: string;
          created_at: string;
        }
      | undefined
      | null;

    if (!issued?.invitation_id) {
      res.status(500).json({ error: 'Invitation issuance did not return an invitation record.' });
      return;
    }

    const inviteUrl = `${readiness.publicShareOrigin}/?invite=${encodeURIComponent(rawToken)}`;

    const emailResult = await emailProvider.send({
      recipientAddress: normalizedEmail,
      recipientName: contact.contact_name,
      subject: `SafeStride Trusted Emergency Contact Invitation from ${requesterFirstName}`,
      textBody: [
        `Hello ${extractFirstName(contact.contact_name, 'there')},`,
        '',
        `${requesterFirstName} (${contact.relationship}) listed you as a trusted emergency contact on SafeStride.`,
        '',
        'Before any emergency safety check-in alerts or live location sharing links can be sent to your email, your explicit one-time confirmation is required. SafeStride does not automatically dial emergency services; you do not need a SafeStride account to respond.',
        '',
        `Review details and Accept or Decline here: ${inviteUrl}`,
        '',
        `Single-use 6-digit verification code (enter only if you choose Accept): ${otpCode}`,
        '',
        `This invitation expires in ${ttlHours} hour(s). If you do not recognize this request, simply open the link and choose Decline—or ignore this email and no alerts will ever be sent to you.`,
      ].join('\n'),
      idempotencyKey: `eci_${issued.invitation_id}`,
    });

    if (!emailResult.ok) {
      await auth.supabase.rpc('fn_cancel_emergency_contact_invitation', {
        p_invitation_id: issued.invitation_id,
      });
      res.status(502).json({
        error:
          emailResult.errorMessage ||
          'Unable to deliver invitation email to this contact. The pending invitation was cancelled.',
        code: emailResult.errorCode || 'INVITATION_EMAIL_FAILED',
      });
      return;
    }

    res.status(201).json({
      invitation: {
        id: issued.invitation_id,
        emergencyContactId: issued.emergency_contact_id,
        channel: issued.channel,
        status: issued.status,
        maskedRecipient: maskEmail(normalizedEmail),
        deliveryStatus: emailResult.deliveryStatus,
        providerMessageId: emailResult.providerMessageId,
        expiresAt: issued.expires_at,
        createdAt: issued.created_at,
      },
    });
  });

  /**
   * POST /api/contact-invitations/:id/cancel (authenticated owner)
   * Cancels an open pending invitation owned by the caller.
   */
  router.post('/:id/cancel', authMiddleware, async (req: AuthenticatedRequest, res) => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const invitationId = req.params.id;
    if (!UUID_REGEX.test(invitationId)) {
      res.status(400).json({ error: 'Invalid invitation identifier.' });
      return;
    }

    const { data, error } = await auth.supabase.rpc(
      'fn_cancel_emergency_contact_invitation',
      { p_invitation_id: invitationId }
    );

    if (error) {
      if (isRpcMissingError(error)) {
        res.status(503).json({
          error: 'Emergency contact onboarding requires Migration 006.',
          code: 'ONBOARDING_MIGRATION_NOT_INSTALLED',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to cancel invitation.' });
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      res.status(404).json({ error: 'Invitation not found for your account.' });
      return;
    }

    res.json({ cancelled: row });
  });

  /**
   * GET /api/contact-invitations/public/status
   * Safe read-only status check for recipients opening an ?invite= link.
   * NEVER auto-accepts or mutates state so email security scanners cannot trigger consent.
   */
  router.get('/public/status', async (req, res) => {
    const readiness = getReadiness();
    const hmacSecret = getHmacSecret();
    const hmacKey = getLocationShareHmacKey(hmacSecret);
    const serviceSupabase = getServiceSupabase();

    if (!readiness.enabled || !hmacKey || !serviceSupabase) {
      res.status(503).json({
        enabled: false,
        error:
          'Emergency contact verification is disabled on this server until HTTPS public origin, verification credentials, HMAC secret, and transactional email delivery are configured.',
        code: 'ONBOARDING_DISABLED',
      });
      return;
    }

    const rawToken = getHeaderString(req, 'x-safestride-invite-token');
    if (!rawToken || rawToken.length < 24) {
      res.status(400).json({
        enabled: true,
        error: 'Valid invitation token header is required.',
        code: 'INVALID_INVITATION_TOKEN',
      });
      return;
    }

    const ip = getClientIp(req);
    const rate = checkSlidingRateLimit(`invite-status:${ip}`, 30, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const tokenHash = sha256Hex(rawToken);
    const { data: inviteRow, error: inviteErr } = await serviceSupabase
      .from('emergency_contact_invitations')
      .select(
        'id, user_id, emergency_contact_id, channel, contact_channel_hash, attempt_count, status, expires_at'
      )
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (inviteErr) {
      res.status(500).json({ error: 'Unable to check invitation status.' });
      return;
    }

    if (!inviteRow) {
      res.status(404).json({
        enabled: true,
        error: 'This invitation link is invalid or could not be found.',
        code: 'INVITATION_NOT_FOUND',
      });
      return;
    }

    const [{ data: contactRow }, { data: profileRow }] = await Promise.all([
      serviceSupabase
        .from('emergency_contacts')
        .select('contact_name, relationship, email, is_active')
        .eq('id', inviteRow.emergency_contact_id)
        .eq('user_id', inviteRow.user_id)
        .maybeSingle(),
      serviceSupabase
        .from('user_profiles')
        .select('full_name')
        .eq('id', inviteRow.user_id)
        .maybeSingle(),
    ]);

    const typedContact = contactRow as
      | {
          contact_name?: string;
          relationship?: string;
          email?: string | null;
          is_active?: boolean;
        }
      | null;

    let effectiveStatus = String(inviteRow.status);
    const nowMs = Date.now();
    if (effectiveStatus === 'pending') {
      if (new Date(String(inviteRow.expires_at)).getTime() <= nowMs) {
        effectiveStatus = 'expired';
      } else if (!typedContact?.is_active) {
        effectiveStatus = 'cancelled';
      } else if (
        !typedContact.email ||
        sha256Hex(normalizeContactEmail(typedContact.email)) !==
          inviteRow.contact_channel_hash
      ) {
        effectiveStatus = 'superseded';
      }
    }

    res.json({
      enabled: true,
      status: effectiveStatus,
      requesterFirstName: extractFirstName(
        (profileRow as { full_name?: string } | null)?.full_name,
        'Your trusted contact'
      ),
      relationship: typedContact?.relationship || 'Emergency contact',
      contactFirstName: extractFirstName(typedContact?.contact_name, 'Trusted contact'),
      maskedEmail: maskEmail(typedContact?.email),
      channel: inviteRow.channel,
      expiresAt: inviteRow.expires_at,
      attemptsRemaining: Math.max(0, 5 - Number(inviteRow.attempt_count ?? 0)),
    });
  });

  /**
   * POST /api/contact-invitations/public/respond
   * Explicitly records Accept (with OTP + consent checkbox) or Decline without
   * requiring a SafeStride account.
   */
  router.post('/public/respond', async (req, res) => {
    const readiness = getReadiness();
    const hmacSecret = getHmacSecret();
    const hmacKey = getLocationShareHmacKey(hmacSecret);
    const serviceSupabase = getServiceSupabase();

    if (!readiness.enabled || !hmacKey || !serviceSupabase) {
      res.status(503).json({
        error:
          'Emergency contact verification is disabled on this server until HTTPS public origin, verification credentials, HMAC secret, and transactional email delivery are configured.',
        code: 'ONBOARDING_DISABLED',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawToken =
      typeof body.token === 'string' && body.token.trim()
        ? body.token.trim()
        : getHeaderString(req, 'x-safestride-invite-token');
    const decision = body.decision;

    if (!rawToken || rawToken.length < 24) {
      res.status(400).json({ error: 'Valid invitation token is required.' });
      return;
    }
    if (decision !== 'accept' && decision !== 'decline') {
      res.status(400).json({ error: 'Decision must be accept or decline.' });
      return;
    }

    const tokenHash = sha256Hex(rawToken);
    const ip = getClientIp(req);
    const rate = checkSlidingRateLimit(
      `invite-respond:${ip}:${tokenHash.slice(0, 16)}`,
      10,
      10 * 60_000
    );
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        error: 'Too many responses attempted. Please wait a few minutes before retrying.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    let otpCode = '';
    if (decision === 'accept') {
      if (body.consent_accepted !== true) {
        res.status(400).json({
          error:
            'Please confirm the explicit consent checkbox before accepting this emergency contact invitation.',
          code: 'CONSENT_REQUIRED',
        });
        return;
      }
      otpCode = typeof body.otp === 'string' ? body.otp.trim() : '';
      if (!OTP_REGEX.test(otpCode)) {
        res.status(400).json({
          error: 'Enter the 6-digit single-use verification code sent to your email.',
          code: 'INVALID_OTP_FORMAT',
        });
        return;
      }
    }

    const { data: inviteRow, error: lookupErr } = await serviceSupabase
      .from('emergency_contact_invitations')
      .select('id, user_id, emergency_contact_id, channel')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (lookupErr) {
      res.status(500).json({ error: 'Unable to look up invitation.' });
      return;
    }
    if (!inviteRow) {
      res.status(404).json({
        error: 'Invitation link is invalid or could not be found.',
        code: 'INVITATION_NOT_FOUND',
      });
      return;
    }

    const [{ data: contactRow }, { data: profileRow }] = await Promise.all([
      serviceSupabase
        .from('emergency_contacts')
        .select('contact_name, email')
        .eq('id', inviteRow.emergency_contact_id)
        .eq('user_id', inviteRow.user_id)
        .maybeSingle(),
      serviceSupabase
        .from('user_profiles')
        .select('full_name')
        .eq('id', inviteRow.user_id)
        .maybeSingle(),
    ]);

    const typedContact = contactRow as
      | { contact_name?: string; email?: string | null }
      | null;
    const normalizedEmail = typedContact?.email
      ? normalizeContactEmail(typedContact.email)
      : null;
    const currentChannelHash = normalizedEmail ? sha256Hex(normalizedEmail) : null;

    const rawWithdrawToken =
      decision === 'accept' ? generateHighEntropyShareToken() : null;
    const withdrawTokenHash = rawWithdrawToken
      ? sha256Hex(rawWithdrawToken)
      : null;
    const otpHash =
      decision === 'accept'
        ? hmacContactInviteOtpHex(otpCode, tokenHash, hmacSecret)
        : null;

    const { data: respRows, error: respErr } = await serviceSupabase.rpc(
      'fn_respond_emergency_contact_invitation',
      {
        p_token_hash: tokenHash,
        p_decision: decision,
        p_otp_hash: otpHash,
        p_current_channel_hash: currentChannelHash,
        p_withdrawal_token_hash: withdrawTokenHash,
      }
    );

    if (respErr) {
      res.status(500).json({ error: 'Unable to process invitation response.' });
      return;
    }

    const result = (Array.isArray(respRows) ? respRows[0] : respRows) as
      | {
          succeeded?: boolean;
          reason_code?: string;
          invitation_id?: string;
          emergency_contact_id?: string;
          attempts_remaining?: number;
        }
      | undefined
      | null;

    if (!result?.succeeded) {
      const code = String(result?.reason_code ?? 'INVITATION_RESPONSE_FAILED');
      const status =
        code === 'VERIFICATION_LOCKED'
          ? 423
          : code === 'OTP_MISMATCH'
            ? 401
            : code === 'INVITATION_NOT_FOUND'
              ? 404
              : 409;

      const messageByCode: Record<string, string> = {
        OTP_MISMATCH:
          'Verification code did not match. Please double-check the 6-digit code in your invitation email.',
        VERIFICATION_LOCKED:
          'Verification has been locked due to too many invalid code attempts. Ask your contact to send a new invitation.',
        INVITATION_EXPIRED:
          'This invitation has expired. Ask your contact to send a new invitation.',
        INVITATION_SUPERSEDED:
          'This invitation was replaced by a newer invitation or contact update.',
        INVITATION_CANCELLED: 'This invitation was cancelled by the sender.',
        INVITATION_ALREADY_USED:
          'This single-use invitation has already been confirmed.',
        INVITATION_ALREADY_DECLINED: 'This invitation has already been declined.',
        CONSENT_WITHDRAWN: 'Consent for this invitation has already been withdrawn.',
        CONTACT_CHANNEL_CHANGED:
          'The contact email address changed after this invitation was issued.',
      };

      res.status(status).json({
        succeeded: false,
        code,
        attemptsRemaining: result?.attempts_remaining ?? 0,
        error:
          messageByCode[code] ||
          'This invitation can no longer be completed. Please contact the person who invited you.',
      });
      return;
    }

    if (decision === 'decline') {
      res.json({
        succeeded: true,
        decision: 'decline',
        reasonCode: 'DECLINED',
        message:
          'You have declined this emergency contact invitation. No SafeStride alerts or location sharing links will be sent to you.',
      });
      return;
    }

    const withdrawUrl =
      readiness.publicShareOrigin && rawWithdrawToken
        ? `${readiness.publicShareOrigin}/?withdraw=${encodeURIComponent(rawWithdrawToken)}`
        : null;

    let confirmationEmailSent = false;
    const emailProvider = getEmailProvider();
    if (normalizedEmail && withdrawUrl && emailProvider.isConfigured()) {
      const requesterFirst = extractFirstName(
        (profileRow as { full_name?: string } | null)?.full_name,
        'Your trusted contact'
      );
      const confirmSend = await emailProvider
        .send({
          recipientAddress: normalizedEmail,
          recipientName: typedContact?.contact_name || 'Trusted Contact',
          subject: 'SafeStride Trusted Contact Consent Confirmed (Withdrawal Link Inside)',
          textBody: [
            `Hello ${extractFirstName(typedContact?.contact_name, 'there')},`,
            '',
            `You have confirmed consent to act as a verified email emergency contact for ${requesterFirst} on SafeStride.`,
            '',
            'You can withdraw your consent and stop future alerts or live location shares at any time using this personal withdrawal link:',
            withdrawUrl,
          ].join('\n'),
          idempotencyKey: `eci_confirm_${result.invitation_id ?? tokenHash.slice(0, 12)}`,
        })
        .catch(() => null);
      confirmationEmailSent = Boolean(confirmSend?.ok);
    }

    res.json({
      succeeded: true,
      decision: 'accept',
      reasonCode: 'ACCEPTED',
      verifiedChannel: inviteRow.channel,
      withdrawUrl,
      confirmationEmailSent,
    });
  });

  /**
   * POST /api/contact-invitations/public/withdraw
   * Recipient-controlled consent withdrawal using their personal withdrawal token.
   */
  router.post('/public/withdraw', async (req, res) => {
    const readiness = getReadiness();
    const serviceSupabase = getServiceSupabase();

    if (!readiness.serviceRoleConfigured || !serviceSupabase) {
      res.status(503).json({
        error: 'Consent withdrawal service is unavailable on this server.',
        code: 'SERVICE_UNAVAILABLE',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawToken =
      typeof body.token === 'string' && body.token.trim()
        ? body.token.trim()
        : getHeaderString(req, 'x-safestride-withdraw-token');

    if (!rawToken || rawToken.length < 24) {
      res.status(400).json({
        error: 'Valid consent withdrawal token is required.',
        code: 'INVALID_WITHDRAWAL_TOKEN',
      });
      return;
    }

    const ip = getClientIp(req);
    const rate = checkSlidingRateLimit(`invite-withdraw:${ip}`, 15, 10 * 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }

    const withdrawHash = sha256Hex(rawToken);
    const { data, error } = await serviceSupabase.rpc(
      'fn_withdraw_emergency_contact_consent',
      { p_withdrawal_token_hash: withdrawHash }
    );

    if (error) {
      res.status(500).json({ error: 'Unable to withdraw consent right now.' });
      return;
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | {
          withdrawn?: boolean;
          reason_code?: string;
        }
      | undefined
      | null;

    const code = String(row?.reason_code ?? 'WITHDRAWAL_FAILED');
    if (row?.withdrawn) {
      res.json({
        withdrawn: true,
        alreadyWithdrawn: false,
        reasonCode: code,
        message:
          'Your consent has been withdrawn. You will no longer receive emergency notifications or live location shares for this contact relationship.',
      });
      return;
    }

    if (code === 'CONSENT_ALREADY_WITHDRAWN') {
      res.json({
        withdrawn: false,
        alreadyWithdrawn: true,
        reasonCode: code,
        message: 'Consent for this emergency contact relationship has already been withdrawn.',
      });
      return;
    }

    if (code === 'WITHDRAWAL_TOKEN_NOT_FOUND') {
      res.status(404).json({
        withdrawn: false,
        code,
        error: 'Withdrawal link is invalid or was not found.',
      });
      return;
    }

    res.status(409).json({
      withdrawn: false,
      code,
      error: 'Consent withdrawal is unavailable for this invitation.',
    });
  });

  return router;
}

export default createContactInvitationsRouter();
