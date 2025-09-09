import { db } from '@/shared/db/connection';
import { offrampTransactions } from '@/shared/db/schema';
import { logger } from '@/shared/utils/logger';
import { eq } from 'drizzle-orm';
import type { OfframpTransaction } from './types';

export class OfframpRepository {
  /**
   * Create a new offramp transaction
   */
  async createTransaction(transactionData: {
    exchangeOrderId: string;
    provider: string;
    transactionId: string;
    status: string;
    amount: number;
    currency: string;
    estimatedDeliveryTime: string;
    fees: number;
    metadata: Record<string, unknown>;
  }): Promise<OfframpTransaction> {
    try {
      const [transaction] = await db
        .insert(offrampTransactions)
        .values({
          exchangeOrderId: transactionData.exchangeOrderId,
          provider: transactionData.provider,
          transactionId: transactionData.transactionId,
          status: transactionData.status,
          amount: transactionData.amount,
          currency: transactionData.currency,
          estimatedDeliveryTime: transactionData.estimatedDeliveryTime,
          fees: transactionData.fees,
          metadata: transactionData.metadata,
        })
        .returning();

      if (!transaction) {
        throw new Error('Failed to create offramp transaction: no data returned');
      }

      logger.info(`Offramp transaction created with ID: ${transaction.id}`);
      return {
        ...transaction,
        metadata: transaction.metadata as Record<string, unknown>,
      };
    } catch (error) {
      logger.error('Failed to create offramp transaction:', error);
      throw error;
    }
  }

  /**
   * Get offramp transactions by order ID
   */
  async getTransactionsByOrderId(orderId: string): Promise<OfframpTransaction[]> {
    try {
      const transactions = await db
        .select()
        .from(offrampTransactions)
        .where(eq(offrampTransactions.exchangeOrderId, orderId));

      return transactions.map((transaction) => ({
        ...transaction,
        metadata: transaction.metadata as Record<string, unknown>,
      }));
    } catch (error) {
      logger.error(`Failed to get offramp transactions for order ${orderId}:`, error);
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
  ): Promise<OfframpTransaction | null> {
    try {
      const [transaction] = await db
        .update(offrampTransactions)
        .set({
          status,
          ...(metadata && { metadata }),
          updatedAt: new Date(),
        })
        .where(eq(offrampTransactions.transactionId, transactionId))
        .returning();

      return transaction
        ? {
            ...transaction,
            metadata: transaction.metadata as Record<string, unknown>,
          }
        : null;
    } catch (error) {
      logger.error(`Failed to update offramp transaction ${transactionId}:`, error);
      throw error;
    }
  }
}
