import type { ExchangeQuote, NewExchangeQuote, QuoteStatus } from '@/shared/db/schema';
import type { ExchangeRateService } from '@/shared/services/exchangeRateService';
import type { FeeEngine } from '@/shared/services/feeEngine';
import type { StablecoinService } from '@/shared/services/stablecoinService';
import type { QuoteRepository } from './repository';
import type { ExchangeQuoteRequest, ExchangeQuoteResponse, FeeBreakdown } from './types';

export class QuoteService {
  constructor(
    private repository: QuoteRepository,
    private exchangeRateService: ExchangeRateService,
    private feeEngine: FeeEngine,
    private stablecoinService: StablecoinService
  ) {}

  /**
   * Generate a new exchange quote
   */
  async generateQuote(request: ExchangeQuoteRequest): Promise<ExchangeQuoteResponse> {
    const { sourceAmount, destinationCurrency, destinationCountry } = request;

    // Generate unique quote ID
    const quoteId = this.generateQuoteId();

    // Step 1: Calculate platform fees and subtract from source amount
    const feeBreakdown = this.feeEngine.calculateFees(
      sourceAmount,
      destinationCurrency,
      destinationCountry
    );

    const netUsdAfterPlatformFees = sourceAmount - feeBreakdown.totalFee;

    // Step 2: Convert remaining USD to stablecoin (including stablecoin fees)
    const stablecoinConversion = await this.stablecoinService.convertToStablecoin(
      netUsdAfterPlatformFees,
      'USDC'
    );

    // Step 3: Convert stablecoin to local currency
    const localCurrencyConversion = await this.exchangeRateService.convertFromStablecoin(
      stablecoinConversion.amount / 100, // Convert stablecoin amount from cents to dollars
      stablecoinConversion.stablecoin,
      destinationCurrency
    );

    // Step 4: Calculate local currency fees and subtract from destination amount
    const displayDestinationFee = Math.max(feeBreakdown.destinationFee, 1);
    const finalDestinationAmount = localCurrencyConversion.amount - displayDestinationFee;

    // Validate that the exchange makes sense
    this.validateExchangeViability(sourceAmount, finalDestinationAmount, destinationCurrency);

    // Calculate total stablecoin fees for reporting
    const stablecoinFees = {
      conversion: stablecoinConversion.fees.conversion,
      network: stablecoinConversion.fees.network,
      total: stablecoinConversion.fees.total,
    };

    // Set quote expiration (5 minutes from now)
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // Create quote record
    const newQuote: NewExchangeQuote = {
      quoteId,
      status: 'active',
      sourceAmount,
      destinationCurrency,
      destinationCountry,
      exchangeRate: localCurrencyConversion.rate.toString(),
      destinationAmount: finalDestinationAmount,
      estimatedDeliveryTime: this.getEstimatedDeliveryTime(destinationCountry),
      netUsdAmount: netUsdAfterPlatformFees,
      netDestinationAmount: finalDestinationAmount,
      expiresAt,
    };

    const quote = await this.repository.createExchangeQuote(newQuote);

    // Create fee breakdown records for the quote
    await this.createFeeBreakdownRecords(
      quote.id,
      feeBreakdown,
      destinationCurrency,
      stablecoinFees,
      displayDestinationFee,
      stablecoinConversion
    );

    // Build fee breakdown response
    const feeBreakdownResponse = this.buildFeeBreakdownResponse(
      feeBreakdown,
      stablecoinFees,
      displayDestinationFee,
      stablecoinConversion
    );

    // Build display formatting
    const display = this.buildDisplayFormatting(
      sourceAmount,
      finalDestinationAmount,
      destinationCurrency,
      localCurrencyConversion.rate,
      feeBreakdownResponse
    );

    return {
      quoteId: quote.quoteId,
      status: quote.status as QuoteStatus,
      sourceAmount: sourceAmount,
      destinationCurrency: destinationCurrency,
      destinationAmount: finalDestinationAmount,
      exchangeRate: localCurrencyConversion.rate,
      fees: feeBreakdownResponse,
      display,
      estimatedDeliveryTime: quote.estimatedDeliveryTime || '',
      expiresAt: quote.expiresAt.toISOString(),
      createdAt: quote.createdAt.toISOString(),
    };
  }

  /**
   * Get quote by ID
   */
  async getQuote(quoteId: string): Promise<ExchangeQuoteResponse | null> {
    const quote = await this.repository.getExchangeQuoteByQuoteId(quoteId);
    if (!quote) {
      return null;
    }

    // TODO: Move this to a cron job
    // Check if quote has expired
    if (quote.expiresAt < new Date() && quote.status === 'active') {
      await this.repository.updateQuoteStatus(quote.id, 'expired');
      quote.status = 'expired';
    }

    // Get fee breakdown from quote
    const fees = await this.repository.getFeesByExchangeQuoteId(quote.id);
    const feeBreakdownResponse = this.buildFeeBreakdownFromRecords(fees);

    // Build display formatting
    const display = this.buildDisplayFormatting(
      quote.sourceAmount,
      quote.destinationAmount,
      quote.destinationCurrency,
      Number(quote.exchangeRate),
      feeBreakdownResponse
    );

    return {
      quoteId: quote.quoteId,
      status: quote.status as QuoteStatus,
      sourceAmount: quote.sourceAmount,
      destinationCurrency: quote.destinationCurrency,
      destinationAmount: quote.destinationAmount,
      exchangeRate: Number(quote.exchangeRate),
      fees: feeBreakdownResponse,
      display,
      estimatedDeliveryTime: quote.estimatedDeliveryTime || '',
      expiresAt: quote.expiresAt.toISOString(),
      createdAt: quote.createdAt.toISOString(),
    };
  }

