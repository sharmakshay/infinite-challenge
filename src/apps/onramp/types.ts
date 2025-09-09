// Onramp-specific types

export interface OnrampRequest {
  amount: number; // Amount in cents
  orderId: string;
  metadata?: Record<string, unknown>;
}

export interface OnrampResponse {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  fees: OnrampFees;
  provider: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface OnrampFees {
  baseFee: number;
  percentageFee: number;
  total: number;
  breakdown: Array<{
    name: string;
    amount: number;
    type: 'fixed' | 'percentage';
  }>;
}

export interface OnrampProviderResult {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  fees: number;
  metadata: Record<string, unknown>;
}

export interface OnrampProvider {
  name: string;
  collectUSD(amount: number): Promise<OnrampProviderResult>;
  calculateFees(amount: number): OnrampFees;
}

export interface OnrampTransaction {
  id: string;
  exchangeOrderId: string;
  provider: string;
  transactionId: string;
  status: string;
  amount: number;
  fees: number | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}
