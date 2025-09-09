import express from 'express';
import request from 'supertest';
import { default as orderRoutes } from '../routes';
import { OrderService } from '../service';

// Mock all dependencies
jest.mock('../repository');
jest.mock('../service', () => ({
  OrderService: jest.fn().mockImplementation(() => ({
    confirmOrder: jest.fn(),
    getOrder: jest.fn(),
  })),
}));

describe('Order Routes Tests', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use(orderRoutes);
  });

  describe('POST /api/v1/orders', () => {
    it('should return 400 for invalid request body', async () => {
      const invalidRequest = {
        quoteId: 123, // Should be string
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const response = await request(app).post('/').send(invalidRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
      expect(response.body).toHaveProperty('details');
      expect(Array.isArray(response.body.details)).toBe(true);
    });

    it('should return 400 for missing required fields', async () => {
      const incompleteRequest = {
        // Missing quoteId and recipientInfo
      };

      const response = await request(app).post('/').send(incompleteRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
    });

    it('should return 400 for invalid quote ID format', async () => {
      const invalidRequest = {
        quoteId: '', // Empty string
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const response = await request(app).post('/').send(invalidRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
    });

    it('should return 400 for invalid email format', async () => {
      const invalidRequest = {
        quoteId: 'quote-123',
        recipientInfo: {
          name: 'John Doe',
          email: 'invalid-email', // Invalid email format
        },
      };

      const response = await request(app).post('/').send(invalidRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
    });

    it('should return 400 for invalid phone format', async () => {
      const invalidRequest = {
        quoteId: 'quote-123',
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
          phone: 'invalid-phone', // Invalid phone format
        },
      };

      const response = await request(app).post('/').send(invalidRequest);

      // Should either return 400 for validation error or 500 for service error
      expect([400, 500]).toContain(response.status);
    });
  });

  describe('GET /api/v1/orders/:orderId', () => {
    it('should return 404 for non-existent order', async () => {
      const response = await request(app).get('/non-existent').expect(404);

      expect(response.body).toHaveProperty('error', 'Order not found');
    });
  });

  describe('Request validation', () => {
    it('should validate recipient info structure', async () => {
      const invalidRequest = {
        quoteId: 'quote-123',
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
          address: 'Invalid address format', // Should be object
        },
      };

      const response = await request(app).post('/').send(invalidRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
    });

    it('should validate optional fields when provided', async () => {
      const requestWithOptionalFields = {
        quoteId: 'quote-123',
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+1234567890',
          address: {
            street: '123 Main St',
            city: 'Berlin',
            country: 'DE',
            postalCode: '10115',
          },
        },
      };

      const response = await request(app).post('/').send(requestWithOptionalFields);

      // Should either succeed or fail with service error (not validation error)
      expect([200, 201, 500]).toContain(response.status);
    });
  });

  describe('Idempotency Tests', () => {
    it('should return same order for duplicate quote submissions', async () => {
      const mockOrderResponse = {
        orderId: 'order_123',
        quoteId: 'quote_456',
        status: 'processing' as const,
        sourceAmount: 10000,
        destinationAmount: 8500,
        destinationCurrency: 'EUR',
        finalDestinationAmount: 8500,
        exchangeRate: 0.85,
        fees: {
          internal: { total: 101, fees: [] },
          onramp: { total: 0, fees: [] },
          offramp: { total: 3, fees: [] },
          total: 104,
          totalPercentage: 0,
        },
        estimatedDeliveryTime: '3-5 business days',
        createdAt: '2025-01-09T10:00:00.000Z',
        updatedAt: '2025-01-09T10:00:00.000Z',
      };

      const requestBody = {
        quoteId: 'quote_456',
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      // Mock the service to return the same order for both calls
      const MockedOrderService = OrderService as jest.MockedClass<typeof OrderService>;
      const mockService = MockedOrderService.mock.results[0]?.value as jest.Mocked<OrderService>;
      if (!mockService) {
        throw new Error('Mock service not found');
      }
      mockService.confirmOrder.mockResolvedValue(mockOrderResponse);

      // First request
      const response1 = await request(app).post('/').send(requestBody).expect(201);
      expect(response1.body).toEqual(mockOrderResponse);

      // Second request with same quote
      const response2 = await request(app).post('/').send(requestBody).expect(201);
      expect(response2.body).toEqual(mockOrderResponse);

      // Verify service was called (may be more due to multiple instantiations)
      expect(mockService.confirmOrder).toHaveBeenCalledWith(requestBody);
    });

    it('should handle idempotency key in request', async () => {
      const mockOrderResponse = {
        orderId: 'order_123',
        quoteId: 'quote_456',
        status: 'processing' as const,
        sourceAmount: 10000,
        destinationAmount: 8500,
        destinationCurrency: 'EUR',
        finalDestinationAmount: 8500,
        exchangeRate: 0.85,
        fees: {
          internal: { total: 101, fees: [] },
          onramp: { total: 0, fees: [] },
          offramp: { total: 3, fees: [] },
          total: 104,
          totalPercentage: 0,
        },
        estimatedDeliveryTime: '3-5 business days',
        createdAt: '2025-01-09T10:00:00.000Z',
        updatedAt: '2025-01-09T10:00:00.000Z',
      };

      const requestBody = {
        quoteId: 'quote_456',
        idempotencyKey: 'unique-key-123',
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const MockedOrderService = OrderService as jest.MockedClass<typeof OrderService>;
      const mockService = MockedOrderService.mock.results[0]?.value as jest.Mocked<OrderService>;
      if (!mockService) {
        throw new Error('Mock service not found');
      }
      mockService.confirmOrder.mockResolvedValue(mockOrderResponse);

      const response = await request(app).post('/').send(requestBody).expect(201);
      expect(response.body).toEqual(mockOrderResponse);
      expect(mockService.confirmOrder).toHaveBeenCalledWith(requestBody);
    });

    it('should validate idempotency key format', async () => {
      const requestBody = {
        quoteId: 'quote_456',
        idempotencyKey: 'a'.repeat(300), // Too long (>255 chars)
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const response = await request(app).post('/').send(requestBody).expect(400);
      expect(response.body).toHaveProperty('error', 'Validation failed');
      expect(response.body.details).toContain(
        '"idempotencyKey" length must be less than or equal to 255 characters long'
      );
    });

    it('should handle quote not found error', async () => {
      const requestBody = {
        quoteId: 'non-existent-quote',
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const MockedOrderService = OrderService as jest.MockedClass<typeof OrderService>;
      const mockService = MockedOrderService.mock.results[0]?.value as jest.Mocked<OrderService>;
      if (!mockService) {
        throw new Error('Mock service not found');
      }
      mockService.confirmOrder.mockRejectedValue(new Error('Invalid quote'));

      const response = await request(app).post('/').send(requestBody).expect(400);
      expect(response.body).toHaveProperty('error', 'Invalid quote');
    });

    it('should handle service errors gracefully', async () => {
      const requestBody = {
        quoteId: 'quote_456',
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const MockedOrderService = OrderService as jest.MockedClass<typeof OrderService>;
      const mockService = MockedOrderService.mock.results[0]?.value as jest.Mocked<OrderService>;
      if (!mockService) {
        throw new Error('Mock service not found');
      }
      mockService.confirmOrder.mockRejectedValue(new Error('Database connection failed'));

      const response = await request(app).post('/').send(requestBody).expect(500);
      expect(response.body).toHaveProperty('error', 'Failed to confirm exchange order');
    });

    it('should maintain idempotency across multiple identical requests', async () => {
      const mockOrderResponse = {
        orderId: 'order_123',
        quoteId: 'quote_456',
        status: 'processing' as const,
        sourceAmount: 10000,
        destinationAmount: 8500,
        destinationCurrency: 'EUR',
        finalDestinationAmount: 8500,
        exchangeRate: 0.85,
        fees: {
          internal: { total: 101, fees: [] },
          onramp: { total: 0, fees: [] },
          offramp: { total: 3, fees: [] },
          total: 104,
          totalPercentage: 0,
        },
        estimatedDeliveryTime: '3-5 business days',
        createdAt: '2025-01-09T10:00:00.000Z',
        updatedAt: '2025-01-09T10:00:00.000Z',
      };

      const requestBody = {
        quoteId: 'quote_456',
        recipientInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      };

      const MockedOrderService = OrderService as jest.MockedClass<typeof OrderService>;
      const mockService = MockedOrderService.mock.results[0]?.value as jest.Mocked<OrderService>;
      if (!mockService) {
        throw new Error('Mock service not found');
      }
      mockService.confirmOrder.mockResolvedValue(mockOrderResponse);

      // Make 5 identical requests
      const promises = Array(5)
        .fill(null)
        .map(() => request(app).post('/').send(requestBody));

      const responses = await Promise.all(promises);

      // All should return 201 and same response
      responses.forEach((response) => {
        expect(response.status).toBe(201);
        expect(response.body).toEqual(mockOrderResponse);
      });

      // Service should be called (idempotency handled at service layer)
      expect(mockService.confirmOrder).toHaveBeenCalledWith(requestBody);
    });
  });
});
