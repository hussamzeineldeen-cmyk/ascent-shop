export type CurrencyCode = 'USD' | 'IQD';

export type PaymentStatus =
  | 'pending'
  | 'authorized'
  | 'captured'
  | 'cod_pending_collection'
  | 'cod_collected'
  | 'failed'
  | 'canceled'
  | 'refunded';

export interface CreatePaymentSessionInput {
  orderId: string;
  amountMinor: number;
  currency: CurrencyCode;
  idempotencyKey: string;
  customerEmail: string;
  customerPhone: string;
  locale: 'en' | 'ar' | 'ckb';
  returnUrl?: string;
  cancelUrl?: string;
  metadata?: Record<string, string>;
}

export interface PaymentSessionResult {
  providerId: string;
  providerReference: string;
  status: PaymentStatus;
  redirectUrl?: string;
  clientPayload?: Record<string, unknown>;
}

export interface WebhookVerificationInput {
  rawBody: string;
  headers: Record<string, string | string[] | undefined>;
}

export interface VerifiedWebhookEvent {
  eventId: string;
  providerReference: string;
  orderId?: string;
  status: PaymentStatus;
  amountMinor?: number;
  currency?: CurrencyCode;
  rawEvent: unknown;
}

export interface RefundInput {
  providerReference: string;
  amountMinor: number;
  currency: CurrencyCode;
  idempotencyKey: string;
  reason?: string;
}

export interface RefundResult {
  refundReference: string;
  status: 'pending' | 'succeeded' | 'failed';
}

/**
 * Replaceable payment provider adapter (P1-08).
 * Implemented by COD first, then Iraqi PSPs (ZainCash, FastPay, Qi Card) and international PSPs.
 */
export interface PaymentProviderAdapter {
  readonly providerId: string;
  readonly supportsOnlineRedirect: boolean;
  readonly supportsRefunds: boolean;

  createSession(input: CreatePaymentSessionInput): Promise<PaymentSessionResult>;
  getPaymentStatus(providerReference: string): Promise<PaymentStatus>;
  verifyWebhook(input: WebhookVerificationInput): Promise<VerifiedWebhookEvent>;
  refund(input: RefundInput): Promise<RefundResult>;
}
