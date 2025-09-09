import { logger } from '../utils/logger';

export interface StablecoinConversion {
  stablecoin: string;
  amount: number;
  rate: number;
  provider: string;
  fees: {
    conversion: number;
    network: number;
    total: number;
  };
}

export interface StablecoinProvider {
  name: string;
  convertToStablecoin(amountUSD: number, stablecoin: string): Promise<StablecoinConversion>;
  getSupportedStablecoins(): string[];
  getConversionRate(stablecoin: string): Promise<number>;
}

export class USDCProvider implements StablecoinProvider {
  name = 'USDC';

  async convertToStablecoin(amountUSD: number, stablecoin: string): Promise<StablecoinConversion> {
    if (stablecoin !== 'USDC') {
      throw new Error(`Unsupported stablecoin: ${stablecoin}`);
    }

    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 100));

    const rate = await this.getConversionRate(stablecoin);
    const conversionFee = Math.round(amountUSD * 0.001); // 0.1% conversion fee
    const networkFee = 2; // $2 network fee
    const totalFees = conversionFee + networkFee;
    const stablecoinAmount = Math.round((amountUSD - totalFees) * rate);

    logger.info(`Converting ${amountUSD} USD to ${stablecoinAmount} ${stablecoin}`, {
      amountUSD,
      stablecoinAmount,
      stablecoin,
      rate,
      fees: totalFees,
    });

    return {
      stablecoin,
      amount: stablecoinAmount,
      rate,
      provider: this.name,
      fees: {
        conversion: conversionFee,
        network: networkFee,
        total: totalFees,
      },
    };
  }

  getSupportedStablecoins(): string[] {
    return ['USDC', 'USDT', 'DAI'];
  }

  async getConversionRate(stablecoin: string): Promise<number> {
    // Mock rates for demo purposes
    const rates: Record<string, number> = {
      USDC: 1.0, // 1:1 with USD
      USDT: 0.9998, // Slightly less than USD
      DAI: 0.9995, // Slightly less than USD
    };

    const rate = rates[stablecoin] || 1.0;
    logger.debug(`Stablecoin conversion rate for ${stablecoin}: ${rate}`);
    return rate;
  }
}

export class USDTProvider implements StablecoinProvider {
  name = 'USDT';

  async convertToStablecoin(amountUSD: number, stablecoin: string): Promise<StablecoinConversion> {
    if (stablecoin !== 'USDT') {
      throw new Error(`Unsupported stablecoin: ${stablecoin}`);
    }

    // Simulate API call delay
    await new Promise((resolve) => setTimeout(resolve, 120));

    const rate = await this.getConversionRate(stablecoin);
    const conversionFee = Math.round(amountUSD * 0.0015); // 0.15% conversion fee
    const networkFee = 3; // $3 network fee
    const totalFees = conversionFee + networkFee;
    const stablecoinAmount = Math.round((amountUSD - totalFees) * rate);

    logger.info(`Converting ${amountUSD} USD to ${stablecoinAmount} ${stablecoin}`, {
      amountUSD,
      stablecoinAmount,
      stablecoin,
      rate,
      fees: totalFees,
    });

    return {
      stablecoin,
      amount: stablecoinAmount,
      rate,
      provider: this.name,
      fees: {
        conversion: conversionFee,
        network: networkFee,
        total: totalFees,
      },
    };
  }

  getSupportedStablecoins(): string[] {
    return ['USDC', 'USDT', 'DAI'];
  }

  async getConversionRate(stablecoin: string): Promise<number> {
    const rates: Record<string, number> = {
      USDC: 1.0002, // Slightly more than USD
      USDT: 1.0, // 1:1 with USD
      DAI: 0.9997, // Slightly less than USD
    };

    const rate = rates[stablecoin] || 1.0;
    logger.debug(`Stablecoin conversion rate for ${stablecoin}: ${rate}`);
    return rate;
  }
}

export class StablecoinService {
  private providers: StablecoinProvider[] = [new USDCProvider(), new USDTProvider()];

  /**
   * Convert USD to stablecoin
   */
  async convertToStablecoin(
    amountUSD: number,
    preferredStablecoin?: string
  ): Promise<StablecoinConversion> {
    const stablecoin = preferredStablecoin || 'USDC'; // Default to USDC

    for (const provider of this.providers) {
      if (provider.getSupportedStablecoins().includes(stablecoin)) {
        try {
          logger.info(`Converting ${amountUSD} USD to ${stablecoin} using ${provider.name}`, {
            amountUSD,
            stablecoin,
            provider: provider.name,
          });

          const result = await provider.convertToStablecoin(amountUSD, stablecoin);

          logger.info('Stablecoin conversion successful', {
            stablecoin: result.stablecoin,
            amount: result.amount,
            rate: result.rate,
            fees: result.fees,
            provider: provider.name,
          });

          return result;
        } catch (error) {
          logger.warn(`Stablecoin conversion failed with ${provider.name}`, {
            error: error instanceof Error ? error.message : 'Unknown error',
            stablecoin,
            provider: provider.name,
          });
          // Continue to next provider
        }
      }
    }

    throw new Error(`No provider available for stablecoin: ${stablecoin}`);
  }

  /**
   * Get supported stablecoins
   */
  getSupportedStablecoins(): string[] {
    const stablecoins = new Set<string>();
    this.providers.forEach((provider) => {
      provider.getSupportedStablecoins().forEach((coin) => stablecoins.add(coin));
    });
    return Array.from(stablecoins);
  }

  /**
   * Get conversion rate for a stablecoin
   */
  async getConversionRate(stablecoin: string): Promise<number> {
    for (const provider of this.providers) {
      if (provider.getSupportedStablecoins().includes(stablecoin)) {
        try {
          return await provider.getConversionRate(stablecoin);
        } catch (error) {
          logger.warn(`Failed to get rate from ${provider.name}`, {
            error: error instanceof Error ? error.message : 'Unknown error',
            stablecoin,
          });
          // Continue to next provider
        }
      }
    }

    throw new Error(`No provider available for stablecoin: ${stablecoin}`);
  }
}
