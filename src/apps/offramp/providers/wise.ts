import type { OfframpFees, OfframpProvider, OfframpProviderResult } from './types';

export class WiseProvider implements OfframpProvider {
  name = 'Wise';

  async payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<OfframpProviderResult> {
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Mock successful payout
    const fees = this.calculateFees(amount, currency);

    return {
      success: true,
      transactionId: `wise_${Date.now()}`,
      status: 'completed',
      amount,
      currency,
      estimatedDeliveryTime: '1-2 business days',
      fees: fees.total,
      metadata: {
        provider: 'wise',
        recipientInfo,
        feeBreakdown: fees,
      },
    };
  }

  calculateFees(amount: number, currency: string): OfframpFees {
    // Wise has different fees based on currency
    const feeRates: Record<string, { percentage: number; fixed: number }> = {
      EUR: { percentage: 0.01, fixed: 50 }, // 1% + €0.50
      GBP: { percentage: 0.008, fixed: 40 }, // 0.8% + £0.40
      CAD: { percentage: 0.012, fixed: 60 }, // 1.2% + $0.60
      AUD: { percentage: 0.011, fixed: 55 }, // 1.1% + $0.55
      JPY: { percentage: 0.009, fixed: 45 }, // 0.9% + ¥45
      INR: { percentage: 0.015, fixed: 80 }, // 1.5% + ₹80
      MXN: { percentage: 0.013, fixed: 70 }, // 1.3% + $0.70
      BRL: { percentage: 0.014, fixed: 75 }, // 1.4% + R$0.75
      CNY: { percentage: 0.01, fixed: 50 }, // 1.0% + ¥0.50
      RUB: { percentage: 0.016, fixed: 85 }, // 1.6% + ₽85
      NGN: { percentage: 0.018, fixed: 90 }, // 1.8% + ₦90
    };

    const rate = feeRates[currency] || { percentage: 0.012, fixed: 60 }; // Default rate

    const percentageFee = Math.round(amount * rate.percentage);
    const total = percentageFee + rate.fixed;

    return {
      baseFee: rate.fixed,
      percentageFee,
      total,
      breakdown: [
        {
          name: 'wise_percentage_fee',
          amount: percentageFee,
          type: 'percentage',
        },
        {
          name: 'wise_fixed_fee',
          amount: rate.fixed,
          type: 'fixed',
        },
      ],
    };
  }
}
