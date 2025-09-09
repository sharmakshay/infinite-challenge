import type { OfframpFees, OfframpProvider, OfframpProviderResult } from './types';

export class PayPalProvider implements OfframpProvider {
  name = 'PayPal';

  async payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<OfframpProviderResult> {
    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 180));

    // Mock successful payout
    const fees = this.calculateFees(amount, currency);

    return {
      success: true,
      transactionId: `paypal_${Date.now()}`,
      status: 'completed',
      amount,
      currency,
      estimatedDeliveryTime: '1-3 business days',
      fees: fees.total,
      metadata: {
        provider: 'paypal',
        recipientInfo,
        feeBreakdown: fees,
      },
    };
  }

  calculateFees(amount: number, currency: string): OfframpFees {
    // PayPal has different fees based on currency
    const feeRates: Record<string, { percentage: number; fixed: number }> = {
      EUR: { percentage: 0.015, fixed: 60 }, // 1.5% + €0.60
      GBP: { percentage: 0.012, fixed: 50 }, // 1.2% + £0.50
      CAD: { percentage: 0.018, fixed: 70 }, // 1.8% + $0.70
      AUD: { percentage: 0.017, fixed: 65 }, // 1.7% + $0.65
      JPY: { percentage: 0.014, fixed: 55 }, // 1.4% + ¥55
      INR: { percentage: 0.02, fixed: 100 }, // 2.0% + ₹100
      MXN: { percentage: 0.019, fixed: 90 }, // 1.9% + $0.90
      BRL: { percentage: 0.021, fixed: 95 }, // 2.1% + R$0.95
      CNY: { percentage: 0.016, fixed: 60 }, // 1.6% + ¥0.60
      RUB: { percentage: 0.022, fixed: 110 }, // 2.2% + ₽110
      NGN: { percentage: 0.025, fixed: 120 }, // 2.5% + ₦120
    };

    const rate = feeRates[currency] || { percentage: 0.018, fixed: 70 }; // Default rate

    const percentageFee = Math.round(amount * rate.percentage);
    const total = percentageFee + rate.fixed;

    return {
      baseFee: rate.fixed,
      percentageFee,
      total,
      breakdown: [
        {
          name: 'paypal_percentage_fee',
          amount: percentageFee,
          type: 'percentage',
        },
        {
          name: 'paypal_fixed_fee',
          amount: rate.fixed,
          type: 'fixed',
        },
      ],
    };
  }
}
