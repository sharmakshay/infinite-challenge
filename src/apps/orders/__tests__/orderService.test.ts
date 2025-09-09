import type { OrderRepository } from '../repository';
import { OrderService } from '../service';
import type { ExchangeOrderConfirmation } from '../types';

// Mock dependencies
jest.mock('../repository');
jest.mock('../../onramp/service');
jest.mock('../../offramp/service');

describe('OrderService Tests', () => {
  let orderService: OrderService;
  let mockRepository: jest.Mocked<OrderRepository>;

  beforeEach(() => {
    // Create mock implementations
    mockRepository = {
      createExchangeOrder: jest.fn(),
      getExchangeOrderById: jest.fn(),
      getExchangeOrderByOrderId: jest.fn(),
      getExchangeOrderByQuoteId: jest.fn(),
      updateOrderStatus: jest.fn(),
      updateOrderFinalAmount: jest.fn(),
      updateOrderExecutedAt: jest.fn(),
      createRecipientInfo: jest.fn(),
      getRecipientInfoByExchangeOrderId: jest.fn(),
      getExchangeQuoteById: jest.fn(),
      getExchangeQuoteByQuoteId: jest.fn(),
      getFeesByExchangeQuoteId: jest.fn(),
      validateQuote: jest.fn(),
      updateQuoteStatus: jest.fn(),
      createOnrampTransaction: jest.fn(),
      createOfframpTransaction: jest.fn(),
      getOnrampTransactionsByExchangeOrderId: jest.fn(),
      getOfframpTransactionsByExchangeOrderId: jest.fn(),
      createWebhookEvent: jest.fn(),
      getWebhookEventsByExchangeOrderId: jest.fn(),
      updateFeeProvider: jest.fn(),
    } as jest.Mocked<OrderRepository>;

    orderService = new OrderService(mockRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('confirmOrder', () => {
    const mockConfirmation: ExchangeOrderConfirmation = {
      quoteId: 'quote-123',
      recipientInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        address: {
          street: '123 Main St',
          city: 'Berlin',
          country: 'DE',
          postalCode: '10115',
        },
      },
    };

    const mockQuote = {
      id: 'quote-uuid',
      quoteId: 'quote-123',
      status: 'active' as const,
      sourceAmount: 10000,
      destinationCurrency: 'EUR',
      destinationCountry: 'DE',
      exchangeRate: '0.85',
      destinationAmount: 8500,
      estimatedDeliveryTime: '1-2 business days',
      netUsdAmount: 9550,
      netDestinationAmount: 8350,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockOrder = {
      id: 'order-uuid',
      orderId: 'order-123',
      quoteId: 'quote-uuid',
      status: 'processing' as const,
      finalDestinationAmount: 8500,
      executedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    beforeEach(() => {
      mockRepository.validateQuote.mockResolvedValue({
        valid: true,
        quote: mockQuote,
      });
      mockRepository.createExchangeOrder.mockResolvedValue(mockOrder);
      mockRepository.createRecipientInfo.mockResolvedValue({
        id: 'recipient-uuid',
        createdAt: new Date(),
        exchangeOrderId: 'order-uuid',
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        address: {
          street: '123 Main St',
          city: 'Berlin',
          country: 'DE',
          postalCode: '10115',
        },
      });
      mockRepository.getFeesByExchangeQuoteId.mockResolvedValue([]);
    });

    it('should confirm order successfully', async () => {
      const result = await orderService.confirmOrder(mockConfirmation);

      expect(result).toMatchObject({
        orderId: 'order-123',
        quoteId: 'quote-123',
        status: 'processing',
        sourceAmount: 10000,
        destinationCurrency: 'EUR',
        finalDestinationAmount: 8500,
        exchangeRate: 0.85,
      });

      expect(mockRepository.validateQuote).toHaveBeenCalledWith('quote-123');
      expect(mockRepository.createExchangeOrder).toHaveBeenCalled();
      expect(mockRepository.createRecipientInfo).toHaveBeenCalled();
    });

    it('should throw error for invalid quote', async () => {
      mockRepository.validateQuote.mockResolvedValue({
        valid: false,
        error: 'Quote not found',
      });

      await expect(orderService.confirmOrder(mockConfirmation)).rejects.toThrow('Quote not found');
    });

    it('should throw error for expired quote', async () => {
      mockRepository.validateQuote.mockResolvedValue({
        valid: false,
        error: 'Quote has expired',
      });

      await expect(orderService.confirmOrder(mockConfirmation)).rejects.toThrow(
        'Quote has expired'
      );
    });
  });

  describe('getOrder', () => {
    const mockOrder = {
      id: 'order-uuid',
      orderId: 'order-123',
      quoteId: 'quote-uuid',
      status: 'processing' as const,
      finalDestinationAmount: 8500,
      executedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockQuote = {
      id: 'quote-uuid',
      quoteId: 'quote-123',
      status: 'confirmed' as const,
      sourceAmount: 10000,
      destinationCurrency: 'EUR',
      destinationCountry: 'DE',
      exchangeRate: '0.85',
      destinationAmount: 8500,
      estimatedDeliveryTime: '1-2 business days',
      netUsdAmount: 9550,
      netDestinationAmount: 8350,
      expiresAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    beforeEach(() => {
      mockRepository.getExchangeOrderByOrderId.mockResolvedValue(mockOrder);
      mockRepository.getExchangeQuoteById.mockResolvedValue(mockQuote);
      mockRepository.getFeesByExchangeQuoteId.mockResolvedValue([]);
    });

    it('should get order successfully', async () => {
      const result = await orderService.getOrder('order-123');

      expect(result).toMatchObject({
        orderId: 'order-123',
        quoteId: 'quote-123',
        status: 'processing',
        sourceAmount: 10000,
        destinationCurrency: 'EUR',
        finalDestinationAmount: 8500,
        exchangeRate: 0.85,
      });

      expect(mockRepository.getExchangeOrderByOrderId).toHaveBeenCalledWith('order-123');
    });

    it('should return null for non-existent order', async () => {
      mockRepository.getExchangeOrderByOrderId.mockResolvedValue(null);

      const result = await orderService.getOrder('non-existent');

      expect(result).toBeNull();
    });
  });
});
