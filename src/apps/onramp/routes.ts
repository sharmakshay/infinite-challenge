import { logger } from '@/shared/utils/logger';
import { Router } from 'express';
import Joi from 'joi';
import { OnrampRepository } from './repository';
import { OnrampService } from './service';

const router = Router();

// Initialize services
const repository = new OnrampRepository();
const onrampService = new OnrampService(repository);

// Validation schemas
const collectUSDSchema = Joi.object({
  amount: Joi.number().integer().min(1).required(),
  orderId: Joi.string().required(),
  metadata: Joi.object().optional(),
});

const feeEstimateSchema = Joi.object({
  amount: Joi.number().integer().min(1).required(),
});

/**
 * POST /api/v1/onramp/collect
 * Collect USD via onramp providers
 */
router.post('/collect', async (req, res) => {
  try {
    const { error, value } = collectUSDSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map((d) => d.message),
      });
    }

    const result = await onrampService.collectUSD(value);

    logger.info('USD collection completed', {
      transactionId: result.transactionId,
      provider: result.provider,
      amount: result.amount,
    });

    return res.status(201).json(result);
  } catch (error) {
    logger.error('Failed to collect USD:', error);

    return res.status(500).json({
      error: 'Failed to collect USD',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/v1/onramp/fees/estimate
 * Get fee estimates from all providers
 */
router.post('/fees/estimate', async (req, res) => {
  try {
    const { error, value } = feeEstimateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map((d) => d.message),
      });
    }

    const estimates = onrampService.getFeeEstimate(value.amount);

    return res.json({
      success: true,
      data: {
        amount: value.amount,
        estimates,
      },
    });
  } catch (error) {
    logger.error('Failed to get fee estimates:', error);

    return res.status(500).json({
      error: 'Failed to get fee estimates',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/v1/onramp/transactions/:orderId
 * Get transactions for an order
 */
router.get('/transactions/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    const transactions = await onrampService.getTransactionsByOrderId(orderId);

    return res.json({
      success: true,
      data: transactions,
    });
  } catch (error) {
    logger.error('Failed to get transactions:', error);

    return res.status(500).json({
      error: 'Failed to get transactions',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * PATCH /api/v1/onramp/transactions/:transactionId/status
 * Update transaction status
 */
router.patch('/transactions/:transactionId/status', async (req, res) => {
  try {
    const { transactionId } = req.params;
    const { status, metadata } = req.body;

    if (!status) {
      return res.status(400).json({
        error: 'Status is required',
      });
    }

    const transaction = await onrampService.updateTransactionStatus(
      transactionId,
      status,
      metadata
    );

    if (!transaction) {
      return res.status(404).json({
        error: 'Transaction not found',
      });
    }

    return res.json({
      success: true,
      data: transaction,
    });
  } catch (error) {
    logger.error('Failed to update transaction status:', error);

    return res.status(500).json({
      error: 'Failed to update transaction status',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export { router as onrampRoutes };
