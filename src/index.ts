import { healthRoutes, offrampRoutes, onrampRoutes, orderRoutes, quoteRoutes } from '@/apps';
import { closeConnection, testConnection } from '@/shared/db/connection';
import { errorHandler } from '@/shared/middleware/errorHandler';
import { logger } from '@/shared/utils/logger';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });
  next();
});

// Routes
app.use('/api/v1/quotes', quoteRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/onramp', onrampRoutes);
app.use('/api/v1/offramp', offrampRoutes);
app.use('/health', healthRoutes);

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
  });
});

// Initialize database connection and start server
async function startServer() {
  try {
    // Test database connection
    const dbConnected = await testConnection();
    if (!dbConnected) {
      logger.error('❌ Failed to connect to database. Exiting...');
      process.exit(1);
    }

    // Start server
    app.listen(PORT, () => {
      logger.info(`🚀 Cross-Border Exchange API server running on port ${PORT}`);
      logger.info(`📊 Health check available at http://localhost:${PORT}/health`);
      logger.info(`💱 Quotes API available at http://localhost:${PORT}/api/v1/quotes`);
      logger.info(`📦 Orders API available at http://localhost:${PORT}/api/v1/orders`);
      logger.info(`💰 Onramp API available at http://localhost:${PORT}/api/v1/onramp`);
      logger.info(`💸 Offramp API available at http://localhost:${PORT}/api/v1/offramp`);
      logger.info('🗄️  Database connected successfully');
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('🛑 Received SIGINT, shutting down gracefully...');
      await closeConnection();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      logger.info('🛑 Received SIGTERM, shutting down gracefully...');
      await closeConnection();
      process.exit(0);
    });
  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

export default app;
