import type { NewExchangeOrder } from '@/shared/db/schema';
import type { PaymentService } from '@/shared/services/paymentService';
import { logger } from '@/shared/utils/logger';
import type { OrderRepository } from './repository';
import type { ExchangeOrderConfirmation, ExchangeOrderResponse, FeeBreakdown } from './types';

export class OrderService {
  constructor(
    private repository: OrderRepository,
    private paymentService: PaymentService
  ) {}

  /**
   * Confirm an exchange order from a quote
   */
  async confirmOrder(confirmation: ExchangeOrderConfirmation): Promise<ExchangeOrderResponse> {
    const { quoteId, recipientInfo } = confirmation;

    // Validate quote is still active
    const quoteValidation = await this.repository.validateQuote(quoteId);
    if (!quoteValidation.valid || !quoteValidation.quote) {
      throw new Error(quoteValidation.error || 'Invalid quote');
    }

    const quote = quoteValidation.quote;

    // Generate unique order ID
    const orderId = this.generateOrderId();

    // Create exchange order
    const newOrder: NewExchangeOrder = {
      orderId,
      quoteId: quote.id,
      status: 'processing',
      finalDestinationAmount: quote.destinationAmount,
    };

    const order = await this.repository.createExchangeOrder(newOrder);

    // Update quote status to confirmed
    await this.repository.updateQuoteStatus(quote.id, 'confirmed');

    // Create recipient info
    await this.repository.createRecipientInfo({
      exchangeOrderId: order.id,
      name: recipientInfo.name,
      email: recipientInfo.email,
      phone: recipientInfo.phone,
      address: recipientInfo.address,
    });

    // Fees are already stored with the quote, no need to recreate them

    // Execute the actual exchange asynchronously
    this.executeExchangeAsync(order.id, quote).catch((error) => {
      logger.error('Exchange execution failed', { orderId: order.orderId, error });
      this.repository.updateOrderStatus(order.id, 'failed');
    });

    // Get fee breakdown from the quote
    const fees = await this.repository.getFeesByExchangeQuoteId(quote.id);
    const feeBreakdown = this.buildFeeBreakdownFromRecords(fees);

    return {
      orderId: order.orderId,
      quoteId: quote.quoteId,
      status: order.status as
        | 'quote_pending'
        | 'quote_expired'
        | 'processing'
        | 'completed'
        | 'failed'
        | 'cancelled',
      sourceAmount: quote.sourceAmount,
      destinationCurrency: quote.destinationCurrency,
      finalDestinationAmount: order.finalDestinationAmount,
      exchangeRate: Number(quote.exchangeRate),
      fees: feeBreakdown,
      estimatedDeliveryTime: quote.estimatedDeliveryTime || '',
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }

  /**
   * Get order by ID
   */
  async getOrder(orderId: string): Promise<ExchangeOrderResponse | null> {
    const order = await this.repository.getExchangeOrderByOrderId(orderId);
    if (!order) {
      return null;
    }

    const quote = await this.repository.getExchangeQuoteById(order.quoteId);
    if (!quote) {
      return null;
    }

    // Get fee breakdown from the quote
    const fees = await this.repository.getFeesByExchangeQuoteId(quote.id);
    const feeBreakdown = this.buildFeeBreakdownFromRecords(fees);

    return {
      orderId: order.orderId,
      quoteId: quote.quoteId,
      status: order.status as
        | 'quote_pending'
        | 'quote_expired'
        | 'processing'
        | 'completed'
        | 'failed'
        | 'cancelled',
      sourceAmount: quote.sourceAmount,
      destinationCurrency: quote.destinationCurrency,
      finalDestinationAmount: order.finalDestinationAmount,
      exchangeRate: Number(quote.exchangeRate),
      fees: feeBreakdown,
      estimatedDeliveryTime: quote.estimatedDeliveryTime || '',
      ...(order.executedAt && { executedAt: order.executedAt.toISOString() }),
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }

  /**
   * Execute the actual exchange (async)
   */
  private async executeExchangeAsync(
    orderId: string,
    quote: {
      quoteId: string;
      netUsdAmount: number;
      netDestinationAmount: number;
      destinationCurrency: string;
    }
  ): Promise<void> {
    try {
      // This would integrate with the existing payment service logic
      // For now, we'll simulate the process

      logger.info('Starting exchange execution', { orderId, quoteId: quote.quoteId });

      // Simulate onramp collection (collect USD)
      await this.paymentService.collectUSD(quote.netUsdAmount);

      // Simulate offramp payout (send to recipient)
      const offrampResult = await this.paymentService.payoutToLocalCurrency(
        quote.netDestinationAmount,
        quote.destinationCurrency
      );

      // Update order with final amounts
      await this.repository.updateOrderFinalAmount(orderId, offrampResult.amount);

      // Mark as completed
      await this.repository.updateOrderStatus(orderId, 'completed');
      await this.repository.updateOrderExecutedAt(orderId, new Date());

      logger.info('Exchange execution completed', { orderId, finalAmount: offrampResult.amount });
    } catch (error) {
      logger.error('Exchange execution failed', { orderId, error });
      await this.repository.updateOrderStatus(orderId, 'failed');
      throw error;
    }
  }

  /**
   * Generate a user-friendly order ID
   */
  private generateOrderId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `order_${timestamp}_${random}`;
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
