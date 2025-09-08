import { testConnection } from '@/shared/db/connection';
import { logger } from '@/shared/utils/logger';
import { Router } from 'express';

const router = Router();

// Health check endpoint
router.get('/', async (_req, res) => {
  try {
    const startTime = Date.now();

    // Check database connection
    const dbConnected = await testConnection();

    const responseTime = Date.now() - startTime;

    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      responseTime: `${responseTime}ms`,
      services: {
        database: dbConnected ? 'connected' : 'disconnected',
        redis: 'connected', // Assuming Redis is always connected for now
        api: 'running',
      },
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
    };

    const statusCode = dbConnected ? 200 : 503;

    return res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check failed:', error);

    return res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed',
    });
  }
});

// Readiness probe
router.get('/ready', async (_req, res) => {
  try {
    const dbConnected = await testConnection();

    if (!dbConnected) {
      return res.status(503).json({
        status: 'not ready',
        reason: 'Database connection failed',
      });
    }

    return res.json({
      status: 'ready',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Readiness check failed:', error);
    return res.status(503).json({
      status: 'not ready',
      reason: 'Readiness check failed',
    });
  }
});

// Liveness probe
router.get('/live', (_req, res) => {
  return res.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

export { router as healthRoutes };
