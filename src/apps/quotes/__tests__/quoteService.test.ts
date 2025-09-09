import type { ExchangeRateService } from '@/shared/services/exchangeRateService';
import type { FeeEngine } from '@/shared/services/feeEngine';
import type { QuoteRepository } from '../repository';
import { QuoteService } from '../service';
import type { ExchangeQuoteRequest } from '../types';

// Mock dependencies
jest.mock('../repository');
jest.mock('@/shared/services/exchangeRateService');
jest.mock('@/shared/services/feeEngine');

describe('QuoteService Tests', () => {
  let quoteService: QuoteService;
  let mockRepository: jest.Mocked<QuoteRepository>;
  let mockExchangeRateService: jest.Mocked<ExchangeRateService>;
  let mockFeeEngine: jest.Mocked<FeeEngine>;

  beforeEach(() => {
    // Create mock implementations
    mockRepository = {
      createExchangeQuote: jest.fn(),
      getExchangeQuoteByQuoteId: jest.fn(),
      updateQuoteStatus: jest.fn(),
      createFeeRecord: jest.fn(),
      getFeesByExchangeQuoteId: jest.fn(),
      validateQuote: jest.fn(),
    } as any;

    mockExchangeRateService = {
      getExchangeRate: jest.fn(),
    } as any;

    mockFeeEngine = {
      calculateFees: jest.fn(),
    } as any;

    quoteService = new QuoteService(mockRepository, mockExchangeRateService, mockFeeEngine);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('generateQuote', () => {
    const mockRequest: ExchangeQuoteRequest = {
      sourceAmount: 10000, // $100.00
      destinationCurrency: 'EUR',
      destinationCountry: 'DE',
    };

    it('should generate a quote successfully', async () => {
      // Setup mocks
      mockExchangeRateService.getExchangeRate.mockResolvedValue(0.85);
      mockFeeEngine.calculateFees.mockReturnValue({
        baseFee: 200, // $2.00
        currencyConversionFee: 100, // $1.00
        destinationFee: 150, // €1.50
        totalFee: 450, // $4.50
        totalFeePercentage: 4.5,
      });
      mockRepository.createExchangeQuote.mockResolvedValue({
        id: 'quote-uuid',
        quoteId: 'quote-123',
        status: 'active',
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
      });

      const result = await quoteService.generateQuote(mockRequest);

      expect(result).toMatchObject({
        quoteId: 'quote-123',
        status: 'active',
        sourceAmount: 10000,
        destinationCurrency: 'EUR',
        destinationAmount: 8500,
        exchangeRate: 0.85,
      });

      expect(mockExchangeRateService.getExchangeRate).toHaveBeenCalledWith('EUR');
      expect(mockFeeEngine.calculateFees).toHaveBeenCalledWith(10000, 'EUR', 'DE');
      expect(mockRepository.createExchangeQuote).toHaveBeenCalled();
    });

    it('should handle exchange rate service errors', async () => {
      mockExchangeRateService.getExchangeRate.mockRejectedValue(
        new Error('Exchange rate service unavailable')
      );

      await expect(quoteService.generateQuote(mockRequest)).rejects.toThrow(
        'Exchange rate service unavailable'
      );
    });
  });

  describe('getQuote', () => {
    it('should get quote successfully', async () => {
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

      mockRepository.getExchangeQuoteByQuoteId.mockResolvedValue(mockQuote);
      mockRepository.getFeesByExchangeQuoteId.mockResolvedValue([]);

      const result = await quoteService.getQuote('quote-123');

      expect(result).toMatchObject({
        quoteId: 'quote-123',
        status: 'active',
        sourceAmount: 10000,
        destinationCurrency: 'EUR',
        destinationAmount: 8500,
        exchangeRate: 0.85,
      });

      expect(mockRepository.getExchangeQuoteByQuoteId).toHaveBeenCalledWith('quote-123');
    });

    it('should return null for non-existent quote', async () => {
      mockRepository.getExchangeQuoteByQuoteId.mockResolvedValue(null);

      const result = await quoteService.getQuote('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('validateQuote', () => {
    it('should return true for valid active quote', async () => {
      const validQuote = {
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
      mockRepository.validateQuote.mockResolvedValue({
        valid: true,
        quote: validQuote,
      });

      const result = await quoteService.validateQuote('quote-123');

      expect(result.valid).toBe(true);
    });

    it('should return false for non-existent quote', async () => {
      mockRepository.validateQuote.mockResolvedValue({
        valid: false,
        error: 'Quote not found',
      });

      const result = await quoteService.validateQuote('non-existent');

      expect(result.valid).toBe(false);
    });
  });
});
