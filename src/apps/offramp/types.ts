// Offramp-specific types

export interface OfframpRequest {
  amount: number; // Amount in cents
  currency: string; // Target currency code
  orderId: string;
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
  stablecoin?: string; // Preferred stablecoin for conversion (defaults to USDC)
  metadata?: Record<string, unknown>;
}

export interface OfframpResponse {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  currency: string;
  estimatedDeliveryTime: string;
  fees: OfframpFees;
  provider: string;
  stablecoinConversion?: {
    stablecoin: string;
    amount: number;
    rate: number;
    provider: string;
    fees: {
      conversion: number;
      network: number;
      total: number;
    };
  };
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface OfframpFees {
  baseFee: number;
  percentageFee: number;
  total: number;
  breakdown: Array<{
    name: string;
    amount: number;
    type: 'fixed' | 'percentage';
  }>;
}

export interface OfframpProviderResult {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  currency: string;
  estimatedDeliveryTime: string;
  fees: number;
  metadata: Record<string, unknown>;
}

export interface OfframpProvider {
  name: string;
  payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<OfframpProviderResult>;
  calculateFees(amount: number, currency: string): OfframpFees;
}

export interface OfframpTransaction {
  id: string;
  exchangeOrderId: string;
  provider: string;
  transactionId: string;
  status: string;
  amount: number;
  currency: string;
  estimatedDeliveryTime: string | null;
  fees: number | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}
