import { ExchangeRateService } from '@/shared/services/exchangeRateService';
import { FeeEngine } from '@/shared/services/feeEngine';
import { StablecoinService } from '@/shared/services/stablecoinService';
import { logger } from '@/shared/utils/logger';
import { Router } from 'express';
import Joi from 'joi';
import { QuoteRepository } from './repository';
import { QuoteService } from './service';

const router = Router();

// Initialize services
const repository = new QuoteRepository();
const exchangeRateService = new ExchangeRateService();
const feeEngine = new FeeEngine();
const stablecoinService = new StablecoinService();
const quoteService = new QuoteService(
  repository,
  exchangeRateService,
  feeEngine,
  stablecoinService
);

// Validation schemas
const exchangeQuoteRequestSchema = Joi.object({
  sourceAmount: Joi.number().integer().min(2000).required(), // Minimum $20.00
  destinationCurrency: Joi.string().length(3).uppercase().required(),
  destinationCountry: Joi.string().length(2).uppercase().required(),
});

/**
 * POST /api/v1/quotes
 * Generate a new exchange quote
 */
router.post('/', async (req, res) => {
  try {
    const { error, value } = exchangeQuoteRequestSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map((d) => d.message),
      });
    }

    const quote = await quoteService.generateQuote(value);

    logger.info('Exchange quote generated', { quoteId: quote.quoteId });

    return res.status(201).json(quote);
  } catch (error) {
    logger.error('Failed to generate exchange quote:', error);

    // Handle validation errors with 400 status
    if (error instanceof Error && error.message.includes('Exchange not viable')) {
      return res.status(400).json({
        error: 'Exchange not viable',
        message: error.message,
        code: 'EXCHANGE_NOT_VIABLE',
      });
    }

    return res.status(500).json({
      error: 'Failed to generate exchange quote',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/v1/quotes/:quoteId
 * Get quote by ID
 */
router.get('/:quoteId', async (req, res) => {
  try {
    const { quoteId } = req.params;

    const quote = await quoteService.getQuote(quoteId);
    if (!quote) {
      return res.status(404).json({
        error: 'Quote not found',
      });
    }

    return res.json(quote);
  } catch (error) {
    logger.error('Failed to get exchange quote:', error);
    return res.status(500).json({
      error: 'Failed to get exchange quote',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/v1/quotes/rates/:from/:to
 * Get current exchange rate
 */
router.get('/rates/:from/:to', async (req, res) => {
  try {
    const { from, to } = req.params;

    if (from.length !== 3 || to.length !== 3) {
      return res.status(400).json({
        error: 'Invalid currency codes',
      });
    }

    const rate = await exchangeRateService.getExchangeRate(to.toUpperCase());

    return res.json({
      from: from.toUpperCase(),
      to: to.toUpperCase(),
      rate,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get exchange rate:', error);
    return res.status(500).json({
      error: 'Failed to get exchange rate',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
