import { logger } from '@/shared/utils/logger';
import { Router } from 'express';
import Joi from 'joi';
import { OfframpRepository } from './repository';
import { OfframpService } from './service';

const router = Router();

// Initialize services
const repository = new OfframpRepository();
const offrampService = new OfframpService(repository);

// Validation schemas
const payoutSchema = Joi.object({
  amount: Joi.number().integer().min(1).required(),
  currency: Joi.string().length(3).uppercase().required(),
  orderId: Joi.string().required(),
  stablecoin: Joi.string().length(3).uppercase().optional(),
  recipientInfo: Joi.object({
    name: Joi.string().min(1).max(255).required(),
    email: Joi.string().email().required(),
    phone: Joi.string().optional(),
    address: Joi.object({
      street: Joi.string().required(),
      city: Joi.string().required(),
      state: Joi.string().optional(),
      postalCode: Joi.string().required(),
      country: Joi.string().length(2).uppercase().required(),
    }).optional(),
  }).required(),
  metadata: Joi.object().optional(),
});

const feeEstimateSchema = Joi.object({
  amount: Joi.number().integer().min(1).required(),
  currency: Joi.string().length(3).uppercase().required(),
});

const stablecoinConversionSchema = Joi.object({
  amount: Joi.number().integer().min(1).required(),
  stablecoin: Joi.string().length(3).uppercase().optional(),
});

/**
 * POST /api/v1/offramp/payout
 * Payout to local currency via offramp providers
 */
router.post('/payout', async (req, res) => {
  try {
    const { error, value } = payoutSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map((d) => d.message),
      });
    }

    const result = await offrampService.payoutToLocalCurrency(value);

    logger.info('Payout completed', {
      transactionId: result.transactionId,
      provider: result.provider,
      amount: result.amount,
      currency: result.currency,
    });

    return res.status(201).json(result);
  } catch (error) {
    logger.error('Failed to payout:', error);

    return res.status(500).json({
      error: 'Failed to payout',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /api/v1/offramp/fees/estimate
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

    const estimates = offrampService.getFeeEstimate(value.amount, value.currency);

    return res.json({
      success: true,
      data: {
        amount: value.amount,
        currency: value.currency,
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
 * GET /api/v1/offramp/transactions/:orderId
 * Get transactions for an order
 */
router.get('/transactions/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    const transactions = await offrampService.getTransactionsByOrderId(orderId);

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
 * PATCH /api/v1/offramp/transactions/:transactionId/status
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

    const transaction = await offrampService.updateTransactionStatus(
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

/**
 * POST /api/v1/offramp/stablecoin/convert
 * Get stablecoin conversion estimate
 */
router.post('/stablecoin/convert', async (req, res) => {
  try {
    const { error, value } = stablecoinConversionSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map((d) => d.message),
      });
    }

    const conversion = await offrampService.getStablecoinConversionEstimate(
      value.amount,
      value.stablecoin
    );

    return res.json({
      success: true,
      data: conversion,
    });
  } catch (error) {
    logger.error('Failed to get stablecoin conversion estimate:', error);

    return res.status(500).json({
      error: 'Failed to get stablecoin conversion estimate',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/v1/offramp/stablecoin/supported
 * Get supported stablecoins
 */
router.get('/stablecoin/supported', async (_req, res) => {
  try {
    const stablecoins = offrampService.getSupportedStablecoins();

    return res.json({
      success: true,
      data: {
        stablecoins,
      },
    });
  } catch (error) {
    logger.error('Failed to get supported stablecoins:', error);

    return res.status(500).json({
      error: 'Failed to get supported stablecoins',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export { router as offrampRoutes };
