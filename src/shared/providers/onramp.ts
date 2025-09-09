import type { OnrampProvider, OnrampResult } from './types';

export class MockStripeProvider implements OnrampProvider {
  name = 'Stripe';

  async collectUSD(amount: number): Promise<OnrampResult> {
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
      },
    };
  }
}

export class MockCircleProvider implements OnrampProvider {
  name = 'Circle';

  async collectUSD(amount: number): Promise<OnrampResult> {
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
      },
    };
  }
}
