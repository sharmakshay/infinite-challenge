import Redis from 'ioredis';
import { logger } from '../utils/logger';

interface IdempotencyStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, ttl?: number): Promise<void>;
  exists(key: string): Promise<boolean>;
}

export class IdempotencyService implements IdempotencyStore {
  private redis: Redis;
  private readonly TTL = 24 * 60 * 60; // 24 hours

  constructor() {
    this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

    this.redis.on('error', (error) => {
      logger.error('Redis connection error:', error);
    });

    this.redis.on('connect', () => {
      logger.info('Connected to Redis for idempotency');
    });
  }

  async get(key: string): Promise<any> {
    try {
      const value = await this.redis.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error(`Failed to get idempotency key ${key}:`, error);
      return null;
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serializedValue = JSON.stringify(value);
      await this.redis.setex(key, ttl || this.TTL, serializedValue);
      logger.debug(`Set idempotency key ${key} with TTL ${ttl || this.TTL}`);
    } catch (error) {
      logger.error(`Failed to set idempotency key ${key}:`, error);
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(key);
      return result === 1;
    } catch (error) {
      logger.error(`Failed to check idempotency key ${key}:`, error);
      return false;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.redis.del(key);
      logger.debug(`Deleted idempotency key ${key}`);
    } catch (error) {
      logger.error(`Failed to delete idempotency key ${key}:`, error);
    }
  }

  async getOrSet(key: string, value: any, ttl?: number): Promise<any> {
    const existing = await this.get(key);
    if (existing) {
      return existing;
    }

    await this.set(key, value, ttl);
    return value;
  }

  // Graceful shutdown
  async disconnect(): Promise<void> {
    try {
      await this.redis.quit();
      logger.info('Redis connection closed');
    } catch (error) {
      logger.error('Error closing Redis connection:', error);
    }
  }
}
