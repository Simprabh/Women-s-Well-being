export type NotificationChannel = 'email' | 'sms';

export type TransactionalDeliveryStatus =
  | 'pending'
  | 'provider_accepted'
  | 'delivered'
  | 'failed'
  | 'skipped'
  | 'simulated';

export interface NotificationDispatchRequest {
  recipientAddress: string;
  recipientName: string;
  subject: string;
  textBody: string;
  idempotencyKey: string;
}

export interface NotificationDispatchResult {
  ok: boolean;
  configured: boolean;
  providerName: string;
  channel: NotificationChannel;
  deliveryStatus: TransactionalDeliveryStatus;
  providerMessageId: string | null;
  attemptsUsed: number;
  errorCode: string | null;
  errorMessage: string | null;
}

export interface NotificationProvider {
  readonly channel: NotificationChannel;
  readonly providerName: string;
  isConfigured(): boolean;
  send(request: NotificationDispatchRequest): Promise<NotificationDispatchResult>;
}

function isPlaceholderSecret(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith('YOUR_') ||
    trimmed.startsWith('MY_') ||
    trimmed.includes('re_placeholder')
  );
}

export function getResendEmailConfig(): { apiKey: string; fromEmail: string } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  if (isPlaceholderSecret(apiKey) || isPlaceholderSecret(fromEmail) || !apiKey || !fromEmail) {
    return null;
  }
  return { apiKey, fromEmail };
}

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

const MAX_TRANSIENT_RETRIES = 2;

export class ResendEmailProvider implements NotificationProvider {
  readonly channel: NotificationChannel = 'email';
  readonly providerName = 'resend';
  private readonly fetchImpl: FetchLike;
  private readonly configOverride?: { apiKey: string; fromEmail: string } | null;

  constructor(options?: {
    fetchImpl?: FetchLike;
    configOverride?: { apiKey: string; fromEmail: string } | null;
  }) {
    this.fetchImpl = options?.fetchImpl ?? fetch;
    this.configOverride = options?.configOverride;
  }

  isConfigured(): boolean {
    const cfg =
      this.configOverride !== undefined ? this.configOverride : getResendEmailConfig();
    return Boolean(cfg);
  }

  async send(request: NotificationDispatchRequest): Promise<NotificationDispatchResult> {
    const cfg =
      this.configOverride !== undefined ? this.configOverride : getResendEmailConfig();

    if (!cfg) {
      return {
        ok: false,
        configured: false,
        providerName: this.providerName,
        channel: this.channel,
        deliveryStatus: 'failed',
        providerMessageId: null,
        attemptsUsed: 0,
        errorCode: 'EMAIL_PROVIDER_NOT_CONFIGURED',
        errorMessage:
          'Transactional email provider (Resend) is not configured. No real notification was sent.',
      };
    }

    let lastStatus = 0;
    let lastErrorCode = 'PROVIDER_REQUEST_FAILED';
    let lastErrorMessage = 'Unable to deliver transactional email right now.';

    for (let attempt = 1; attempt <= MAX_TRANSIENT_RETRIES; attempt += 1) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        let response: Response;
        try {
          response = await this.fetchImpl('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cfg.apiKey}`,
              'Content-Type': 'application/json',
              'Idempotency-Key': request.idempotencyKey,
            },
            body: JSON.stringify({
              from: cfg.fromEmail,
              to: [request.recipientAddress],
              subject: request.subject,
              text: request.textBody,
            }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }

        lastStatus = response.status;
        const payload = (await response.json().catch(() => null)) as
          | { id?: string; name?: string; message?: string }
          | null;

        if (response.ok && payload?.id) {
          // Resend synchronous API confirms provider acceptance only; final inbox
          // delivery requires webhook confirmation before marking 'delivered'.
          return {
            ok: true,
            configured: true,
            providerName: this.providerName,
            channel: this.channel,
            deliveryStatus: 'provider_accepted',
            providerMessageId: payload.id,
            attemptsUsed: attempt,
            errorCode: null,
            errorMessage: null,
          };
        }

        lastErrorCode =
          payload?.name?.toUpperCase() || `HTTP_${response.status || 'ERROR'}`;
        lastErrorMessage =
          payload?.message ||
          `Transactional email provider rejected the request (status ${response.status}).`;

        // Only retry transient 5xx or 429 responses
        if (lastStatus !== 429 && lastStatus < 500) {
          return {
            ok: false,
            configured: true,
            providerName: this.providerName,
            channel: this.channel,
            deliveryStatus: 'failed',
            providerMessageId: null,
            attemptsUsed: attempt,
            errorCode: lastErrorCode,
            errorMessage: lastErrorMessage,
          };
        }
      } catch (err) {
        lastErrorCode =
          err instanceof Error && err.name === 'AbortError'
            ? 'PROVIDER_TIMEOUT'
            : 'PROVIDER_NETWORK_ERROR';
        lastErrorMessage = 'Transactional email provider could not be reached.';
      }
    }

    return {
      ok: false,
      configured: true,
      providerName: this.providerName,
      channel: this.channel,
      deliveryStatus: 'failed',
      providerMessageId: null,
      attemptsUsed: MAX_TRANSIENT_RETRIES,
      errorCode: lastErrorCode,
      errorMessage: lastErrorMessage,
    };
  }
}

/**
 * Clean extension placeholder for future SMS gateway integration.
 * Always reports unconfigured and never simulates real SMS delivery.
 */
export class SmsPlaceholderProvider implements NotificationProvider {
  readonly channel: NotificationChannel = 'sms';
  readonly providerName = 'sms_unconfigured';

  isConfigured(): boolean {
    return false;
  }

  async send(): Promise<NotificationDispatchResult> {
    return {
      ok: false,
      configured: false,
      providerName: this.providerName,
      channel: this.channel,
      deliveryStatus: 'failed',
      providerMessageId: null,
      attemptsUsed: 0,
      errorCode: 'SMS_PROVIDER_NOT_CONFIGURED',
      errorMessage:
        'SMS gateway delivery is not configured in this deployment. Configure a verified email contact or call emergency numbers directly.',
    };
  }
}

export function getNotificationProvidersStatus(): {
  emailConfigured: boolean;
  emailProvider: string;
  smsConfigured: boolean;
  smsProvider: string;
} {
  const emailCfg = getResendEmailConfig();
  return {
    emailConfigured: Boolean(emailCfg),
    emailProvider: emailCfg ? 'resend' : 'unconfigured',
    smsConfigured: false,
    smsProvider: 'unconfigured',
  };
}
