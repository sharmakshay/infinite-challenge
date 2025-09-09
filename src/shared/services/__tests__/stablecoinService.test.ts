import { StablecoinService, USDCProvider, USDTProvider } from '../stablecoinService';

describe('StablecoinService', () => {
  let stablecoinService: StablecoinService;

  beforeEach(() => {
    stablecoinService = new StablecoinService();
  });

  describe('convertToStablecoin', () => {
    it('should convert USD to USDC by default', async () => {
      const result = await stablecoinService.convertToStablecoin(10000); // $100.00

      expect(result.stablecoin).toBe('USDC');
      expect(result.amount).toBeGreaterThan(0);
      expect(result.rate).toBe(1.0);
      expect(result.fees.conversion).toBeGreaterThan(0);
      expect(result.fees.network).toBeGreaterThan(0);
      expect(result.fees.total).toBe(result.fees.conversion + result.fees.network);
    });

    it('should convert USD to specified stablecoin', async () => {
      const result = await stablecoinService.convertToStablecoin(10000, 'USDT');

      expect(result.stablecoin).toBe('USDT');
      expect(result.amount).toBeGreaterThan(0);
      expect(result.rate).toBe(1.0);
      expect(result.fees.conversion).toBeGreaterThan(0);
      expect(result.fees.network).toBeGreaterThan(0);
    });

    it('should throw error for unsupported stablecoin', async () => {
      await expect(stablecoinService.convertToStablecoin(10000, 'UNSUPPORTED')).rejects.toThrow(
        'No provider available for stablecoin: UNSUPPORTED'
      );
    });

    it('should handle different amounts correctly', async () => {
      const smallAmount = await stablecoinService.convertToStablecoin(1000); // $10.00
      const largeAmount = await stablecoinService.convertToStablecoin(100000); // $1000.00

      expect(smallAmount.amount).toBeLessThan(largeAmount.amount);
      expect(smallAmount.fees.total).toBeLessThan(largeAmount.fees.total);
    });
  });

  describe('getSupportedStablecoins', () => {
    it('should return list of supported stablecoins', () => {
      const stablecoins = stablecoinService.getSupportedStablecoins();

      expect(stablecoins).toContain('USDC');
      expect(stablecoins).toContain('USDT');
      expect(stablecoins).toContain('DAI');
      expect(stablecoins.length).toBeGreaterThan(0);
    });
  });

  describe('getConversionRate', () => {
    it('should return conversion rate for USDC', async () => {
      const rate = await stablecoinService.getConversionRate('USDC');

      expect(rate).toBe(1.0);
    });

    it('should return conversion rate for USDT', async () => {
      const rate = await stablecoinService.getConversionRate('USDT');

      expect(rate).toBe(0.9998);
    });

    it('should throw error for unsupported stablecoin', async () => {
      await expect(stablecoinService.getConversionRate('UNSUPPORTED')).rejects.toThrow(
        'No provider available for stablecoin: UNSUPPORTED'
      );
    });
  });
});

describe('USDCProvider', () => {
  let provider: USDCProvider;

  beforeEach(() => {
    provider = new USDCProvider();
  });

  describe('convertToStablecoin', () => {
    it('should convert USD to USDC', async () => {
      const result = await provider.convertToStablecoin(10000, 'USDC');

      expect(result.stablecoin).toBe('USDC');
      expect(result.amount).toBe(9988); // 10000 - 12 (total fees)
      expect(result.rate).toBe(1.0);
      expect(result.fees.conversion).toBe(10); // 0.1% of 10000
      expect(result.fees.network).toBe(2);
      expect(result.fees.total).toBe(12);
    });

    it('should throw error for unsupported stablecoin', async () => {
      await expect(provider.convertToStablecoin(10000, 'USDT')).rejects.toThrow(
        'Unsupported stablecoin: USDT'
      );
    });
  });

  describe('getSupportedStablecoins', () => {
    it('should return supported stablecoins', () => {
      const stablecoins = provider.getSupportedStablecoins();

      expect(stablecoins).toContain('USDC');
      expect(stablecoins).toContain('USDT');
      expect(stablecoins).toContain('DAI');
    });
  });

  describe('getConversionRate', () => {
    it('should return 1.0 for USDC', async () => {
      const rate = await provider.getConversionRate('USDC');

      expect(rate).toBe(1.0);
    });

    it('should return different rates for different stablecoins', async () => {
      const usdcRate = await provider.getConversionRate('USDC');
      const usdtRate = await provider.getConversionRate('USDT');

      expect(usdcRate).toBe(1.0);
      expect(usdtRate).toBe(0.9998);
    });
  });
});

describe('USDTProvider', () => {
  let provider: USDTProvider;

  beforeEach(() => {
    provider = new USDTProvider();
  });

  describe('convertToStablecoin', () => {
    it('should convert USD to USDT', async () => {
      const result = await provider.convertToStablecoin(10000, 'USDT');

      expect(result.stablecoin).toBe('USDT');
      expect(result.amount).toBe(9982); // 10000 - 18 (total fees)
      expect(result.rate).toBe(1.0);
      expect(result.fees.conversion).toBe(15); // 0.15% of 10000
      expect(result.fees.network).toBe(3);
      expect(result.fees.total).toBe(18);
    });

    it('should throw error for unsupported stablecoin', async () => {
      await expect(provider.convertToStablecoin(10000, 'USDC')).rejects.toThrow(
        'Unsupported stablecoin: USDC'
      );
    });
  });

  describe('getSupportedStablecoins', () => {
    it('should return supported stablecoins', () => {
      const stablecoins = provider.getSupportedStablecoins();

      expect(stablecoins).toContain('USDC');
      expect(stablecoins).toContain('USDT');
      expect(stablecoins).toContain('DAI');
    });
  });

  describe('getConversionRate', () => {
    it('should return 1.0 for USDT', async () => {
      const rate = await provider.getConversionRate('USDT');

      expect(rate).toBe(1.0);
    });

    it('should return different rates for different stablecoins', async () => {
      const usdcRate = await provider.getConversionRate('USDC');
      const usdtRate = await provider.getConversionRate('USDT');

      expect(usdcRate).toBe(1.0002);
      expect(usdtRate).toBe(1.0);
    });
  });
});
