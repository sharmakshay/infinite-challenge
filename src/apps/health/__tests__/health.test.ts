import express from 'express';
import request from 'supertest';
import { healthRoutes } from '../routes';

// Mock the database connection for tests
jest.mock('@/shared/db/connection', () => ({
  testConnection: jest.fn().mockResolvedValue(true),
}));

describe('Health Domain', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use(healthRoutes);
  });

  describe('GET /', () => {
    it('should return health status when database is connected', async () => {
      const response = await request(app).get('/').expect(200);

      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('responseTime');
      expect(response.body).toHaveProperty('services');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('environment');
    });
  });

  describe('GET /ready', () => {
    it('should return ready status when database is connected', async () => {
      const response = await request(app).get('/ready').expect(200);

      expect(response.body).toHaveProperty('status', 'ready');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('GET /live', () => {
    it('should return live status', async () => {
      const response = await request(app).get('/live').expect(200);

      expect(response.body).toHaveProperty('status', 'alive');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
    });
  });
});
