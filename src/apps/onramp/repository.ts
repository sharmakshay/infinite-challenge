import { db } from '@/shared/db/connection';
import { onrampTransactions } from '@/shared/db/schema';
import { logger } from '@/shared/utils/logger';
import { eq } from 'drizzle-orm';
import type { OnrampTransaction } from './types';

export class OnrampRepository {
  /**
   * Create a new onramp transaction
   */
  async createTransaction(transactionData: {
    exchangeOrderId: string;
    provider: string;
    transactionId: string;
    status: string;
    amount: number;
    fees: number;
    metadata: Record<string, unknown>;
  }): Promise<OnrampTransaction> {
    try {
      const [transaction] = await db
        .insert(onrampTransactions)
        .values({
          exchangeOrderId: transactionData.exchangeOrderId,
          provider: transactionData.provider,
          transactionId: transactionData.transactionId,
          status: transactionData.status,
          amount: transactionData.amount,
          fees: transactionData.fees,
          metadata: transactionData.metadata,
        })
        .returning();

      if (!transaction) {
        throw new Error('Failed to create onramp transaction: no data returned');
      }

      logger.info(`Onramp transaction created with ID: ${transaction.id}`);
      return {
        ...transaction,
        metadata: transaction.metadata as Record<string, unknown>,
      };
    } catch (error) {
      logger.error('Failed to create onramp transaction:', error);
      throw error;
    }
  }

  /**
   * Get onramp transactions by order ID
   */
  async getTransactionsByOrderId(orderId: string): Promise<OnrampTransaction[]> {
    try {
      const transactions = await db
        .select()
        .from(onrampTransactions)
        .where(eq(onrampTransactions.exchangeOrderId, orderId));

      return transactions.map((transaction) => ({
        ...transaction,
        metadata: transaction.metadata as Record<string, unknown>,
      }));
    } catch (error) {
      logger.error(`Failed to get onramp transactions for order ${orderId}:`, error);
      throw error;
    }
  }

  /**
   * Update transaction status
   */
  async updateTransactionStatus(
    transactionId: string,
    status: string,
    metadata?: Record<string, unknown>
  ): Promise<OnrampTransaction | null> {
    try {
      const [transaction] = await db
        .update(onrampTransactions)
        .set({
          status,
          ...(metadata && { metadata }),
          updatedAt: new Date(),
        })
        .where(eq(onrampTransactions.transactionId, transactionId))
        .returning();

      return transaction
        ? {
            ...transaction,
            metadata: transaction.metadata as Record<string, unknown>,
          }
        : null;
    } catch (error) {
      logger.error(`Failed to update onramp transaction ${transactionId}:`, error);
      throw error;
    }
  }
}
