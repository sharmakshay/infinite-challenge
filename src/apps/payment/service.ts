import { ExchangeRateService } from '@/shared/services/exchangeRateService';
import { FeeEngine } from '@/shared/services/feeEngine';
import { IdempotencyService } from '@/shared/services/idempotencyService';
import { logger } from '@/shared/utils/logger';
import { v4 as uuidv4 } from 'uuid';
import {
  MockCircleProvider,
  MockPayPalProvider,
  MockStripeProvider,
  MockWiseProvider,
} from './providers';
import { PaymentRepository } from './repository';
import type {
  OfframpProvider,
  OnrampProvider,
  PaymentRequest,
  PaymentResponse,
  WebhookEvent,
  WebhookEventType,
} from './types';

export class PaymentService {
  private feeEngine: FeeEngine;
  private exchangeRateService: ExchangeRateService;
  private idempotencyService: IdempotencyService;
  private paymentRepository: PaymentRepository;
  private onrampProviders: OnrampProvider[];
  private offrampProviders: OfframpProvider[];

  constructor() {
    this.feeEngine = new FeeEngine();
    this.exchangeRateService = new ExchangeRateService();
    this.idempotencyService = new IdempotencyService();
    this.paymentRepository = new PaymentRepository();

    // Initialize providers
    this.onrampProviders = [new MockStripeProvider(), new MockCircleProvider()];

    this.offrampProviders = [new MockWiseProvider(), new MockPayPalProvider()];
  }

