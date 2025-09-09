import type { OnrampFees, OnrampProvider, OnrampProviderResult } from './types';

export class CircleProvider implements OnrampProvider {
  name = 'Circle';

  async collectUSD(amount: number): Promise<OnrampProviderResult> {
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 150));

    // Mock successful collection
    const fees = this.calculateFees(amount);

    return {
      success: true,
      transactionId: `circle_${Date.now()}`,
      status: 'completed',
      amount,
      fees: fees.total,
      metadata: {
        provider: 'circle',
        feeBreakdown: fees,
      },
    };
  }

  calculateFees(amount: number): OnrampFees {
    const percentageRate = 0.025; // 2.5%
    const fixedFee = 25; // $0.25 in cents

    const percentageFee = Math.round(amount * percentageRate);
    const total = percentageFee + fixedFee;

    return {
      baseFee: fixedFee,
      percentageFee,
      total,
      breakdown: [
        {
          name: 'circle_percentage_fee',
          amount: percentageFee,
          type: 'percentage',
        },
        {
          name: 'circle_fixed_fee',
          amount: fixedFee,
          type: 'fixed',
        },
      ],
    };
  }
}
