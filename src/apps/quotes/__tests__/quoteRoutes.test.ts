import express from 'express';
import request from 'supertest';
import { default as quoteRoutes } from '../routes';

// Mock all dependencies
jest.mock('../repository');
jest.mock('@/shared/services/exchangeRateService');
jest.mock('@/shared/services/feeEngine');

describe('Quote Routes Tests', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use(quoteRoutes);
  });

  describe('POST /api/v1/quotes', () => {
    it('should return 400 for invalid request body', async () => {
      const invalidRequest = {
        sourceAmount: 'invalid', // Should be number
        destinationCurrency: 'EUR',
        destinationCountry: 'DE',
      };

      const response = await request(app).post('/').send(invalidRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
      expect(response.body).toHaveProperty('details');
      expect(Array.isArray(response.body.details)).toBe(true);
    });

    it('should return 400 for missing required fields', async () => {
      const incompleteRequest = {
        sourceAmount: 10000,
        // Missing destinationCurrency and destinationCountry
      };

      const response = await request(app).post('/').send(incompleteRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
    });

    it('should return 400 for source amount below minimum', async () => {
      const invalidRequest = {
        sourceAmount: 50, // Below $1.00 minimum
        destinationCurrency: 'EUR',
        destinationCountry: 'DE',
      };

      const response = await request(app).post('/').send(invalidRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
    });

    it('should return 400 for invalid currency code', async () => {
      const invalidRequest = {
        sourceAmount: 10000,
        destinationCurrency: 'INVALID', // Should be 3 characters
        destinationCountry: 'DE',
      };

      const response = await request(app).post('/').send(invalidRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
    });

    it('should return 400 for invalid country code', async () => {
      const invalidRequest = {
        sourceAmount: 10000,
        destinationCurrency: 'EUR',
        destinationCountry: 'INVALID', // Should be 2 characters
      };

      const response = await request(app).post('/').send(invalidRequest).expect(400);

      expect(response.body).toHaveProperty('error', 'Validation failed');
    });
  });

  describe('GET /api/v1/quotes/:quoteId', () => {
    it('should return 404 for non-existent quote', async () => {
      const response = await request(app).get('/non-existent').expect(404);

      expect(response.body).toHaveProperty('error', 'Quote not found');
    });
  });

  describe('GET /api/v1/quotes/rates/:from/:to', () => {
    it('should return 400 for invalid currency codes', async () => {
      const response = await request(app).get('/rates/INVALID/INVALID').expect(400);

      expect(response.body).toHaveProperty('error', 'Invalid currency codes');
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
  });
});
