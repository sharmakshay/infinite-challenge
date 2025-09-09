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

export interface OfframpProvider {
  name: string;
  payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<OfframpProviderResult>;
  calculateFees(amount: number, currency: string): OfframpFees;
}
