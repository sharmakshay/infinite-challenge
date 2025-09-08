import type { OfframpProvider, OfframpResult, OnrampProvider, OnrampResult } from './types';

export class MockStripeProvider implements OnrampProvider {
  name = 'Stripe';

  async collectUSD(amount: number, metadata?: Record<string, unknown>): Promise<OnrampResult> {
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Mock successful collection
    return {
      success: true,
      transactionId: `stripe_${Date.now()}`,
      status: 'completed',
      amount,
      fees: Math.round(amount * 0.029), // 2.9% fee
      metadata: {
        provider: 'stripe',
        ...metadata,
      },
    };
  }
}

export class MockCircleProvider implements OnrampProvider {
  name = 'Circle';

  async collectUSD(amount: number, metadata?: Record<string, unknown>): Promise<OnrampResult> {
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 150));

    // Mock successful collection
    return {
      success: true,
      transactionId: `circle_${Date.now()}`,
      status: 'completed',
      amount,
      fees: Math.round(amount * 0.025), // 2.5% fee
      metadata: {
        provider: 'circle',
        ...metadata,
      },
    };
  }
}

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
