export interface FeeBreakdown {
  baseFee: number;
  currencyConversionFee: number;
  destinationFee: number;
  totalFee: number;
  totalFeePercentage: number;
}

export class FeeEngine {
  private baseFeePercentage: number;
  private minFeeUSD: number;
  private maxFeeUSD: number;

  constructor() {
    this.baseFeePercentage = Number.parseFloat(process.env.BASE_FEE_PERCENTAGE || '0.5');
    this.minFeeUSD = Number.parseFloat(process.env.MIN_FEE_USD || '1.00');
    this.maxFeeUSD = Number.parseFloat(process.env.MAX_FEE_USD || '50.00');
  }

  calculateFees(
    amountUSD: number,
    destinationCurrency: string,
    destinationCountry: string
  ): FeeBreakdown {
    // Convert amount from cents to dollars
    const amountInDollars = amountUSD / 100;

    // Base fee calculation
    const baseFee = this.calculateBaseFee(amountInDollars);

    // Currency conversion fee (varies by currency)
    const currencyConversionFee = this.calculateCurrencyConversionFee(
      amountInDollars,
      destinationCurrency
    );

    // Destination-specific fees
    const destinationFee = this.calculateDestinationFee(amountInDollars, destinationCountry);

    const totalFee = baseFee + currencyConversionFee + destinationFee;
    const totalFeePercentage = (totalFee / amountInDollars) * 100;

    return {
      baseFee: Math.round(baseFee * 100), // Convert back to cents
      currencyConversionFee: Math.round(currencyConversionFee * 100),
      destinationFee: Math.round(destinationFee * 100),
      totalFee: Math.round(totalFee * 100),
      totalFeePercentage: Math.round(totalFeePercentage * 100) / 100, // Round to 2 decimal places
    };
  }

  private calculateBaseFee(amountUSD: number): number {
    const percentageFee = (amountUSD * this.baseFeePercentage) / 100;
    return Math.max(this.minFeeUSD, Math.min(percentageFee, this.maxFeeUSD));
  }

  private calculateCurrencyConversionFee(amountUSD: number, currency: string): number {
    // Different fees for different currencies
    const currencyFees: Record<string, number> = {
      EUR: 0.3, // 0.3%
      GBP: 0.4, // 0.4%
      CAD: 0.2, // 0.2%
      AUD: 0.3, // 0.3%
      JPY: 0.5, // 0.5%
      INR: 0.6, // 0.6%
      MXN: 0.7, // 0.7%
      BRL: 0.8, // 0.8%
    };

    const feePercentage = currencyFees[currency] || 0.5; // Default 0.5%
    return (amountUSD * feePercentage) / 100;
  }

  private calculateDestinationFee(amountUSD: number, country: string): number {
    // Different fees for different countries based on complexity
    const countryFees: Record<string, number> = {
      // Low complexity countries
      CA: 0.1, // Canada
      AU: 0.1, // Australia
      GB: 0.2, // UK
      DE: 0.2, // Germany
      FR: 0.2, // France

      // Medium complexity countries
      IN: 0.3, // India
      MX: 0.4, // Mexico
      BR: 0.5, // Brazil
      NG: 0.6, // Nigeria

      // High complexity countries
      CN: 0.8, // China
      RU: 1.0, // Russia
      IR: 1.2, // Iran
    };

    const feePercentage = countryFees[country] || 0.3; // Default 0.3%
    return (amountUSD * feePercentage) / 100;
  }

  getFeeBreakdown(amountUSD: number, currency: string, country: string): string {
    const fees = this.calculateFees(amountUSD, currency, country);
    return `
Fee Breakdown for $${(amountUSD / 100).toFixed(2)} USD → ${currency}:
- Base Fee: $${(fees.baseFee / 100).toFixed(2)} (${this.baseFeePercentage}%)
- Currency Conversion: $${(fees.currencyConversionFee / 100).toFixed(2)}
- Destination Fee: $${(fees.destinationFee / 100).toFixed(2)}
- Total Fee: $${(fees.totalFee / 100).toFixed(2)} (${fees.totalFeePercentage}%)
    `.trim();
  }
}
