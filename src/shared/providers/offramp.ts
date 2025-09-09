import type { OfframpProvider, OfframpResult } from './types';

export class MockWiseProvider implements OfframpProvider {
  name = 'Wise';

  async payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<OfframpResult> {
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Mock successful payout
    return {
      success: true,
      transactionId: `wise_${Date.now()}`,
      status: 'completed',
      amount,
      currency,
      estimatedDeliveryTime: '1-2 business days',
      fees: Math.round(amount * 0.01), // 1% fee
      metadata: {
        provider: 'wise',
        recipientInfo,
      },
    };
  }
}

export class MockPayPalProvider implements OfframpProvider {
  name = 'PayPal';

  async payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<OfframpResult> {
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 180));

    // Mock successful payout
    return {
      success: true,
      transactionId: `paypal_${Date.now()}`,
      status: 'completed',
      amount,
      currency,
      estimatedDeliveryTime: '1-3 business days',
      fees: Math.round(amount * 0.015), // 1.5% fee
      metadata: {
        provider: 'paypal',
        recipientInfo,
      },
    };
  }
}
