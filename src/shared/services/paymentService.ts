import type {
  OfframpProvider,
  OfframpResult,
  OnrampProvider,
  OnrampResult,
} from '@/shared/providers';
import { MockPayPalProvider, MockWiseProvider } from '@/shared/providers/offramp';
import { MockCircleProvider, MockStripeProvider } from '@/shared/providers/onramp';
import { logger } from '@/shared/utils/logger';

export class PaymentService {
  private onrampProviders: OnrampProvider[];
  private offrampProviders: OfframpProvider[];

  constructor() {
    // Initialize providers
    this.onrampProviders = [new MockStripeProvider(), new MockCircleProvider()];
    this.offrampProviders = [new MockWiseProvider(), new MockPayPalProvider()];
  }

  /**
   * Collect USD from user (onramp)
   */
  async collectUSD(amount: number): Promise<OnrampResult> {
    logger.info('Collecting USD from user', { amount });

    // Select provider (in real app, this would be more sophisticated)
    const provider = this.onrampProviders[0]; // Use first provider for now

    if (!provider) {
      throw new Error('No onramp providers available');
    }

    try {
      const result = await provider.collectUSD(amount);
      logger.info('USD collection successful', {
        provider: provider.name,
        transactionId: result.transactionId,
        amount: result.amount,
        fees: result.fees,
      });
      return result;
    } catch (error) {
      logger.error('USD collection failed', { provider: provider.name, error });
      throw error;
    }
  }

  /**
   * Payout to local currency (offramp)
   */
  async payoutToLocalCurrency(
    amount: number,
    currency: string,
    recipientInfo: Record<string, unknown> = {}
  ): Promise<OfframpResult> {
    logger.info('Paying out to recipient', { amount, currency });

    // Select provider based on currency/country (in real app, this would be more sophisticated)
    const provider = this.offrampProviders[0]; // Use first provider for now

    if (!provider) {
      throw new Error('No offramp providers available');
    }

    try {
      const result = await provider.payoutToLocalCurrency(amount, currency, recipientInfo);
      logger.info('Payout successful', {
        provider: provider.name,
        transactionId: result.transactionId,
        amount: result.amount,
        currency: result.currency,
        fees: result.fees,
      });
      return result;
    } catch (error) {
      logger.error('Payout failed', { provider: provider.name, error });
      throw error;
    }
  }
}
