// Exchange Quote Request/Response
export interface ExchangeQuoteRequest {
  sourceAmount: number; // USD amount in cents
  destinationCurrency: string; // ISO 4217 currency code
  destinationCountry: string; // ISO 3166-1 alpha-2 country code
}

export interface ExchangeQuoteResponse {
  quoteId: string;
  status: QuoteStatus;
  sourceAmount: number;
  destinationCurrency: string;
  destinationAmount: number;
  exchangeRate: number;
  fees: FeeBreakdown;
  display: {
    sourceAmount: string; // e.g., "1.00 USD"
    destinationAmount: string; // e.g., "20.00 MXN"
    exchangeRate: string; // e.g., "20.10 MXN per USD"
    fees: {
      internal: {
        total: string;
        fees: Array<{
          name: string;
          amount: string;
          description: string;
          provider: string;
        }>;
      };
      onramp: {
        total: string;
        fees: Array<{
          name: string;
          amount: string;
          provider: string;
        }>;
      };
      offramp: {
        total: string;
        fees: Array<{
          name: string;
          amount: string;
          provider: string;
        }>;
      };
      total: string;
    };
  };
  estimatedDeliveryTime: string;
  expiresAt: string;
  createdAt: string;
}

import type { FeeBreakdown } from '@/shared/types';

export type { FeeBreakdown };

export type QuoteStatus = 'active' | 'expired' | 'confirmed' | 'cancelled';
