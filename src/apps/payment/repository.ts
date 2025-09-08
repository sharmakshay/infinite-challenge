import { db } from '@/shared/db/connection';
import {
  type FeeBreakdown,
  type NewFeeBreakdown,
  type NewOfframpTransaction,
  type NewOnrampTransaction,
  type NewPayment,
  type NewPaymentMetadata,
  type NewRecipientInfo,
  type NewWebhookEvent,
  type OfframpTransaction,
  type OnrampTransaction,
  type Payment,
  type PaymentMetadata,
  type RecipientInfo,
  type WebhookEvent,
  feeBreakdowns,
  offrampTransactions,
  onrampTransactions,
  paymentMetadata,
  payments,
  recipientInfo,
  webhookEvents,
} from '@/shared/db/schema';
import { logger } from '@/shared/utils/logger';
import { and, eq } from 'drizzle-orm';

export class PaymentRepository {
  // Payment CRUD operations
  async createPayment(paymentData: NewPayment): Promise<Payment> {
    try {
      const [payment] = await db.insert(payments).values(paymentData).returning();
      if (!payment) {
        throw new Error('Failed to create payment: no data returned');
      }
      logger.info(`Payment created with ID: ${payment.id}`);
      return payment;
    } catch (error) {
      logger.error('Failed to create payment:', error);
      throw error;
    }
  }

  async getPaymentById(id: string): Promise<Payment | null> {
    try {
      const [payment] = await db.select().from(payments).where(eq(payments.id, id));
      return payment || null;
    } catch (error) {
      logger.error(`Failed to get payment by ID ${id}:`, error);
      throw error;
    }
  }

  async getPaymentByIdempotencyKey(idempotencyKey: string): Promise<Payment | null> {
    try {
      const [payment] = await db
        .select()
        .from(payments)
        .where(eq(payments.idempotencyKey, idempotencyKey));
      return payment || null;
    } catch (error) {
      logger.error(`Failed to get payment by idempotency key ${idempotencyKey}:`, error);
      throw error;
    }
  }