  /**
   * Validate quote is still active and not expired
   */
  async validateQuote(
    quoteId: string
  ): Promise<{ valid: boolean; quote?: ExchangeQuote; error?: string }> {
    return this.repository.validateQuote(quoteId);
  }

  /**
   * Generate a user-friendly quote ID
   */
  private generateQuoteId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `quote_${timestamp}_${random}`;
  }

  /**
   * Get estimated delivery time based on destination country
   */
  private getEstimatedDeliveryTime(country: string): string {
    // Simple logic - in real app this would be more sophisticated
    const deliveryTimes: Record<string, string> = {
      US: '1-2 business days',
      CA: '1-2 business days',
      GB: '2-3 business days',
      DE: '2-3 business days',
      FR: '2-3 business days',
      AU: '3-4 business days',
    };

    return deliveryTimes[country] || '3-5 business days';
  }

  /**
   * Create fee breakdown records for the quote
   */
  private async createFeeBreakdownRecords(
    quoteId: string,
    feeBreakdown: {
      baseFee: number;
      currencyConversionFee: number;
      destinationFee: number;
      totalFee: number;
    },
    destinationCurrency: string,
    stablecoinFees: {
      conversion: number;
      network: number;
      total: number;
    },
    displayDestinationFee: number,
    stablecoinConversion: {
      provider: string;
    }
  ): Promise<void> {
    // Create internal fee records
    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'internal',
      feeName: 'base_fee',
      amount: feeBreakdown.baseFee,
      currency: 'USD',
      description: 'Platform base fee',
      provider: 'platform',
    });

    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'internal',
      feeName: 'currency_conversion',
      amount: feeBreakdown.currencyConversionFee,
      currency: 'USD',
      description: 'Currency conversion fee',
      provider: 'platform',
    });

    // Create stablecoin conversion fee records (offramp fees)
    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'offramp',
      feeName: 'stablecoin_conversion_fee',
      amount: stablecoinFees.conversion,
      currency: 'USD',
      description: 'Stablecoin conversion fee',
      provider: stablecoinConversion.provider,
    });

    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'offramp',
      feeName: 'stablecoin_network_fee',
      amount: stablecoinFees.network,
      currency: 'USD',
      description: 'Stablecoin network fee',
      provider: stablecoinConversion.provider,
    });

    // Create offramp fee record (provider will be updated when offramp provider is selected)
    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'offramp',
      feeName: 'destination_fee',
      amount: displayDestinationFee,
      currency: destinationCurrency,
      description: 'Destination country fee',
      provider: 'pending_offramp_selection',
    });
  }

  /**
   * Build fee breakdown response from calculated fees
   */
  private buildFeeBreakdownResponse(
    feeBreakdown: {
      baseFee: number;
      currencyConversionFee: number;
      destinationFee: number;
      totalFee: number;
    },
    stablecoinFees: {
      conversion: number;
      network: number;
      total: number;
    },
    displayDestinationFee: number,
    stablecoinConversion: {
      provider: string;
    }
  ): FeeBreakdown {
    const internalFees = [
      {
        name: 'base_fee',
        amount: feeBreakdown.baseFee,
        description: 'Platform base fee',
        provider: 'platform',
      },
      {
        name: 'currency_conversion_fee',
        amount: feeBreakdown.currencyConversionFee,
        description: 'Currency conversion fee',
        provider: 'platform',
      },
    ];

    const offrampFees = [
      {
        name: 'stablecoin_conversion_fee',
        amount: stablecoinFees.conversion,
        provider: stablecoinConversion.provider,
      },
      {
        name: 'stablecoin_network_fee',
        amount: stablecoinFees.network,
        provider: stablecoinConversion.provider,
      },
      {
        name: 'destination_fee',
        amount: displayDestinationFee,
        provider: 'platform',
      },
    ];

    const internalTotal = internalFees.reduce((sum, fee) => sum + fee.amount, 0);
    const offrampTotal = offrampFees.reduce((sum, fee) => sum + fee.amount, 0);

    return {
      internal: {
        total: internalTotal,
        fees: internalFees,
      },
      onramp: {
        total: 0, // No onramp fees in quote phase
        fees: [],
      },
      offramp: {
        total: offrampTotal,
        fees: offrampFees,
      },
      total: internalTotal + offrampTotal,
      totalPercentage: 0, // Not used in new system
    };
  }

  /**
   * Build fee breakdown response from database records
   */
  private buildFeeBreakdownFromRecords(
    fees: Array<{
      feeType: string;
      feeName: string;
      amount: number;
      provider: string | null;
      description: string | null;
    }>
  ): FeeBreakdown {
    const internalFees = fees.filter((f) => f.feeType === 'internal');
    const onrampFees = fees.filter((f) => f.feeType === 'onramp');
    const offrampFees = fees.filter((f) => f.feeType === 'offramp');

    return {
      internal: {
        total: internalFees.reduce((sum, f) => sum + f.amount, 0),
        fees: internalFees.map((f) => ({
          name: f.feeName,
          amount: f.amount,
          description: f.description || '',
          provider: f.provider || 'platform',
        })),
      },
      onramp: {
        total: onrampFees.reduce((sum, f) => sum + f.amount, 0),
        fees: onrampFees.map((f) => ({
          name: f.feeName,
          amount: f.amount,
          provider: f.provider || '',
        })),
      },
      offramp: {
        total: offrampFees.reduce((sum, f) => sum + f.amount, 0),
        fees: offrampFees.map((f) => ({
          name: f.feeName,
          amount: f.amount,
          provider: f.provider || '',
        })),
      },
      total: fees.reduce((sum, f) => sum + f.amount, 0),
      totalPercentage: 0,
    };
  }

  /**
   * Build display formatting for human-readable amounts
   */
  private buildDisplayFormatting(
    sourceAmount: number,
    destinationAmount: number,
    destinationCurrency: string,
    exchangeRate: number,
    feeBreakdown: FeeBreakdown
  ) {
    return {
      sourceAmount: this.formatCurrencyAmount(sourceAmount, 'USD'),
      destinationAmount: this.formatCurrencyAmount(destinationAmount, destinationCurrency),
      exchangeRate: `${exchangeRate.toFixed(2)} ${destinationCurrency} per USD`,
      fees: {
        internal: {
          total: this.formatCurrencyAmount(feeBreakdown.internal.total, 'USD'),
          fees: feeBreakdown.internal.fees.map((fee) => ({
            name: fee.name,
            amount: this.formatCurrencyAmount(fee.amount, 'USD'),
            description: fee.description,
            provider: fee.provider,
          })),
        },
        onramp: {
          total: this.formatCurrencyAmount(feeBreakdown.onramp.total, 'USD'),
          fees: feeBreakdown.onramp.fees.map((fee) => ({
            name: fee.name,
            amount: this.formatCurrencyAmount(fee.amount, 'USD'),
            provider: fee.provider,
          })),
        },
        offramp: {
          total: this.formatCurrencyAmount(feeBreakdown.offramp.total, destinationCurrency),
          fees: feeBreakdown.offramp.fees.map((fee) => ({
            name: fee.name,
            amount: this.formatCurrencyAmount(fee.amount, destinationCurrency),
            provider: fee.provider,
          })),
        },
        total: this.formatCurrencyAmount(feeBreakdown.total, 'USD'),
      },
    };
  }

  /**
   * Format currency amount for display
   */
  private formatCurrencyAmount(amount: number, currency: string): string {
    // For USD, amount is in cents, so divide by 100
    if (currency === 'USD') {
      return `$${(amount / 100).toFixed(2)} ${currency}`;
    }

    // For other currencies, amount is in base units
    return `${amount.toFixed(2)} ${currency}`;
  }

  /**
   * Validate that the exchange is viable and makes sense
   */
  private validateExchangeViability(
    sourceAmount: number,
    destinationAmount: number,
    destinationCurrency: string
  ): void {
    // Check for negative destination amount
    if (destinationAmount <= 0) {
      throw new Error(
        `Exchange not viable: destination amount would be ${destinationAmount} ${destinationCurrency}. Please increase the source amount to at least $20.00 to cover fees.`
      );
    }

    // Check for unreasonably low destination amount
    const sourceAmountUSD = sourceAmount / 100;
    const destinationAmountUSD = destinationAmount; // Assuming destination currency is in base units

    // If destination amount is less than 10% of source amount, it's probably not viable
    const minimumDestinationRatio = 0.1;
    if (destinationAmountUSD < sourceAmountUSD * minimumDestinationRatio) {
      throw new Error(
        `Exchange not viable: destination amount (${destinationAmount} ${destinationCurrency}) is too low compared to source amount ($${sourceAmountUSD.toFixed(2)}). Please increase the source amount to at least $20.00 to cover fees.`
      );
    }

    // Check for minimum viable destination amount (equivalent to $1 USD)
    const minimumDestinationAmount = 1; // 1 unit of destination currency
    if (destinationAmount < minimumDestinationAmount) {
      throw new Error(
        `Exchange not viable: destination amount (${destinationAmount} ${destinationCurrency}) is below minimum viable amount. Please increase the source amount to at least $20.00.`
      );
    }
  }
}
