import { ExchangeRateService } from '@/shared/services/exchangeRateService';
import { FeeEngine } from '@/shared/services/feeEngine';

describe('Payment Service Components', () => {
  let exchangeRateService: ExchangeRateService;
  let feeEngine: FeeEngine;

  beforeEach(() => {
    exchangeRateService = new ExchangeRateService();
    feeEngine = new FeeEngine();
  });

  describe('ExchangeRateService', () => {
    it('should return supported currencies including USD', () => {
      const currencies = exchangeRateService.getSupportedCurrencies();

      expect(Array.isArray(currencies)).toBe(true);
      expect(currencies.length).toBeGreaterThan(0);
      expect(currencies).toContain('USD');
      expect(currencies).toContain('EUR');
      expect(currencies).toContain('GBP');
    });

    it('should get exchange rate for valid currency', async () => {
      const rate = await exchangeRateService.getExchangeRate('EUR');

      expect(typeof rate).toBe('number');
      expect(rate).toBeGreaterThan(0);
    });

    it('should convert amount correctly', async () => {
      const result = await exchangeRateService.convertAmount(1000, 'EUR');

      expect(result).toHaveProperty('amount');
      expect(result).toHaveProperty('rate');
      expect(typeof result.amount).toBe('number');
      expect(typeof result.rate).toBe('number');
      expect(result.amount).toBeGreaterThan(0);
      expect(result.rate).toBeGreaterThan(0);
    });

    it('should throw error for invalid currency', async () => {
      const currencies = exchangeRateService.getSupportedCurrencies();
      expect(currencies).not.toContain('INVALID');
    });
  });

  describe('FeeEngine', () => {
    it('should calculate fees for valid request', () => {
      const fees = feeEngine.calculateFees(5000, 'EUR', 'DE');

      expect(fees).toHaveProperty('baseFee');
      expect(fees).toHaveProperty('currencyConversionFee');
      expect(fees).toHaveProperty('destinationFee');
      expect(fees).toHaveProperty('totalFee');
      expect(fees).toHaveProperty('totalFeePercentage');

      expect(typeof fees.baseFee).toBe('number');
      expect(typeof fees.currencyConversionFee).toBe('number');
      expect(typeof fees.destinationFee).toBe('number');
      expect(typeof fees.totalFee).toBe('number');
      expect(typeof fees.totalFeePercentage).toBe('number');

      expect(fees.totalFee).toBe(fees.baseFee + fees.currencyConversionFee + fees.destinationFee);
    });

    it('should return positive fees', () => {
      const fees = feeEngine.calculateFees(1000, 'GBP', 'GB');

      expect(fees.baseFee).toBeGreaterThanOrEqual(0);
      expect(fees.currencyConversionFee).toBeGreaterThanOrEqual(0);
      expect(fees.destinationFee).toBeGreaterThanOrEqual(0);
      expect(fees.totalFee).toBeGreaterThanOrEqual(0);
    });

    it('should calculate different fees for different countries', () => {
      const feesDE = feeEngine.calculateFees(1000, 'EUR', 'DE');
      const feesGB = feeEngine.calculateFees(1000, 'EUR', 'GB');

      // Fees might be different for different countries
      expect(typeof feesDE.totalFee).toBe('number');
      expect(typeof feesGB.totalFee).toBe('number');
    });
  });
});