  async updatePayment(id: string, updates: Partial<NewPayment>): Promise<Payment | null> {
    try {
      const [payment] = await db
        .update(payments)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(payments.id, id))
        .returning();
      return payment || null;
    } catch (error) {
      logger.error(`Failed to update payment ${id}:`, error);
      throw error;
    }
  }

  async deletePayment(id: string): Promise<boolean> {
    try {
      const result = await db.delete(payments).where(eq(payments.id, id));
      return result.length > 0;
    } catch (error) {
      logger.error(`Failed to delete payment ${id}:`, error);
      throw error;
    }
  }

  // Fee breakdown operations
  async createFeeBreakdown(feeData: NewFeeBreakdown): Promise<FeeBreakdown> {
    try {
      const [feeBreakdown] = await db.insert(feeBreakdowns).values(feeData).returning();
      if (!feeBreakdown) {
        throw new Error('Failed to create fee breakdown: no data returned');
      }
      return feeBreakdown;
    } catch (error) {
      logger.error('Failed to create fee breakdown:', error);
      throw error;
    }
  }

  async getFeeBreakdownByPaymentId(paymentId: string): Promise<FeeBreakdown | null> {
    try {
      const [feeBreakdown] = await db
        .select()
        .from(feeBreakdowns)
        .where(eq(feeBreakdowns.paymentId, paymentId));
      return feeBreakdown || null;
    } catch (error) {
      logger.error(`Failed to get fee breakdown for payment ${paymentId}:`, error);
      throw error;
    }
  }

  async createFeeRecord(feeData: NewFeeBreakdown): Promise<FeeBreakdown> {
    try {
      const [feeRecord] = await db.insert(feeBreakdowns).values(feeData).returning();
      if (!feeRecord) {
        throw new Error('Failed to create fee record: no data returned');
      }
      return feeRecord;
    } catch (error) {
      logger.error('Failed to create fee record:', error);
      throw error;
    }
  }

  async getFeesByPaymentId(paymentId: string): Promise<FeeBreakdown[]> {
    try {
      const fees = await db
        .select()
        .from(feeBreakdowns)
        .where(eq(feeBreakdowns.paymentId, paymentId))
        .orderBy(feeBreakdowns.createdAt);
      return fees;
    } catch (error) {
      logger.error(`Failed to get fees for payment ${paymentId}:`, error);
      throw error;
    }
  }

  async getFeesByPaymentIdAndType(
    paymentId: string,
    feeType: 'internal' | 'onramp' | 'offramp'
  ): Promise<FeeBreakdown[]> {
    try {
      const fees = await db
        .select()
        .from(feeBreakdowns)
        .where(and(eq(feeBreakdowns.paymentId, paymentId), eq(feeBreakdowns.feeType, feeType)))
        .orderBy(feeBreakdowns.createdAt);
      return fees;
    } catch (error) {
      logger.error(`Failed to get ${feeType} fees for payment ${paymentId}:`, error);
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

  async getRecipientInfoByPaymentId(paymentId: string): Promise<RecipientInfo | null> {
    try {
      const [recipient] = await db
        .select()
        .from(recipientInfo)
        .where(eq(recipientInfo.paymentId, paymentId));
      return recipient || null;
    } catch (error) {
      logger.error(`Failed to get recipient info for payment ${paymentId}:`, error);
      throw error;
    }
  }

  // Payment metadata operations
  async createPaymentMetadata(metadataData: NewPaymentMetadata): Promise<PaymentMetadata> {
    try {
      const [metadata] = await db.insert(paymentMetadata).values(metadataData).returning();
      if (!metadata) {
        throw new Error('Failed to create payment metadata: no data returned');
      }
      return metadata;
    } catch (error) {
      logger.error('Failed to create payment metadata:', error);
      throw error;
    }
  }

  async getPaymentMetadataByPaymentId(paymentId: string): Promise<PaymentMetadata[]> {
    try {
      return await db
        .select()
        .from(paymentMetadata)
        .where(eq(paymentMetadata.paymentId, paymentId));
    } catch (error) {
      logger.error(`Failed to get payment metadata for payment ${paymentId}:`, error);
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

  async getWebhookEventsByPaymentId(paymentId: string): Promise<WebhookEvent[]> {
    try {
      return await db
        .select()
        .from(webhookEvents)
        .where(eq(webhookEvents.paymentId, paymentId))
        .orderBy(webhookEvents.createdAt);
    } catch (error) {
      logger.error(`Failed to get webhook events for payment ${paymentId}:`, error);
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

  async getOnrampTransactionsByPaymentId(paymentId: string): Promise<OnrampTransaction[]> {
    try {
      return await db
        .select()
        .from(onrampTransactions)
        .where(eq(onrampTransactions.paymentId, paymentId))
        .orderBy(onrampTransactions.createdAt);
    } catch (error) {
      logger.error(`Failed to get onramp transactions for payment ${paymentId}:`, error);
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

  async getOfframpTransactionsByPaymentId(paymentId: string): Promise<OfframpTransaction[]> {
    try {
      return await db
        .select()
        .from(offrampTransactions)
        .where(eq(offrampTransactions.paymentId, paymentId))
        .orderBy(offrampTransactions.createdAt);
    } catch (error) {
      logger.error(`Failed to get offramp transactions for payment ${paymentId}:`, error);
      throw error;
    }
  }

  // Complex queries
  async getPaymentWithDetails(id: string): Promise<{
    payment: Payment;
    feeBreakdown: FeeBreakdown | null;
    recipientInfo: RecipientInfo | null;
    metadata: PaymentMetadata[];
    onrampTransactions: OnrampTransaction[];
    offrampTransactions: OfframpTransaction[];
    webhookEvents: WebhookEvent[];
  } | null> {
    try {
      const payment = await this.getPaymentById(id);
      if (!payment) {
        return null;
      }

      const [
        feeBreakdown,
        recipient,
        metadata,
        onrampTransactions,
        offrampTransactions,
        webhookEvents,
      ] = await Promise.all([
        this.getFeeBreakdownByPaymentId(id),
        this.getRecipientInfoByPaymentId(id),
        this.getPaymentMetadataByPaymentId(id),
        this.getOnrampTransactionsByPaymentId(id),
        this.getOfframpTransactionsByPaymentId(id),
        this.getWebhookEventsByPaymentId(id),
      ]);

      return {
        payment,
        feeBreakdown,
        recipientInfo: recipient,
        metadata,
        onrampTransactions,
        offrampTransactions,
        webhookEvents,
      };
    } catch (error) {
      logger.error(`Failed to get payment details for ${id}:`, error);
      throw error;
    }
  }

  // Get payments by status
  async getPaymentsByStatus(status: string, limit = 100, offset = 0): Promise<Payment[]> {
    try {
      return await db
        .select()
        .from(payments)
        .where(
          eq(
            payments.status,
            status as 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'
          )
        )
        .limit(limit)
        .offset(offset)
        .orderBy(payments.createdAt);
    } catch (error) {
      logger.error(`Failed to get payments by status ${status}:`, error);
      throw error;
    }
  }

  // Get payments by date range
  async getPaymentsByDateRange(
    startDate: Date,
    endDate: Date,
    limit = 100,
    offset = 0
  ): Promise<Payment[]> {
    try {
      return await db
        .select()
        .from(payments)
        .where(and(eq(payments.createdAt, startDate), eq(payments.createdAt, endDate)))
        .limit(limit)
        .offset(offset)
        .orderBy(payments.createdAt);
    } catch (error) {
      logger.error('Failed to get payments by date range:', error);
      throw error;
    }
  }
}
