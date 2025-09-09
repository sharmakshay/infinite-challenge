import axios from 'axios';
import { logger } from '../utils/logger';

export class ExchangeRateService {
  private cache: Map<string, { rate: number; timestamp: number }> = new Map();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  private readonly API_URL =
    process.env.EXCHANGE_RATE_API_URL || 'https://api.exchangerate-api.com/v4/latest/USD';

  async getExchangeRate(currency: string): Promise<number> {
    const cacheKey = `USD_${currency}`;
    const cached = this.cache.get(cacheKey);

    // Return cached rate if still valid
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      logger.debug(`Using cached exchange rate for ${currency}: ${cached.rate}`);
      return cached.rate;
    }

    try {
      // Mock exchange rates for demo purposes
      const mockRates: Record<string, number> = {
        EUR: 0.85,
        GBP: 0.73,
        CAD: 1.25,
        AUD: 1.35,
        JPY: 110.5,
        INR: 74.2,
        MXN: 20.1,
        BRL: 5.2,
        CNY: 6.4,
        RUB: 75.8,
        NGN: 410.5,
      };

      let rate: number;

      if (process.env.NODE_ENV === 'development') {
        // Use mock rates in development
        rate = mockRates[currency] || 1.0;
        logger.info(`Using mock exchange rate for ${currency}: ${rate}`);
      } else {
        // Fetch real rates from API
        const response = await axios.get(this.API_URL);
        const rates = response.data.rates;
        rate = rates[currency] || 1.0;
        logger.info(`Fetched exchange rate for ${currency}: ${rate}`);
      }

      // Cache the rate
      this.cache.set(cacheKey, {
        rate,
        timestamp: Date.now(),
      });

      return rate;
    } catch (error) {
      logger.error(`Failed to fetch exchange rate for ${currency}:`, error);

      // Fallback to cached rate if available
      if (cached) {
        logger.warn(`Using stale cached rate for ${currency}: ${cached.rate}`);
        return cached.rate;
      }

      // Final fallback to 1.0
      logger.warn(`No exchange rate available for ${currency}, using 1.0`);
      return 1.0;
    }
  }

  async convertAmount(
    amountUSD: number,
    targetCurrency: string
  ): Promise<{ amount: number; rate: number }> {
    const rate = await this.getExchangeRate(targetCurrency);
    const convertedAmount = amountUSD * rate;

    return {
      amount: Math.round(convertedAmount), // Round to nearest cent equivalent
      rate,
    };
  }

  async convertFromStablecoin(
    amountStablecoin: number,
    stablecoin: string,
    targetCurrency: string
  ): Promise<{ amount: number; rate: number; stablecoinRate: number }> {
    // First convert stablecoin to USD
    const stablecoinToUSDRate = await this.getStablecoinToUSDRate(stablecoin);
    const amountUSD = amountStablecoin / stablecoinToUSDRate;

    // Then convert USD to target currency
    const usdToTargetRate = await this.getExchangeRate(targetCurrency);
    const convertedAmount = amountUSD * usdToTargetRate;

    return {
      amount: Math.round(convertedAmount),
      rate: usdToTargetRate,
      stablecoinRate: stablecoinToUSDRate,
    };
  }

  async getStablecoinToUSDRate(stablecoin: string): Promise<number> {
    const cacheKey = `${stablecoin}_USD`;
    const cached = this.cache.get(cacheKey);

    // Return cached rate if still valid
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      logger.debug(`Using cached stablecoin rate for ${stablecoin}: ${cached.rate}`);
      return cached.rate;
    }

    try {
      // Mock stablecoin rates for demo purposes
      const mockStablecoinRates: Record<string, number> = {
        USDC: 1.0,
        USDT: 0.9998,
        DAI: 0.9995,
        BUSD: 1.0,
        TUSD: 0.9999,
      };

      let rate: number;

      if (process.env.NODE_ENV === 'development') {
        // Use mock rates in development
        rate = mockStablecoinRates[stablecoin] || 1.0;
        logger.info(`Using mock stablecoin rate for ${stablecoin}: ${rate}`);
      } else {
        // In production, you would fetch real stablecoin rates from an API
        // For now, use mock rates
        rate = mockStablecoinRates[stablecoin] || 1.0;
        logger.info(`Using stablecoin rate for ${stablecoin}: ${rate}`);
      }

      // Cache the rate
      this.cache.set(cacheKey, {
        rate,
        timestamp: Date.now(),
      });

      return rate;
    } catch (error) {
      logger.error(`Failed to fetch stablecoin rate for ${stablecoin}:`, error);

      // Fallback to cached rate if available
      if (cached) {
        logger.warn(`Using stale cached stablecoin rate for ${stablecoin}: ${cached.rate}`);
        return cached.rate;
      }

      // Final fallback to 1.0
      logger.warn(`No stablecoin rate available for ${stablecoin}, using 1.0`);
      return 1.0;
    }
  }

  getSupportedCurrencies(): string[] {
    return ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'INR', 'MXN', 'BRL', 'CNY', 'RUB', 'NGN'];
  }

  clearCache(): void {
    this.cache.clear();
    logger.info('Exchange rate cache cleared');
  }
}
