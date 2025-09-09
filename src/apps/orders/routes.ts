import { PaymentService } from '@/shared/services/paymentService';
import { logger } from '@/shared/utils/logger';
import { Router } from 'express';
import Joi from 'joi';
import { OrderRepository } from './repository';
import { OrderService } from './service';

const router = Router();

// Initialize services
const repository = new OrderRepository();
const paymentService = new PaymentService();
const orderService = new OrderService(repository, paymentService);

// Validation schemas
const exchangeOrderConfirmationSchema = Joi.object({
  quoteId: Joi.string().required(),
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
});

/**
 * POST /api/v1/orders
 * Confirm an exchange order from a quote
 */
router.post('/', async (req, res) => {
  try {
    const { error, value } = exchangeOrderConfirmationSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map((d) => d.message),
      });
    }

    const order = await orderService.confirmOrder(value);

    logger.info('Exchange order confirmed', { orderId: order.orderId, quoteId: order.quoteId });

    return res.status(201).json(order);
  } catch (error) {
    logger.error('Failed to confirm exchange order:', error);

    if (error instanceof Error && error.message.includes('Invalid quote')) {
      return res.status(400).json({
        error: 'Invalid quote',
        message: error.message,
      });
    }

    return res.status(500).json({
      error: 'Failed to confirm exchange order',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/v1/orders/:orderId
 * Get order by ID
 */
router.get('/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await orderService.getOrder(orderId);
    if (!order) {
      return res.status(404).json({
        error: 'Order not found',
      });
    }

    return res.json(order);
  } catch (error) {
    logger.error('Failed to get exchange order:', error);
    return res.status(500).json({
      error: 'Failed to get exchange order',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
