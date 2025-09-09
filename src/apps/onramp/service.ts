import { logger } from '@/shared/utils/logger';
import { CircleProvider, StripeProvider } from './providers';
import type { OnrampFees, OnrampProvider } from './providers/types';
import type { OnrampRepository } from './repository';
import type { OnrampRequest, OnrampResponse } from './types';

export class OnrampService {
  private providers: OnrampProvider[] = [new StripeProvider(), new CircleProvider()];

  constructor(private repository: OnrampRepository) {}

  /**
   * Collect USD with provider fallback
   */
  async collectUSD(request: OnrampRequest): Promise<OnrampResponse> {
    const { amount, orderId, metadata = {} } = request;

    for (const provider of this.providers) {
      try {
        logger.info(`Attempting USD collection with ${provider.name}`, {
          amount,
          orderId,
          provider: provider.name,
        });

        const result = await provider.collectUSD(amount);

        if (result.success) {
          // Calculate detailed fees
          const fees = provider.calculateFees(amount);

          // Store transaction
          const transaction = await this.repository.createTransaction({
            exchangeOrderId: orderId,
            provider: provider.name,
            transactionId: result.transactionId,
            status: result.status,
            amount: result.amount,
            fees: result.fees,
            metadata: {
              ...result.metadata,
              ...metadata,
              feeBreakdown: fees,
            },
          });

          logger.info(`USD collection successful with ${provider.name}`, {
            transactionId: result.transactionId,
            amount: result.amount,
            fees: result.fees,
            orderId,
          });

          return {
            success: true,
            transactionId: result.transactionId,
            status: result.status,
            amount: result.amount,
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
        logger.warn(`USD collection failed with ${provider.name}`, {
          error: error instanceof Error ? error.message : 'Unknown error',
          orderId,
          provider: provider.name,
        });
        // Continue to next provider
      }
    }

    throw new Error('All onramp providers failed');
  }

  /**
   * Get fee estimate for a given amount
   */
  getFeeEstimate(amount: number): Array<{ provider: string; fees: OnrampFees }> {
    return this.providers.map((provider) => ({
      provider: provider.name,
      fees: provider.calculateFees(amount),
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
