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

    // Step 1: Convert USD to stablecoin (USDC by default)
    const stablecoinConversion = await this.stablecoinService.convertToStablecoin(
      sourceAmount,
      'USDC'
    );

    // Step 2: Convert stablecoin to destination currency
    const localCurrencyConversion = await this.exchangeRateService.convertFromStablecoin(
      stablecoinConversion.amount,
      stablecoinConversion.stablecoin,
      destinationCurrency
    );

    // Calculate fees using the existing FeeEngine
    const feeBreakdown = this.feeEngine.calculateFees(
      sourceAmount,
      destinationCurrency,
      destinationCountry
    );

    // Add stablecoin conversion fees to the fee breakdown
    const stablecoinFees = {
      conversion: stablecoinConversion.fees.conversion,
      network: stablecoinConversion.fees.network,
      total: stablecoinConversion.fees.total,
    };

    // Calculate net amounts
    const netUsdAmount = sourceAmount - feeBreakdown.totalFee - stablecoinFees.total;
    const destinationAmount = localCurrencyConversion.amount;
    const netDestinationAmount = destinationAmount - feeBreakdown.destinationFee;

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
      destinationAmount: netDestinationAmount,
      estimatedDeliveryTime: this.getEstimatedDeliveryTime(destinationCountry),
      netUsdAmount,
      netDestinationAmount,
      expiresAt,
    };

    const quote = await this.repository.createExchangeQuote(newQuote);

    // Create fee breakdown records for the quote
    await this.createFeeBreakdownRecords(
      quote.id,
      feeBreakdown,
      destinationCurrency,
      stablecoinFees
    );

    // Build fee breakdown response
    const feeBreakdownResponse = this.buildFeeBreakdownResponse(feeBreakdown, stablecoinFees);

    return {
      quoteId: quote.quoteId,
      status: quote.status as QuoteStatus,
      sourceAmount: quote.sourceAmount,
      destinationCurrency: quote.destinationCurrency,
      destinationAmount: quote.destinationAmount,
      exchangeRate: Number(quote.exchangeRate),
      fees: feeBreakdownResponse,
      stablecoinConversion: {
        stablecoin: stablecoinConversion.stablecoin,
        amount: stablecoinConversion.amount,
        rate: stablecoinConversion.rate,
        fees: stablecoinConversion.fees,
      },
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

    return {
      quoteId: quote.quoteId,
      status: quote.status as QuoteStatus,
      sourceAmount: quote.sourceAmount,
      destinationCurrency: quote.destinationCurrency,
      destinationAmount: quote.destinationAmount,
      exchangeRate: Number(quote.exchangeRate),
      fees: feeBreakdownResponse,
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
    });

    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'internal',
      feeName: 'currency_conversion',
      amount: feeBreakdown.currencyConversionFee,
      currency: 'USD',
      description: 'Currency conversion fee',
    });

    // Create stablecoin conversion fee records
    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'internal',
      feeName: 'stablecoin_conversion_fee',
      amount: stablecoinFees.conversion,
      currency: 'USD',
      description: 'Stablecoin conversion fee',
    });

    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'internal',
      feeName: 'stablecoin_network_fee',
      amount: stablecoinFees.network,
      currency: 'USD',
      description: 'Stablecoin network fee',
    });

    // Create offramp fee record
    await this.repository.createFeeRecord({
      exchangeQuoteId: quoteId,
      feeType: 'offramp',
      feeName: 'destination_fee',
      amount: feeBreakdown.destinationFee,
      currency: destinationCurrency,
      description: 'Destination country fee',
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
    }
  ): FeeBreakdown {
    return {
      internal: {
        baseFee: feeBreakdown.baseFee,
        currencyConversionFee: feeBreakdown.currencyConversionFee + stablecoinFees.total,
        total: feeBreakdown.baseFee + feeBreakdown.currencyConversionFee + stablecoinFees.total,
      },
      onramp: {
        total: 0, // No onramp fees in quote phase
        fees: [],
      },
      offramp: {
        total: feeBreakdown.destinationFee,
        fees: [
          {
            name: 'destination_fee',
            amount: feeBreakdown.destinationFee,
            provider: 'platform',
          },
        ],
      },
      total: feeBreakdown.totalFee + stablecoinFees.total,
      totalPercentage: 0, // Not used in new system
    };
  }

  /**
   * Build fee breakdown response from database records
   */
  private buildFeeBreakdownFromRecords(
    fees: Array<{ feeType: string; feeName: string; amount: number; provider: string | null }>
  ): FeeBreakdown {
    const internalFees = fees.filter((f) => f.feeType === 'internal');
    const onrampFees = fees.filter((f) => f.feeType === 'onramp');
    const offrampFees = fees.filter((f) => f.feeType === 'offramp');

    return {
      internal: {
        baseFee: internalFees.find((f) => f.feeName === 'base_fee')?.amount || 0,
        currencyConversionFee:
          internalFees.find((f) => f.feeName === 'currency_conversion')?.amount || 0,
        total: internalFees.reduce((sum, f) => sum + f.amount, 0),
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
}
