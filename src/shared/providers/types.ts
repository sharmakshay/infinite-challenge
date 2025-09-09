export interface OnrampResult {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  fees: number;
  metadata: Record<string, unknown>;
}

export interface OfframpResult {
  success: boolean;
  transactionId: string;
  status: string;
  amount: number;
  currency: string;
  estimatedDeliveryTime: string;
  fees: number;
  metadata: Record<string, unknown>;
}

export interface OnrampProvider {
  name: string;
  collectUSD(amount: number): Promise<OnrampResult>;
}

export interface OfframpProvider {
  name: string;
  payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<OfframpResult>;
}
