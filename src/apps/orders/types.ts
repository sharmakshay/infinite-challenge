// Exchange Order Confirmation/Response
export interface ExchangeOrderConfirmation {
  quoteId: string;
  idempotencyKey?: string;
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
}

export interface ExchangeOrderResponse {
  orderId: string;
  quoteId: string;
  status: ExchangeOrderStatus;
  sourceAmount: number;
  destinationCurrency: string;
  finalDestinationAmount: number;
  exchangeRate: number;
  fees: FeeBreakdown;
  estimatedDeliveryTime: string;
  executedAt?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

import type { FeeBreakdown } from '@/shared/types';

export type { FeeBreakdown };

export type ExchangeOrderStatus =
  | 'quote_pending'
  | 'quote_expired'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';
