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
  stablecoinConversion?: {
    stablecoin: string;
    amount: number;
    rate: number;
    fees: {
      conversion: number;
      network: number;
      total: number;
    };
  };
  estimatedDeliveryTime: string;
  expiresAt: string;
  createdAt: string;
}

import type { FeeBreakdown } from '@/shared/types';

export type { FeeBreakdown };

export type QuoteStatus = 'active' | 'expired' | 'confirmed' | 'cancelled';
