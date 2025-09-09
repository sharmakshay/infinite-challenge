import { ExchangeRateService } from '@/shared/services/exchangeRateService';
import { StablecoinService } from '@/shared/services/stablecoinService';
import { logger } from '@/shared/utils/logger';
import { PayPalProvider, WiseProvider } from './providers';
import type { OfframpFees, OfframpProvider } from './providers/types';
import type { OfframpRepository } from './repository';
import type { OfframpRequest, OfframpResponse } from './types';

export class OfframpService {
  private providers: OfframpProvider[] = [new WiseProvider(), new PayPalProvider()];
  private exchangeRateService: ExchangeRateService;
  private stablecoinService: StablecoinService;

  constructor(private repository: OfframpRepository) {
    this.exchangeRateService = new ExchangeRateService();
    this.stablecoinService = new StablecoinService();
  }

  /**
   * Payout to local currency with stablecoin conversion and provider fallback
   */
  async payoutToLocalCurrency(request: OfframpRequest): Promise<OfframpResponse> {
    const {
      amount,
      currency,
      orderId,
      recipientInfo,
      stablecoin = 'USDC',
      metadata = {},
    } = request;

    // Step 1: Convert USD to stablecoin
    logger.info('Converting USD to stablecoin', {
      amount,
      stablecoin,
      orderId,
    });

    const stablecoinConversion = await this.stablecoinService.convertToStablecoin(
      amount,
      stablecoin
    );

    logger.info('Stablecoin conversion completed', {
      stablecoin: stablecoinConversion.stablecoin,
      amount: stablecoinConversion.amount,
      rate: stablecoinConversion.rate,
      fees: stablecoinConversion.fees,
      orderId,
    });

    // Step 2: Convert stablecoin to local currency
    logger.info('Converting stablecoin to local currency', {
      stablecoinAmount: stablecoinConversion.amount,
      stablecoin: stablecoinConversion.stablecoin,
      targetCurrency: currency,
      orderId,
    });

    const localCurrencyConversion = await this.exchangeRateService.convertFromStablecoin(
      stablecoinConversion.amount,
      stablecoinConversion.stablecoin,
      currency
    );

    logger.info('Local currency conversion completed', {
      amount: localCurrencyConversion.amount,
      currency,
      rate: localCurrencyConversion.rate,
      stablecoinRate: localCurrencyConversion.stablecoinRate,
      orderId,
    });

    // Step 3: Attempt payout with providers
    for (const provider of this.providers) {
      try {
        logger.info(`Attempting payout with ${provider.name}`, {
          amount: localCurrencyConversion.amount,
          currency,
          orderId,
          provider: provider.name,
        });

        const result = await provider.payoutToLocalCurrency(
          localCurrencyConversion.amount,
          currency,
          recipientInfo
        );

        if (result.success) {
          // Calculate detailed fees
          const fees = provider.calculateFees(localCurrencyConversion.amount, currency);

          // Store transaction
          const transaction = await this.repository.createTransaction({
            exchangeOrderId: orderId,
            provider: provider.name,
            transactionId: result.transactionId,
            status: result.status,
            amount: result.amount,
            currency: result.currency,
            estimatedDeliveryTime: result.estimatedDeliveryTime,
            fees: result.fees,
            metadata: {
              ...result.metadata,
              ...metadata,
              feeBreakdown: fees,
              stablecoinConversion: {
                stablecoin: stablecoinConversion.stablecoin,
                amount: stablecoinConversion.amount,
                rate: stablecoinConversion.rate,
                provider: stablecoinConversion.provider,
                fees: stablecoinConversion.fees,
              },
              localCurrencyConversion: {
                amount: localCurrencyConversion.amount,
                rate: localCurrencyConversion.rate,
                stablecoinRate: localCurrencyConversion.stablecoinRate,
              },
            },
          });

          logger.info(`Payout successful with ${provider.name}`, {
            transactionId: result.transactionId,
            amount: result.amount,
            currency: result.currency,
            fees: result.fees,
            orderId,
          });

          return {
            success: true,
            transactionId: result.transactionId,
            status: result.status,
            amount: result.amount,
            currency: result.currency,
            estimatedDeliveryTime: result.estimatedDeliveryTime,
            fees,
            provider: provider.name,
            stablecoinConversion: {
              stablecoin: stablecoinConversion.stablecoin,
              amount: stablecoinConversion.amount,
              rate: stablecoinConversion.rate,
              provider: stablecoinConversion.provider,
              fees: stablecoinConversion.fees,
            },
            metadata: {
              ...result.metadata,
              ...metadata,
              transactionId: transaction.id,
              localCurrencyConversion: {
                amount: localCurrencyConversion.amount,
                rate: localCurrencyConversion.rate,
                stablecoinRate: localCurrencyConversion.stablecoinRate,
              },
            },
            createdAt: transaction.createdAt.toISOString(),
          };
        }
      } catch (error) {
        logger.warn(`Payout failed with ${provider.name}`, {
          error: error instanceof Error ? error.message : 'Unknown error',
          orderId,
          provider: provider.name,
        });
        // Continue to next provider
      }
    }

    throw new Error('All offramp providers failed');
  }

  /**
   * Get fee estimate for a given amount and currency
   */
  getFeeEstimate(amount: number, currency: string): Array<{ provider: string; fees: OfframpFees }> {
    return this.providers.map((provider) => ({
      provider: provider.name,
      fees: provider.calculateFees(amount, currency),
    }));
  }

  /**
   * Get stablecoin conversion estimate
   */
  async getStablecoinConversionEstimate(amountUSD: number, stablecoin = 'USDC') {
    return await this.stablecoinService.convertToStablecoin(amountUSD, stablecoin);
  }

  /**
   * Get supported stablecoins
   */
  getSupportedStablecoins(): string[] {
    return this.stablecoinService.getSupportedStablecoins();
  }

  /**
   * Get transactions for an order
   */
  async getTransactionsByOrderId(orderId: string) {
    return this.repository.getTransactionsByOrderId(orderId);
  }

  /**
   * Update transaction status
   */
  async updateTransactionStatus(
    transactionId: string,
    status: string,
    metadata?: Record<string, unknown>
  ) {
    return this.repository.updateTransactionStatus(transactionId, status, metadata);
  }
}
