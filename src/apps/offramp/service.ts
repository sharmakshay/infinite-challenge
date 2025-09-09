import { logger } from '@/shared/utils/logger';
import { PayPalProvider, WiseProvider } from './providers';
import type { OfframpFees, OfframpProvider } from './providers/types';
import type { OfframpRepository } from './repository';
import type { OfframpRequest, OfframpResponse } from './types';

export class OfframpService {
  private providers: OfframpProvider[] = [new WiseProvider(), new PayPalProvider()];

  constructor(private repository: OfframpRepository) {}

  /**
   * Payout to local currency with provider fallback
   */
  async payoutToLocalCurrency(request: OfframpRequest): Promise<OfframpResponse> {
    const { amount, currency, orderId, recipientInfo, metadata = {} } = request;

    for (const provider of this.providers) {
      try {
        logger.info(`Attempting payout with ${provider.name}`, {
          amount,
          currency,
          orderId,
          provider: provider.name,
        });

        const result = await provider.payoutToLocalCurrency(amount, currency, recipientInfo);

        if (result.success) {
          // Calculate detailed fees
          const fees = provider.calculateFees(amount, currency);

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
            metadata: {
              ...result.metadata,
              ...metadata,
              transactionId: transaction.id,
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
