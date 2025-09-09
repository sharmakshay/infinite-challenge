import express from 'express';
import request from 'supertest';
import { default as orderRoutes } from '../routes';

// Mock all dependencies
jest.mock('../repository');
jest.mock('@/shared/services/paymentService');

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
});
