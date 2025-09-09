import type { OnrampFees, OnrampProvider, OnrampProviderResult } from './types';

export class StripeProvider implements OnrampProvider {
  name = 'Stripe';

  async collectUSD(amount: number): Promise<OnrampProviderResult> {
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Mock successful collection
    const fees = this.calculateFees(amount);

    return {
      success: true,
      transactionId: `stripe_${Date.now()}`,
      status: 'completed',
      amount,
      fees: fees.total,
      metadata: {
        provider: 'stripe',
        feeBreakdown: fees,
      },
    };
  }

  calculateFees(amount: number): OnrampFees {
    const percentageRate = 0.029; // 2.9%
    const fixedFee = 30; // $0.30 in cents

    const percentageFee = Math.round(amount * percentageRate);
    const total = percentageFee + fixedFee;

    return {
      baseFee: fixedFee,
      percentageFee,
      total,
      breakdown: [
        {
          name: 'stripe_percentage_fee',
          amount: percentageFee,
          type: 'percentage',
        },
        {
          name: 'stripe_fixed_fee',
          amount: fixedFee,
          type: 'fixed',
        },
      ],
    };
  }
}
