import type { ExchangeRateService } from '@/shared/services/exchangeRateService';
import type { FeeEngine } from '@/shared/services/feeEngine';
import type { StablecoinService } from '@/shared/services/stablecoinService';
import type { QuoteRepository } from '../repository';
import { QuoteService } from '../service';
import type { ExchangeQuoteRequest } from '../types';

// Mock dependencies
jest.mock('../repository');
jest.mock('@/shared/services/exchangeRateService');
jest.mock('@/shared/services/feeEngine');
jest.mock('@/shared/services/stablecoinService');

describe('QuoteService Tests', () => {
  let quoteService: QuoteService;
  let mockRepository: jest.Mocked<QuoteRepository>;
  let mockExchangeRateService: jest.Mocked<ExchangeRateService>;
  let mockFeeEngine: jest.Mocked<FeeEngine>;
  let mockStablecoinService: jest.Mocked<StablecoinService>;

  beforeEach(() => {
    // Create mock implementations
    mockRepository = {
      createExchangeQuote: jest.fn(),
      getExchangeQuoteByQuoteId: jest.fn(),
      updateQuoteStatus: jest.fn(),
      createFeeRecord: jest.fn(),
      getFeesByExchangeQuoteId: jest.fn(),
      validateQuote: jest.fn(),
    } as unknown as jest.Mocked<QuoteRepository>;

    mockExchangeRateService = {
      getExchangeRate: jest.fn(),
      convertFromStablecoin: jest.fn(),
    } as unknown as jest.Mocked<ExchangeRateService>;

    mockFeeEngine = {
      calculateFees: jest.fn(),
    } as unknown as jest.Mocked<FeeEngine>;

    mockStablecoinService = {
      convertToStablecoin: jest.fn(),
      getSupportedStablecoins: jest.fn(),
      getConversionRate: jest.fn(),
    } as unknown as jest.Mocked<StablecoinService>;

    quoteService = new QuoteService(
      mockRepository,
      mockExchangeRateService,
      mockFeeEngine,
      mockStablecoinService
    );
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

    it('should generate a quote successfully with stablecoin conversion', async () => {
      // Setup mocks
      mockStablecoinService.convertToStablecoin.mockResolvedValue({
        stablecoin: 'USDC',
        amount: 9538, // 9550 - 12 (conversion + network fees)
        rate: 1.0,
        provider: 'USDC',
        fees: {
          conversion: 10, // 0.1% of 9550
          network: 2,
          total: 12,
        },
      });

      mockExchangeRateService.convertFromStablecoin.mockResolvedValue({
        amount: 8107, // 9538 * 0.85
        rate: 0.85,
        stablecoinRate: 1.0,
      });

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
        destinationAmount: 8350, // 8500 - 150 (destination fee)
        estimatedDeliveryTime: '1-2 business days',
        netUsdAmount: 9538, // 10000 - 450 (fees) - 12 (stablecoin fees)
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
        destinationAmount: 7957, // 8107 - 150 (destination fee in cents)
        exchangeRate: 0.85,
      });

      expect(mockStablecoinService.convertToStablecoin).toHaveBeenCalledWith(9550, 'USDC'); // 10000 - 450 (platform fees)
      expect(mockExchangeRateService.convertFromStablecoin).toHaveBeenCalledWith(
        95.38, // 9538 / 100 (convert from cents to dollars)
        'USDC',
        'EUR'
      );
      expect(mockFeeEngine.calculateFees).toHaveBeenCalledWith(10000, 'EUR', 'DE');
      expect(mockRepository.createExchangeQuote).toHaveBeenCalled();
    });

    it('should handle stablecoin conversion errors', async () => {
      mockFeeEngine.calculateFees.mockReturnValue({
        baseFee: 200, // $2.00
        currencyConversionFee: 100, // $1.00
        destinationFee: 150, // €1.50
        totalFee: 450, // $4.50
        totalFeePercentage: 4.5,
      });

      mockStablecoinService.convertToStablecoin.mockRejectedValue(
        new Error('Stablecoin service unavailable')
      );

      await expect(quoteService.generateQuote(mockRequest)).rejects.toThrow(
        'Stablecoin service unavailable'
      );
    });

    it('should handle exchange rate service errors', async () => {
      mockFeeEngine.calculateFees.mockReturnValue({
        baseFee: 200, // $2.00
        currencyConversionFee: 100, // $1.00
        destinationFee: 150, // €1.50
        totalFee: 450, // $4.50
        totalFeePercentage: 4.5,
      });

      mockStablecoinService.convertToStablecoin.mockResolvedValue({
        stablecoin: 'USDC',
        amount: 9538,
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
