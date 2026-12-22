export interface NormalizedInternationalPhone {
  ok: true;
  e164: string;
  waDigits: string;
  display: string;
}

export interface InvalidInternationalPhone {
  ok: false;
  error: string;
}

export type PhoneValidationResult =
  | NormalizedInternationalPhone
  | InvalidInternationalPhone;

export type SmsPlatform = 'ios' | 'android' | 'default';

export const MAX_EXTERNAL_MESSAGE_LENGTH = 600;
export const MAX_CUSTOM_NOTE_LENGTH = 240;

const ALLOWED_PUNCTUATION_REGEX = /^[+\d\s().-]+$/;
const E164_DIGITS_REGEX = /^[1-9]\d{6,14}$/;
const SHORT_EMERGENCY_CODES = new Set(['110', '112', '911', '999', '116016']);

/**
 * Validates and normalizes an international telephone number for external
 * WhatsApp (`wa.me`) and SMS (`sms:`) redirection.
 *
 * Explicitly does NOT claim telephone ownership verification (email
 * verification in SafeStride never verifies phone ownership).
 */
export function normalizeInternationalPhone(raw: string | null | undefined): PhoneValidationResult {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'A contact telephone number is required.' };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'A contact telephone number is required.' };
  }

  if (!ALLOWED_PUNCTUATION_REGEX.test(trimmed)) {
    return {
      ok: false,
      error: 'Telephone number contains unsupported characters. Use digits, +, spaces, hyphens, or parentheses.',
    };
  }

  const compactDigits = trimmed.replace(/\D/g, '');
  if (SHORT_EMERGENCY_CODES.has(compactDigits)) {
    return {
      ok: false,
      error:
        'Use the direct emergency phone call links above for short emergency or helpline numbers instead of WhatsApp or SMS.',
    };
  }

  let normalized = trimmed.replace(/[\s().-]/g, '');
  if (normalized.startsWith('00')) {
    normalized = `+${normalized.slice(2)}`;
  }

  if (!normalized.startsWith('+')) {
    return {
      ok: false,
      error:
        'Include the international country code (for example +49 170 1234567) to open WhatsApp or SMS reliably.',
    };
  }

  const digits = normalized.slice(1);
  if (!E164_DIGITS_REGEX.test(digits)) {
    return {
      ok: false,
      error:
        'International telephone number must contain 7 to 15 digits after the country code and cannot start with 0.',
    };
  }

  return {
    ok: true,
    e164: `+${digits}`,
    waDigits: digits,
    display: trimmed,
  };
}

/**
 * Strips control characters (preserving newlines) and bounds length so
 * external messaging URLs remain safe and readable.
 */
export function sanitizeExternalMessageText(raw: string, maxLength = MAX_EXTERNAL_MESSAGE_LENGTH): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLength)
    .replace(/[\uD800-\uDFFF]/gu, "\uFFFD");
}

/**
 * Builds a calm, prefilled safety check-in message for manual confirmation in
 * WhatsApp or SMS. Intentionally excludes GPS coordinates, live sharing tokens,
 * email addresses, and account identifiers.
 */
export function buildEmergencyCheckInMessage(params: {
  contactName: string;
  customNote?: string;
  senderName?: string | null;
}): string {
  const safeContactName = sanitizeExternalMessageText(params.contactName, 80) || 'there';
  const safeSender = params.senderName ? sanitizeExternalMessageText(params.senderName, 60) : '';
  const safeNote = params.customNote
    ? sanitizeExternalMessageText(params.customNote, MAX_CUSTOM_NOTE_LENGTH)
    : '';

  const lines = [
    `Hi ${safeContactName},`,
    safeSender
      ? `This is ${safeSender}. I am sending a manual safety check-in using SafeStride.`
      : 'I am sending a manual safety check-in using SafeStride.',
    'Please check in with me when you see this message.',
  ];

  if (safeNote) {
    lines.push('', `Note: ${safeNote}`);
  }

  lines.push(
    '',
    'This message does not include live GPS coordinates or a private tracking link. If you cannot reach me and believe I am in immediate danger in Germany, please call 110 (Police) or 112 (Medical/Fire).'
  );

  return sanitizeExternalMessageText(lines.join('\n'), MAX_EXTERNAL_MESSAGE_LENGTH);
}

export function detectSmsPlatform(userAgent?: string): SmsPlatform {
  const ua = (
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  ).toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'default';
}

export function buildWhatsAppUrl(
  rawPhone: string | null | undefined,
  rawMessage: string
):
  | { ok: true; href: string; e164: string; message: string }
  | { ok: false; error: string } {
  const phone = normalizeInternationalPhone(rawPhone);
  if (!phone.ok) return phone;

  const message = sanitizeExternalMessageText(rawMessage);
  if (!message) {
    return { ok: false, error: 'Check-in message cannot be empty.' };
  }

  const href = `https://wa.me/${phone.waDigits}?text=${encodeURIComponent(message)}`;
  if (!isSafeExternalMessageHref(href)) {
    return { ok: false, error: 'Generated WhatsApp link failed safety validation.' };
  }

  return { ok: true, href, e164: phone.e164, message };
}

export function buildSmsUrl(
  rawPhone: string | null | undefined,
  rawMessage: string,
  platform: SmsPlatform = 'default'
):
  | { ok: true; href: string; e164: string; message: string; copyText: string }
  | { ok: false; error: string } {
  const phone = normalizeInternationalPhone(rawPhone);
  if (!phone.ok) return phone;

  const message = sanitizeExternalMessageText(rawMessage);
  if (!message) {
    return { ok: false, error: 'Check-in message cannot be empty.' };
  }

  const separator = platform === 'ios' ? '&' : '?';
  const href = `sms:${phone.e164}${separator}body=${encodeURIComponent(message)}`;
  if (!isSafeExternalMessageHref(href)) {
    return { ok: false, error: 'Generated SMS link failed safety validation.' };
  }

  return {
    ok: true,
    href,
    e164: phone.e164,
    message,
    copyText: `To: ${phone.e164}\n\n${message}`,
  };
}

/**
 * Strict scheme/host allowlist preventing javascript:, data:, or arbitrary URL
 * injection in external messaging anchors.
 */
export function isSafeExternalMessageHref(href: string): boolean {
  if (typeof href !== 'string') return false;
  if (href.startsWith('https://wa.me/')) {
    return /^https:\/\/wa\.me\/[1-9]\d{6,14}(\?text=[^#]*)?$/.test(href);
  }
  if (href.startsWith('sms:')) {
    return /^sms:\+[1-9]\d{6,14}([?&]body=[^#]*)?$/.test(href);
  }
  return false;
}