  async createPayment(request: PaymentRequest): Promise<PaymentResponse> {
    const startTime = Date.now();
    logger.info(`Creating payment for ${request.amount} USD to ${request.destinationCurrency}`);

    try {
      // Validate request first (before any database operations)
      this.validatePaymentRequest(request);

      // Check idempotency - first check database, then cache
      const existingPayment = await this.paymentRepository.getPaymentByIdempotencyKey(
        request.idempotencyKey
      );
      if (existingPayment) {
        logger.info(`Returning existing payment for idempotency key: ${request.idempotencyKey}`);
        return this.mapDbPaymentToResponse(existingPayment);
      }

      // Also check cache for recently created payments
      const cachedPayment = await this.idempotencyService.get(request.idempotencyKey);
      if (cachedPayment) {
        logger.info(`Returning cached payment for idempotency key: ${request.idempotencyKey}`);
        return cachedPayment;
      }

      // Step 1: Calculate internal platform fees
      const internalFees = this.feeEngine.calculateFees(
        request.amount,
        request.destinationCurrency,
        request.destinationCountry
      );

      // Step 2: Calculate net USD amount after internal fees
      const netUsdAmount = request.amount - internalFees.totalFee;

      // Step 3: Get exchange rate and convert net USD amount
      const { rate } = await this.exchangeRateService.convertAmount(
        netUsdAmount,
        request.destinationCurrency
      );

      // Step 4: Calculate net destination amount (before offramp fees)
      const netDestinationAmount = Math.round(netUsdAmount * rate);

      // Step 5: Calculate final destination amount (will be updated after offramp)
      const destinationAmount = netDestinationAmount; // Will be updated after offramp fees

      // Create payment in database
      const paymentId = uuidv4();
      const now = new Date();

      await this.paymentRepository.createPayment({
        id: paymentId,
        idempotencyKey: request.idempotencyKey,
        status: 'pending',
        amount: request.amount,
        destinationCurrency: request.destinationCurrency,
        destinationAmount,
        exchangeRate: rate.toString(),
        estimatedDeliveryTime: this.getEstimatedDeliveryTime(request.destinationCurrency),
        // Calculated amounts for easy access
        netUsdAmount,
        netDestinationAmount,
        createdAt: now,
        updatedAt: now,
      });

      // Create internal fee records
      await this.createInternalFeeRecords(paymentId, internalFees);

      // Create recipient info
      await this.paymentRepository.createRecipientInfo({
        paymentId,
        name: request.recipientInfo.name,
        email: request.recipientInfo.email,
        phone: request.recipientInfo.phone || null,
        address: request.recipientInfo.address,
        createdAt: now,
      });

      // Create payment metadata if provided
      if (request.metadata) {
        for (const [key, value] of Object.entries(request.metadata)) {
          await this.paymentRepository.createPaymentMetadata({
            paymentId,
            key,
            value: typeof value === 'string' ? value : JSON.stringify(value),
            createdAt: now,
          });
        }
      }

      // Create payment response
      const payment: PaymentResponse = {
        id: paymentId,
        status: 'pending',
        amount: request.amount,
        destinationCurrency: request.destinationCurrency,
        destinationAmount,
        fees: await this.buildFeeBreakdownResponse(paymentId),
        exchangeRate: rate,
        estimatedDeliveryTime: this.getEstimatedDeliveryTime(request.destinationCurrency),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      // Store for idempotency cache
      await this.idempotencyService.set(request.idempotencyKey, payment);

      // Process payment asynchronously
      this.processPaymentAsync(payment, request);

      const processingTime = Date.now() - startTime;
      logger.info(`Payment created successfully in ${processingTime}ms`, {
        paymentId: payment.id,
      });

      return payment;
    } catch (error) {
      logger.error('Failed to create payment:', error);
      throw error;
    }
  }

  private async processPaymentAsync(
    payment: PaymentResponse,
    request: PaymentRequest
  ): Promise<void> {
    try {
      // Update status to processing in database
      await this.paymentRepository.updatePayment(payment.id, { status: 'processing' });
      payment.status = 'processing';
      payment.updatedAt = new Date().toISOString();
      await this.idempotencyService.set(request.idempotencyKey, payment);

      // Step 1: Collect USD (Onramp) - collect the full amount from user
      logger.info(`Starting USD collection for payment ${payment.id}`);
      const onrampResult = await this.collectUSD(payment.amount, request.metadata);

      if (!onrampResult.success) {
        throw new Error(`USD collection failed: ${onrampResult.status}`);
      }

      // Store onramp transaction
      await this.paymentRepository.createOnrampTransaction({
        paymentId: payment.id,
        provider: 'stripe', // This would be dynamic based on which provider succeeded
        transactionId: onrampResult.transactionId,
        status: onrampResult.status,
        amount: onrampResult.amount,
        fees: onrampResult.fees || null,
        metadata: onrampResult.metadata,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Create onramp fee record
      if (onrampResult.fees) {
        await this.createOnrampFeeRecord(
          payment.id,
          'stripe', // This would be dynamic based on which provider succeeded
          onrampResult.fees,
          'USD'
        );
      }

      // Step 2: Payout to local currency (Offramp) - use net destination amount
      logger.info(`Starting payout for payment ${payment.id}`);
      const offrampResult = await this.payoutToLocalCurrency(
        payment.destinationAmount, // This is the net destination amount
        payment.destinationCurrency,
        request.recipientInfo
      );

      if (!offrampResult.success) {
        throw new Error(`Payout failed: ${offrampResult.status}`);
      }

      // Store offramp transaction
      await this.paymentRepository.createOfframpTransaction({
        paymentId: payment.id,
        provider: 'wise', // This would be dynamic based on which provider succeeded
        transactionId: offrampResult.transactionId,
        status: offrampResult.status,
        amount: offrampResult.amount,
        currency: offrampResult.currency,
        estimatedDeliveryTime: offrampResult.estimatedDeliveryTime || null,
        fees: offrampResult.fees || null,
        metadata: offrampResult.metadata,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Calculate final amounts after offramp fees
      const finalDestinationAmount = offrampResult.amount - (offrampResult.fees || 0);

      // Update payment with final destination amount
      await this.paymentRepository.updatePayment(payment.id, {
        destinationAmount: finalDestinationAmount,
      });

      // Create offramp fee record
      if (offrampResult.fees) {
        await this.createOfframpFeeRecord(
          payment.id,
          'wise', // This would be dynamic based on which provider succeeded
          offrampResult.fees,
          offrampResult.currency
        );
      }

      // Update payment status to completed in database
      await this.paymentRepository.updatePayment(payment.id, { status: 'completed' });
      payment.status = 'completed';
      payment.updatedAt = new Date().toISOString();
      await this.idempotencyService.set(request.idempotencyKey, payment);

      // Send webhook notification
      await this.sendWebhookNotification(
        'payment.completed',
        payment as unknown as Record<string, unknown>
      );

      logger.info(`Payment ${payment.id} completed successfully`);
    } catch (error) {
      logger.error(`Payment processing failed for ${payment.id}:`, error);

      // Update payment status to failed in database
      await this.paymentRepository.updatePayment(payment.id, { status: 'failed' });
      payment.status = 'failed';
      payment.updatedAt = new Date().toISOString();
      await this.idempotencyService.set(request.idempotencyKey, payment);

      // Send webhook notification
      await this.sendWebhookNotification('payment.failed', {
        ...payment,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  private async collectUSD(
    amount: number,
    metadata?: Record<string, unknown>
  ): Promise<{
    success: boolean;
    transactionId: string;
    status: string;
    amount: number;
    fees?: number;
    metadata?: Record<string, unknown>;
  }> {
    // Try providers in order until one succeeds
    for (const provider of this.onrampProviders) {
      try {
        logger.info(`Attempting USD collection with ${provider.name}`);
        const result = await provider.collectUSD(amount, metadata);
        if (result.success) {
          return result;
        }
      } catch (error) {
        logger.warn(`${provider.name} failed:`, error);
      }
    }

    throw new Error('All onramp providers failed');
  }

  private async payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown>
  ): Promise<{
    success: boolean;
    transactionId: string;
    status: string;
    amount: number;
    currency: string;
    estimatedDeliveryTime?: string;
    fees?: number;
    metadata?: Record<string, unknown>;
  }> {
    // Try providers in order until one succeeds
    for (const provider of this.offrampProviders) {
      try {
        logger.info(`Attempting payout with ${provider.name}`);
        const result = await provider.payoutToLocalCurrency(amount, currency, recipientInfo);
        if (result.success) {
          return result;
        }
      } catch (error) {
        logger.warn(`${provider.name} failed:`, error);
      }
    }

    throw new Error('All offramp providers failed');
  }

  private validatePaymentRequest(request: PaymentRequest): void {
    if (!request.idempotencyKey) {
      throw new Error('Idempotency key is required');
    }

    if (request.amount <= 0) {
      throw new Error('Amount must be greater than 0');
    }

    if (!request.destinationCurrency) {
      throw new Error('Destination currency is required');
    }

    if (!request.destinationCountry) {
      throw new Error('Destination country is required');
    }

    if (!request.recipientInfo?.name || !request.recipientInfo?.email) {
      throw new Error('Recipient name and email are required');
    }

    // Validate currency is supported
    const supportedCurrencies = this.exchangeRateService.getSupportedCurrencies();
    if (!supportedCurrencies.includes(request.destinationCurrency)) {
      throw new Error(`Unsupported currency: ${request.destinationCurrency}`);
    }
  }

  private getEstimatedDeliveryTime(currency: string): string {
    const deliveryTimes: Record<string, string> = {
      EUR: '1-2 business days',
      GBP: '1-2 business days',
      CAD: '1-2 business days',
      AUD: '1-3 business days',
      JPY: '1-2 business days',
      INR: '1-3 business days',
      MXN: '1-2 business days',
      BRL: '1-3 business days',
    };

    return deliveryTimes[currency] || '1-3 business days';
  }

  private async sendWebhookNotification(
    type: WebhookEventType,
    data: Record<string, unknown>
  ): Promise<void> {
    // In a real implementation, this would send to configured webhook endpoints
    const event: WebhookEvent = {
      id: uuidv4(),
      type,
      data,
      timestamp: new Date().toISOString(),
    };

    logger.info(`Webhook event: ${type}`, event);

    // Mock webhook delivery
    setTimeout(() => {
      logger.info(`Webhook delivered: ${type}`);
    }, 100);
  }

  async getPayment(id: string): Promise<PaymentResponse | null> {
    try {
      logger.info(`Getting payment: ${id}`);
      const paymentDetails = await this.paymentRepository.getPaymentWithDetails(id);

      if (!paymentDetails) {
        return null;
      }

      // Get fee breakdown
      const feeBreakdown = paymentDetails.feeBreakdown;
      if (!feeBreakdown) {
        throw new Error('Fee breakdown not found for payment');
      }

      return {
        id: paymentDetails.payment.id,
        status: paymentDetails.payment.status as
          | 'pending'
          | 'processing'
          | 'completed'
          | 'failed'
          | 'cancelled',
        amount: paymentDetails.payment.amount,
        destinationCurrency: paymentDetails.payment.destinationCurrency,
        destinationAmount: paymentDetails.payment.destinationAmount,
        fees: {
          baseFee: feeBreakdown.baseFee,
          currencyConversionFee: feeBreakdown.currencyConversionFee,
          destinationFee: feeBreakdown.destinationFee,
          totalFee: feeBreakdown.totalFee,
          totalFeePercentage: Number.parseFloat(feeBreakdown.totalFeePercentage),
        },
        exchangeRate: Number.parseFloat(paymentDetails.payment.exchangeRate),
        estimatedDeliveryTime: paymentDetails.payment.estimatedDeliveryTime || '',
        createdAt: paymentDetails.payment.createdAt.toISOString(),
        updatedAt: paymentDetails.payment.updatedAt.toISOString(),
      };
    } catch (error) {
      logger.error(`Failed to get payment ${id}:`, error);
      throw error;
    }
  }

  async getSupportedCurrencies(): Promise<string[]> {
    return this.exchangeRateService.getSupportedCurrencies();
  }

  async getFeeEstimate(
    amount: number,
    currency: string,
    country: string
  ): Promise<{
    amount: number;
    currency: string;
    country: string;
    fees: {
      baseFee: number;
      currencyConversionFee: number;
      destinationFee: number;
      totalFee: number;
      totalFeePercentage: number;
    };
    exchangeRate: number;
    destinationAmount: number;
    estimatedDeliveryTime: string;
  }> {
    const fees = this.feeEngine.calculateFees(amount, currency, country);
    const { rate } = await this.exchangeRateService.convertAmount(amount, currency);

    return {
      amount,
      currency,
      country,
      fees,
      exchangeRate: rate,
      destinationAmount: Math.round(amount * rate),
      estimatedDeliveryTime: this.getEstimatedDeliveryTime(currency),
    };
  }

  private async mapDbPaymentToResponse(dbPayment: {
    id: string;
    status: string;
    amount: number;
    destinationCurrency: string;
    destinationAmount: number;
    exchangeRate: string;
    estimatedDeliveryTime: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<PaymentResponse> {
    // Get fee breakdown for the payment
    const feeBreakdown = await this.paymentRepository.getFeeBreakdownByPaymentId(dbPayment.id);

    if (!feeBreakdown) {
      throw new Error('Fee breakdown not found for payment');
    }

    return {
      id: dbPayment.id,
      status: dbPayment.status as 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled',
      amount: dbPayment.amount,
      destinationCurrency: dbPayment.destinationCurrency,
      destinationAmount: dbPayment.destinationAmount,
      fees: await this.buildFeeBreakdownResponse(dbPayment.id),
      exchangeRate: Number.parseFloat(dbPayment.exchangeRate),
      estimatedDeliveryTime: dbPayment.estimatedDeliveryTime || '',
      createdAt: dbPayment.createdAt.toISOString(),
      updatedAt: dbPayment.updatedAt.toISOString(),
    };
  }

  private async createInternalFeeRecords(
    paymentId: string,
    internalFees: {
      baseFee: number;
      currencyConversionFee: number;
      destinationFee: number;
      totalFee: number;
      totalFeePercentage: number;
    }
  ): Promise<void> {
    const now = new Date();

    // Create base fee record
    await this.paymentRepository.createFeeRecord({
      paymentId,
      feeType: 'internal',
      feeName: 'base_fee',
      amount: internalFees.baseFee,
      currency: 'USD',
      description: 'Platform base fee',
      createdAt: now,
    });

    // Create currency conversion fee record
    await this.paymentRepository.createFeeRecord({
      paymentId,
      feeType: 'internal',
      feeName: 'currency_conversion',
      amount: internalFees.currencyConversionFee,
      currency: 'USD',
      description: 'Currency conversion fee',
      createdAt: now,
    });

    // Create destination fee record
    await this.paymentRepository.createFeeRecord({
      paymentId,
      feeType: 'internal',
      feeName: 'destination',
      amount: internalFees.destinationFee,
      currency: 'USD',
      description: 'Destination country fee',
      createdAt: now,
    });
  }

  private async createOnrampFeeRecord(
    paymentId: string,
    provider: string,
    fees: number,
    currency = 'USD'
  ): Promise<void> {
    const now = new Date();

    await this.paymentRepository.createFeeRecord({
      paymentId,
      feeType: 'onramp',
      feeName: `${provider}_fee`,
      amount: fees,
      currency,
      provider,
      description: `${provider} collection fee`,
      createdAt: now,
    });
  }

  private async createOfframpFeeRecord(
    paymentId: string,
    provider: string,
    fees: number,
    currency: string
  ): Promise<void> {
    const now = new Date();

    await this.paymentRepository.createFeeRecord({
      paymentId,
      feeType: 'offramp',
      feeName: `${provider}_fee`,
      amount: fees,
      currency,
      provider,
      description: `${provider} payout fee`,
      createdAt: now,
    });
  }

  private async buildFeeBreakdownResponse(paymentId: string): Promise<{
    internal: {
      baseFee: number;
      currencyConversionFee: number;
      destinationFee: number;
      total: number;
      totalPercentage: number;
    };
    onramp: {
      total: number;
      fees: Array<{
        name: string;
        amount: number;
        currency: string;
        percentage?: number;
        provider: string;
        description?: string;
      }>;
    };
    offramp: {
      total: number;
      fees: Array<{
        name: string;
        amount: number;
        currency: string;
        percentage?: number;
        provider: string;
        description?: string;
      }>;
    };
    total: number;
    totalPercentage: number;
  }> {
    const allFees = await this.paymentRepository.getFeesByPaymentId(paymentId);

    const internalFees = allFees.filter((f) => f.feeType === 'internal');
    const onrampFees = allFees.filter((f) => f.feeType === 'onramp');
    const offrampFees = allFees.filter((f) => f.feeType === 'offramp');

    const internalTotal = internalFees.reduce((sum, f) => sum + f.amount, 0);
    const onrampTotal = onrampFees.reduce((sum, f) => sum + f.amount, 0);
    const offrampTotal = offrampFees.reduce((sum, f) => sum + f.amount, 0);
    const totalFees = internalTotal + onrampTotal + offrampTotal;

    return {
      internal: {
        baseFee: internalFees.find((f) => f.feeName === 'base_fee')?.amount || 0,
        currencyConversionFee:
          internalFees.find((f) => f.feeName === 'currency_conversion')?.amount || 0,
        destinationFee: internalFees.find((f) => f.feeName === 'destination')?.amount || 0,
        total: internalTotal,
        totalPercentage: 0, // Will be calculated based on original amount
      },
      onramp: {
        total: onrampTotal,
        fees: onrampFees.map((f) => ({
          name: f.feeName,
          amount: f.amount,
          currency: f.currency,
          provider: f.provider || '',
          description: f.description || undefined,
        })),
      },
      offramp: {
        total: offrampTotal,
        fees: offrampFees.map((f) => ({
          name: f.feeName,
          amount: f.amount,
          currency: f.currency,
          provider: f.provider || '',
          description: f.description || undefined,
        })),
      },
      total: totalFees,
      totalPercentage: 0, // Will be calculated based on original amount
    };
  }
}
