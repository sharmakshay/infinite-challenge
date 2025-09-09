export interface OnrampProviderResult {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  fees: number;
  metadata: Record<string, unknown>;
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

export interface OnrampProvider {
  name: string;
  collectUSD(amount: number): Promise<OnrampProviderResult>;
  calculateFees(amount: number): OnrampFees;
}
