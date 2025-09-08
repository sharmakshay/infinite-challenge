export interface PaymentRequest {
  idempotencyKey: string;
  amount: number; // USD amount in cents
  destinationCurrency: string; // ISO 4217 currency code
  destinationCountry: string; // ISO 3166-1 alpha-2 country code
  recipientInfo: {
    name: string;
    email: string;
    phone?: string;
    address?: {
      street: string;
      city: string;
      state?: string;
      postalCode: string;
      country: string;
    };
  };
  metadata?: Record<string, unknown>;
}

export interface PaymentResponse {
  id: string;
  status: PaymentStatus;
  amount: number;
  destinationCurrency: string;
  destinationAmount: number;
  fees: FeeBreakdown;
  exchangeRate: number;
  estimatedDeliveryTime: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeeBreakdown {
  internal: {
    baseFee: number;
    currencyConversionFee: number;
    destinationFee: number;
    total: number;
    totalPercentage: number;
  };
  onramp: {
    total: number;
    fees: Array<{
      name: string;
      amount: number;
      currency: string;
      provider: string;
      description?: string;
    }>;
  };
  offramp: {
    total: number;
    fees: Array<{
      name: string;
      amount: number;
      currency: string;
      provider: string;
      description?: string;
    }>;
  };
  total: number;
  totalPercentage: number;
}

export type PaymentStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface ExchangeRate {
  currency: string;
  rate: number;
  lastUpdated: string;
}

export interface WebhookEvent {
  id: string;
  type: WebhookEventType;
  data: unknown;
  timestamp: string;
  signature?: string;
}

export type WebhookEventType =
  | 'payment.created'
  | 'payment.processing'
  | 'payment.completed'
  | 'payment.failed'
  | 'payment.cancelled';

export interface OnrampProvider {
  name: string;
  collectUSD(amount: number, metadata?: Record<string, unknown>): Promise<OnrampResult>;
}

export interface OfframpProvider {
  name: string;
  payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<OfframpResult>;
}

export interface OnrampResult {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  fees?: number;
  metadata?: Record<string, unknown>;
}

export interface OfframpResult {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  currency: string;
  estimatedDeliveryTime?: string;
  fees?: number;
  metadata?: Record<string, unknown>;
}

export interface IdempotencyStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, ttl?: number): Promise<void>;
  exists(key: string): Promise<boolean>;
}
