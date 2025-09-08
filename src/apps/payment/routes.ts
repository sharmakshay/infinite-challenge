import { logger } from '@/shared/utils/logger';
import { Router } from 'express';
import Joi from 'joi';
import { PaymentService } from './service';
import type { PaymentRequest } from './types';

const router = Router();
const paymentService = new PaymentService();

// Validation schemas
const paymentRequestSchema = Joi.object({
  idempotencyKey: Joi.string().required(),
  amount: Joi.number().integer().positive().required(),
  destinationCurrency: Joi.string().length(3).uppercase().required(),
  destinationCountry: Joi.string().length(2).uppercase().required(),
  recipientInfo: Joi.object({
    name: Joi.string().required(),
    email: Joi.string().email().required(),
    phone: Joi.string().optional(),
    address: Joi.object({
      street: Joi.string().required(),
      city: Joi.string().required(),
      state: Joi.string().optional(),
      postalCode: Joi.string().required(),
      country: Joi.string().required(),
    }).optional(),
  }).required(),
  metadata: Joi.object().optional(),
});

const feeEstimateSchema = Joi.object({
  amount: Joi.number().integer().positive().required(),
  currency: Joi.string().length(3).uppercase().required(),
  country: Joi.string().length(2).uppercase().required(),
});

// Routes
router.post('/', async (req, res) => {
  try {
    const { error, value } = paymentRequestSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.details.map((detail) => detail.message),
      });
    }

    const payment = await paymentService.createPayment(value as PaymentRequest);

    return res.status(201).json({
      success: true,
      data: payment,
    });
  } catch (error) {
    logger.error('Payment creation failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Payment ID is required',
      });
    }

    const payment = await paymentService.getPayment(id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found',
      });
    }

    return res.json({
      success: true,
      data: payment,
    });
  } catch (error) {
    logger.error('Payment retrieval failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

router.get('/currencies/supported', async (_req, res) => {
  try {
    const currencies = await paymentService.getSupportedCurrencies();

    return res.json({
      success: true,
      data: currencies,
    });
  } catch (error) {
    logger.error('Supported currencies retrieval failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

router.post('/estimate', async (req, res) => {
  try {
    const { error, value } = feeEstimateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.details.map((detail) => detail.message),
      });
    }

    const estimate = await paymentService.getFeeEstimate(
      value.amount,
      value.currency,
      value.country
    );

    return res.json({
      success: true,
      data: estimate,
    });
  } catch (error) {
    logger.error('Fee estimate failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

export { router as paymentRoutes };
