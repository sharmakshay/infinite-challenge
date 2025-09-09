import type { ExchangeRateService } from '@/shared/services/exchangeRateService';
import type { StablecoinService } from '@/shared/services/stablecoinService';
import type { OfframpRepository } from '../repository';
import { OfframpService } from '../service';
import type { OfframpRequest } from '../types';

// Mock dependencies
jest.mock('../repository');
jest.mock('@/shared/services/exchangeRateService');
jest.mock('@/shared/services/stablecoinService');

describe('OfframpService Tests', () => {
  let offrampService: OfframpService;
  let mockRepository: jest.Mocked<OfframpRepository>;
  let mockExchangeRateService: jest.Mocked<ExchangeRateService>;
  let mockStablecoinService: jest.Mocked<StablecoinService>;

  beforeEach(() => {
    // Create mock implementations
    mockRepository = {
      createTransaction: jest.fn(),
      getTransactionsByOrderId: jest.fn(),
      updateTransactionStatus: jest.fn(),
    } as unknown as jest.Mocked<OfframpRepository>;

    mockExchangeRateService = {
      convertFromStablecoin: jest.fn(),
    } as unknown as jest.Mocked<ExchangeRateService>;

    mockStablecoinService = {
      convertToStablecoin: jest.fn(),
      getSupportedStablecoins: jest.fn(),
    } as unknown as jest.Mocked<StablecoinService>;

    offrampService = new OfframpService(mockRepository);
    // Replace the services with mocks
    (
      offrampService as unknown as { exchangeRateService: ExchangeRateService }
    ).exchangeRateService = mockExchangeRateService;
    (offrampService as unknown as { stablecoinService: StablecoinService }).stablecoinService =
      mockStablecoinService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('payoutToLocalCurrency', () => {
    const mockRequest: OfframpRequest = {
      amount: 10000, // $100.00
      currency: 'EUR',
      orderId: 'order-123',
      recipientInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        address: {
          street: '123 Main St',
          city: 'Berlin',
          state: 'Berlin',
          postalCode: '10115',
          country: 'DE',
        },
      },
      stablecoin: 'USDC',
    };

    it('should process payout with stablecoin conversion successfully', async () => {
      // Setup mocks
      mockStablecoinService.convertToStablecoin.mockResolvedValue({
        stablecoin: 'USDC',
        amount: 9990, // 10000 - 10 (conversion + network fees)
        rate: 1.0,
        provider: 'USDC',
        fees: {
          conversion: 10, // 0.1% of 10000
          network: 2,
          total: 12,
        },
      });

      mockExchangeRateService.convertFromStablecoin.mockResolvedValue({
        amount: 8500, // 9990 * 0.85
        rate: 0.85,
        stablecoinRate: 1.0,
      });

      mockRepository.createTransaction.mockResolvedValue({
        id: 'transaction-uuid',
        exchangeOrderId: 'order-123',
        provider: 'Wise',
        transactionId: 'wise_123456',
        status: 'completed',
        amount: 8500,
        currency: 'EUR',
        estimatedDeliveryTime: '1-2 business days',
        fees: 50,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await offrampService.payoutToLocalCurrency(mockRequest);

      expect(result).toMatchObject({
        success: true,
        status: 'completed',
        amount: 8500,
        currency: 'EUR',
        provider: 'Wise',
        stablecoinConversion: {
          stablecoin: 'USDC',
          amount: 9990,
          rate: 1.0,
          provider: 'USDC',
          fees: {
            conversion: 10,
            network: 2,
            total: 12,
          },
        },
      });
      expect(result.transactionId).toMatch(/^wise_\d+$/);

      expect(mockStablecoinService.convertToStablecoin).toHaveBeenCalledWith(10000, 'USDC');
      expect(mockExchangeRateService.convertFromStablecoin).toHaveBeenCalledWith(
        9990,
        'USDC',
        'EUR'
      );
      expect(mockRepository.createTransaction).toHaveBeenCalled();
    });

    it('should use USDC as default stablecoin when not specified', async () => {
      const { stablecoin, ...requestWithoutStablecoin } = mockRequest;

      mockStablecoinService.convertToStablecoin.mockResolvedValue({
        stablecoin: 'USDC',
        amount: 9990,
        rate: 1.0,
        provider: 'USDC',
        fees: {
          conversion: 10,
          network: 2,
          total: 12,
        },
      });

      mockExchangeRateService.convertFromStablecoin.mockResolvedValue({
        amount: 8500,
        rate: 0.85,
        stablecoinRate: 1.0,
      });

      mockRepository.createTransaction.mockResolvedValue({
        id: 'transaction-uuid',
        exchangeOrderId: 'order-123',
        provider: 'Wise',
        transactionId: 'wise_123456',
        status: 'completed',
        amount: 8500,
        currency: 'EUR',
        estimatedDeliveryTime: '1-2 business days',
        fees: 50,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await offrampService.payoutToLocalCurrency(requestWithoutStablecoin);

      expect(mockStablecoinService.convertToStablecoin).toHaveBeenCalledWith(10000, 'USDC');
    });

    it('should handle stablecoin conversion errors', async () => {
      mockStablecoinService.convertToStablecoin.mockRejectedValue(
        new Error('Stablecoin service unavailable')
      );

      await expect(offrampService.payoutToLocalCurrency(mockRequest)).rejects.toThrow(
        'Stablecoin service unavailable'
      );
    });

    it('should handle exchange rate conversion errors', async () => {
      mockStablecoinService.convertToStablecoin.mockResolvedValue({
        stablecoin: 'USDC',
        amount: 9990,
        rate: 1.0,
        provider: 'USDC',
        fees: {
          conversion: 10,
          network: 2,
          total: 12,
        },
      });

      mockExchangeRateService.convertFromStablecoin.mockRejectedValue(
        new Error('Exchange rate service unavailable')
      );

      await expect(offrampService.payoutToLocalCurrency(mockRequest)).rejects.toThrow(
        'Exchange rate service unavailable'
      );
    });

    it('should throw error when all providers fail', async () => {
      mockStablecoinService.convertToStablecoin.mockResolvedValue({
        stablecoin: 'USDC',
        amount: 9990,
        rate: 1.0,
        provider: 'USDC',
        fees: {
          conversion: 10,
          network: 2,
          total: 12,
        },
      });

      mockExchangeRateService.convertFromStablecoin.mockResolvedValue({
        amount: 8500,
        rate: 0.85,
        stablecoinRate: 1.0,
      });

      // Mock providers to fail
      const mockProviders = [
        {
          name: 'Wise',
          payoutToLocalCurrency: jest.fn().mockResolvedValue({ success: false }),
          calculateFees: jest.fn().mockReturnValue({ total: 50 }),
        },
        {
          name: 'PayPal',
          payoutToLocalCurrency: jest.fn().mockResolvedValue({ success: false }),
          calculateFees: jest.fn().mockReturnValue({ total: 60 }),
        },
      ] as unknown as Array<{
        name: string;
        payoutToLocalCurrency: jest.Mock;
        calculateFees: jest.Mock;
      }>;

      (
        offrampService as unknown as {
          providers: Array<{
            name: string;
            payoutToLocalCurrency: jest.Mock;
            calculateFees: jest.Mock;
          }>;
        }
      ).providers = mockProviders;

      await expect(offrampService.payoutToLocalCurrency(mockRequest)).rejects.toThrow(
        'All offramp providers failed'
      );
    });
  });

  describe('getStablecoinConversionEstimate', () => {
    it('should get stablecoin conversion estimate', async () => {
      const mockConversion = {
        stablecoin: 'USDC',
        amount: 9990,
        rate: 1.0,
        provider: 'USDC',
        fees: {
          conversion: 10,
          network: 2,
          total: 12,
        },
      };

      mockStablecoinService.convertToStablecoin.mockResolvedValue(mockConversion);

      const result = await offrampService.getStablecoinConversionEstimate(10000, 'USDC');

      expect(result).toEqual(mockConversion);
      expect(mockStablecoinService.convertToStablecoin).toHaveBeenCalledWith(10000, 'USDC');
    });

    it('should use USDC as default stablecoin', async () => {
      const mockConversion = {
        stablecoin: 'USDC',
        amount: 9990,
        rate: 1.0,
        provider: 'USDC',
        fees: {
          conversion: 10,
          network: 2,
          total: 12,
        },
      };

      mockStablecoinService.convertToStablecoin.mockResolvedValue(mockConversion);

      await offrampService.getStablecoinConversionEstimate(10000);

      expect(mockStablecoinService.convertToStablecoin).toHaveBeenCalledWith(10000, 'USDC');
    });
  });

  describe('getSupportedStablecoins', () => {
    it('should return supported stablecoins', () => {
      const mockStablecoins = ['USDC', 'USDT', 'DAI'];
      mockStablecoinService.getSupportedStablecoins.mockReturnValue(mockStablecoins);

      const result = offrampService.getSupportedStablecoins();

      expect(result).toEqual(mockStablecoins);
      expect(mockStablecoinService.getSupportedStablecoins).toHaveBeenCalled();
    });
  });

  describe('getFeeEstimate', () => {
    it('should return fee estimates from all providers', () => {
      const result = offrampService.getFeeEstimate(10000, 'EUR');

      expect(result).toHaveLength(2); // Wise and PayPal
      expect(result[0]).toHaveProperty('provider', 'Wise');
      expect(result[0]).toHaveProperty('fees');
      expect(result[1]).toHaveProperty('provider', 'PayPal');
      expect(result[1]).toHaveProperty('fees');
    });
  });

  describe('getTransactionsByOrderId', () => {
    it('should get transactions for an order', async () => {
      const mockTransactions = [
        {
          id: 'transaction-1',
          exchangeOrderId: 'order-123',
          provider: 'Wise',
          transactionId: 'wise_123',
          status: 'completed',
          amount: 8500,
          currency: 'EUR',
          estimatedDeliveryTime: '1-2 business days',
          fees: 50,
          metadata: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockRepository.getTransactionsByOrderId.mockResolvedValue(mockTransactions);

      const result = await offrampService.getTransactionsByOrderId('order-123');

      expect(result).toEqual(mockTransactions);
      expect(mockRepository.getTransactionsByOrderId).toHaveBeenCalledWith('order-123');
    });
  });

  describe('updateTransactionStatus', () => {
    it('should update transaction status', async () => {
      const mockTransaction = {
        id: 'transaction-1',
        exchangeOrderId: 'order-123',
        provider: 'Wise',
        transactionId: 'wise_123',
        status: 'completed',
        amount: 8500,
        currency: 'EUR',
        estimatedDeliveryTime: '1-2 business days',
        fees: 50,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockRepository.updateTransactionStatus.mockResolvedValue(mockTransaction);

      const result = await offrampService.updateTransactionStatus('transaction-1', 'completed');

      expect(result).toEqual(mockTransaction);
      expect(mockRepository.updateTransactionStatus).toHaveBeenCalledWith(
        'transaction-1',
        'completed',
        undefined
      );
    });

    it('should update transaction status with metadata', async () => {
      const mockTransaction = {
        id: 'transaction-1',
        exchangeOrderId: 'order-123',
        provider: 'Wise',
        transactionId: 'wise_123',
        status: 'completed',
        amount: 8500,
        currency: 'EUR',
        estimatedDeliveryTime: '1-2 business days',
        fees: 50,
        metadata: { updatedBy: 'system' },
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockRepository.updateTransactionStatus.mockResolvedValue(mockTransaction);

      const metadata = { updatedBy: 'system' };
      const result = await offrampService.updateTransactionStatus(
        'transaction-1',
        'completed',
        metadata
      );

      expect(result).toEqual(mockTransaction);
      expect(mockRepository.updateTransactionStatus).toHaveBeenCalledWith(
        'transaction-1',
        'completed',
        metadata
      );
    });
  });
});
