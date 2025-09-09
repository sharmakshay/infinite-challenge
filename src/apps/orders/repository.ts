import { db } from '@/shared/db/connection';
import {
  type ExchangeOrder,
  type ExchangeQuote,
  type FeeBreakdown,
  type NewExchangeOrder,
  type NewOfframpTransaction,
  type NewOnrampTransaction,
  type NewRecipientInfo,
  type NewWebhookEvent,
  type OfframpTransaction,
  type OnrampTransaction,
  type RecipientInfo,
  type WebhookEvent,
  exchangeOrders,
  exchangeQuotes,
  feeBreakdowns,
  offrampTransactions,
  onrampTransactions,
  recipientInfo,
  webhookEvents,
} from '@/shared/db/schema';
import { logger } from '@/shared/utils/logger';
import { and, eq } from 'drizzle-orm';

export class OrderRepository {
  // Exchange Order operations
  async createExchangeOrder(orderData: NewExchangeOrder): Promise<ExchangeOrder> {
    try {
      const [order] = await db.insert(exchangeOrders).values(orderData).returning();
      if (!order) {
        throw new Error('Failed to create exchange order: no data returned');
      }
      logger.info(`Exchange order created with ID: ${order.id}`);
      return order;
    } catch (error) {
      logger.error('Failed to create exchange order:', error);
      throw error;
    }
  }

  async getExchangeOrderById(id: string): Promise<ExchangeOrder | null> {
    try {
      const [order] = await db.select().from(exchangeOrders).where(eq(exchangeOrders.id, id));
      return order || null;
    } catch (error) {
      logger.error(`Failed to get exchange order by ID ${id}:`, error);
      throw error;
    }
  }

  async getExchangeOrderByOrderId(orderId: string): Promise<ExchangeOrder | null> {
    try {
      const [order] = await db
        .select()
        .from(exchangeOrders)
        .where(eq(exchangeOrders.orderId, orderId));
      return order || null;
    } catch (error) {
      logger.error(`Failed to get exchange order by order ID ${orderId}:`, error);
      throw error;
    }
  }

  async getExchangeOrderByQuoteId(quoteId: string): Promise<ExchangeOrder | null> {
    try {
      const [order] = await db
        .select()
        .from(exchangeOrders)
        .where(eq(exchangeOrders.quoteId, quoteId));
      return order || null;
    } catch (error) {
      logger.error(`Failed to get exchange order by quote ID ${quoteId}:`, error);
      throw error;
    }
  }

  async updateOrderStatus(
    id: string,
    status: 'quote_pending' | 'quote_expired' | 'processing' | 'completed' | 'failed' | 'cancelled'
  ): Promise<ExchangeOrder | null> {
    try {
      const [order] = await db
        .update(exchangeOrders)
        .set({ status, updatedAt: new Date() })
        .where(eq(exchangeOrders.id, id))
        .returning();
      return order || null;
    } catch (error) {
      logger.error(`Failed to update order status ${id}:`, error);
      throw error;
    }
  }

  async updateOrderFinalAmount(id: string, finalAmount: number): Promise<ExchangeOrder | null> {
    try {
      const [order] = await db
        .update(exchangeOrders)
        .set({ finalDestinationAmount: finalAmount, updatedAt: new Date() })
        .where(eq(exchangeOrders.id, id))
        .returning();
      return order || null;
    } catch (error) {
      logger.error(`Failed to update order final amount ${id}:`, error);
      throw error;
    }
  }

  async updateOrderExecutedAt(id: string, executedAt: Date): Promise<ExchangeOrder | null> {
    try {
      const [order] = await db
        .update(exchangeOrders)
        .set({ executedAt, updatedAt: new Date() })
        .where(eq(exchangeOrders.id, id))
        .returning();
      return order || null;
    } catch (error) {
      logger.error(`Failed to update order executed at ${id}:`, error);
      throw error;
    }
  }

  // Quote operations (needed for order processing)
  async getExchangeQuoteById(id: string): Promise<ExchangeQuote | null> {
    try {
      const [quote] = await db.select().from(exchangeQuotes).where(eq(exchangeQuotes.id, id));
      return quote || null;
    } catch (error) {
      logger.error(`Failed to get exchange quote by ID ${id}:`, error);
      throw error;
    }
  }

  async updateQuoteStatus(
    id: string,
    status: 'active' | 'expired' | 'confirmed' | 'cancelled'
  ): Promise<ExchangeQuote | null> {
    try {
      const [quote] = await db
        .update(exchangeQuotes)
        .set({ status, updatedAt: new Date() })
        .where(eq(exchangeQuotes.id, id))
        .returning();
      return quote || null;
    } catch (error) {
      logger.error(`Failed to update quote status ${id}:`, error);
      throw error;
    }
  }

  async validateQuote(
    quoteId: string
  ): Promise<{ valid: boolean; quote?: ExchangeQuote; error?: string }> {
    try {
      const quote = await this.getExchangeQuoteByQuoteId(quoteId);

      if (!quote) {
        return { valid: false, error: 'Quote not found' };
      }

      if (quote.status !== 'active') {
        return { valid: false, error: `Quote is ${quote.status}` };
      }

      if (quote.expiresAt < new Date()) {
        await this.updateQuoteStatus(quote.id, 'expired');
        return { valid: false, error: 'Quote has expired' };
      }

      return { valid: true, quote };
    } catch (error) {
      logger.error(`Failed to validate quote ${quoteId}:`, error);
      throw error;
    }
  }

