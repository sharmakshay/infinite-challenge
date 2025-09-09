import { db } from '@/shared/db/connection';
import {
  type ExchangeQuote,
  type FeeBreakdown,
  type NewExchangeQuote,
  type NewFeeBreakdown,
  exchangeQuotes,
  feeBreakdowns,
} from '@/shared/db/schema';
import { logger } from '@/shared/utils/logger';
import { and, eq } from 'drizzle-orm';

export class QuoteRepository {
  // Exchange Quote operations
  async createExchangeQuote(quoteData: NewExchangeQuote): Promise<ExchangeQuote> {
    try {
      const [quote] = await db.insert(exchangeQuotes).values(quoteData).returning();
      if (!quote) {
        throw new Error('Failed to create exchange quote: no data returned');
      }
      logger.info(`Exchange quote created with ID: ${quote.id}`);
      return quote;
    } catch (error) {
      logger.error('Failed to create exchange quote:', error);
      throw error;
    }
  }

  async getExchangeQuoteById(id: string): Promise<ExchangeQuote | null> {
    try {
      const [quote] = await db.select().from(exchangeQuotes).where(eq(exchangeQuotes.id, id));
      return quote || null;
    } catch (error) {
      logger.error(`Failed to get exchange quote by ID ${id}:`, error);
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

  // Fee breakdown operations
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

  async getFeesByExchangeQuoteIdAndType(
    exchangeQuoteId: string,
    feeType: 'internal' | 'onramp' | 'offramp'
  ): Promise<FeeBreakdown[]> {
    try {
      const fees = await db
        .select()
        .from(feeBreakdowns)
        .where(
          and(
            eq(feeBreakdowns.exchangeQuoteId, exchangeQuoteId),
            eq(feeBreakdowns.feeType, feeType)
          )
        )
        .orderBy(feeBreakdowns.createdAt);
      return fees;
    } catch (error) {
      logger.error(`Failed to get ${feeType} fees for exchange quote ${exchangeQuoteId}:`, error);
      throw error;
    }
  }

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