  async getExchangeQuoteByQuoteId(quoteId: string): Promise<ExchangeQuote | null> {
    try {
      const [quote] = await db
        .select()
        .from(exchangeQuotes)
        .where(eq(exchangeQuotes.quoteId, quoteId));
      return quote || null;
    } catch (error) {
      logger.error(`Failed to get exchange quote by quote ID ${quoteId}:`, error);
      throw error;
    }
  }

  async getFeesByExchangeQuoteId(exchangeQuoteId: string): Promise<FeeBreakdown[]> {
    try {
      const fees = await db
        .select()
        .from(feeBreakdowns)
        .where(eq(feeBreakdowns.exchangeQuoteId, exchangeQuoteId))
        .orderBy(feeBreakdowns.createdAt);
      return fees;
    } catch (error) {
      logger.error(`Failed to get fees for exchange quote ${exchangeQuoteId}:`, error);
      throw error;
    }
  }

  // Recipient info operations
  async createRecipientInfo(recipientData: NewRecipientInfo): Promise<RecipientInfo> {
    try {
      const [recipient] = await db.insert(recipientInfo).values(recipientData).returning();
      if (!recipient) {
        throw new Error('Failed to create recipient info: no data returned');
      }
      return recipient;
    } catch (error) {
      logger.error('Failed to create recipient info:', error);
      throw error;
    }
  }

  async getRecipientInfoByExchangeOrderId(exchangeOrderId: string): Promise<RecipientInfo | null> {
    try {
      const [recipient] = await db
        .select()
        .from(recipientInfo)
        .where(eq(recipientInfo.exchangeOrderId, exchangeOrderId));
      return recipient || null;
    } catch (error) {
      logger.error(`Failed to get recipient info for exchange order ${exchangeOrderId}:`, error);
      throw error;
    }
  }

  // Webhook event operations
  async createWebhookEvent(eventData: NewWebhookEvent): Promise<WebhookEvent> {
    try {
      const [event] = await db.insert(webhookEvents).values(eventData).returning();
      if (!event) {
        throw new Error('Failed to create webhook event: no data returned');
      }
      return event;
    } catch (error) {
      logger.error('Failed to create webhook event:', error);
      throw error;
    }
  }

  async getWebhookEventsByExchangeOrderId(exchangeOrderId: string): Promise<WebhookEvent[]> {
    try {
      return await db
        .select()
        .from(webhookEvents)
        .where(eq(webhookEvents.exchangeOrderId, exchangeOrderId))
        .orderBy(webhookEvents.createdAt);
    } catch (error) {
      logger.error(`Failed to get webhook events for exchange order ${exchangeOrderId}:`, error);
      throw error;
    }
  }

  // Onramp transaction operations
  async createOnrampTransaction(transactionData: NewOnrampTransaction): Promise<OnrampTransaction> {
    try {
      const [transaction] = await db.insert(onrampTransactions).values(transactionData).returning();
      if (!transaction) {
        throw new Error('Failed to create onramp transaction: no data returned');
      }
      return transaction;
    } catch (error) {
      logger.error('Failed to create onramp transaction:', error);
      throw error;
    }
  }

  async getOnrampTransactionsByExchangeOrderId(
    exchangeOrderId: string
  ): Promise<OnrampTransaction[]> {
    try {
      return await db
        .select()
        .from(onrampTransactions)
        .where(eq(onrampTransactions.exchangeOrderId, exchangeOrderId))
        .orderBy(onrampTransactions.createdAt);
    } catch (error) {
      logger.error(
        `Failed to get onramp transactions for exchange order ${exchangeOrderId}:`,
        error
      );
      throw error;
    }
  }

  // Offramp transaction operations
  async createOfframpTransaction(
    transactionData: NewOfframpTransaction
  ): Promise<OfframpTransaction> {
    try {
      const [transaction] = await db
        .insert(offrampTransactions)
        .values(transactionData)
        .returning();
      if (!transaction) {
        throw new Error('Failed to create offramp transaction: no data returned');
      }
      return transaction;
    } catch (error) {
      logger.error('Failed to create offramp transaction:', error);
      throw error;
    }
  }

  async getOfframpTransactionsByExchangeOrderId(
    exchangeOrderId: string
  ): Promise<OfframpTransaction[]> {
    try {
      return await db
        .select()
        .from(offrampTransactions)
        .where(eq(offrampTransactions.exchangeOrderId, exchangeOrderId))
        .orderBy(offrampTransactions.createdAt);
    } catch (error) {
      logger.error(
        `Failed to get offramp transactions for exchange order ${exchangeOrderId}:`,
        error
      );
      throw error;
    }
  }

  // Fee operations
  async updateFeeProvider(
    exchangeQuoteId: string,
    feeName: string,
    provider: string
  ): Promise<void> {
    try {
      await db
        .update(feeBreakdowns)
        .set({ provider })
        .where(
          and(
            eq(feeBreakdowns.exchangeQuoteId, exchangeQuoteId),
            eq(feeBreakdowns.feeName, feeName)
          )
        );

      logger.info(`Updated fee provider for ${feeName} to ${provider}`, {
        exchangeQuoteId,
        feeName,
        provider,
      });
    } catch (error) {
      logger.error('Failed to update fee provider:', error);
      throw error;
    }
  }
}
