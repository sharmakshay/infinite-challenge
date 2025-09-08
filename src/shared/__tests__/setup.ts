// Shared test setup file
process.env.NODE_ENV = 'test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/payment_api_test';
process.env.BASE_FEE_PERCENTAGE = '0.5';
process.env.MIN_FEE_USD = '1.00';
process.env.MAX_FEE_USD = '50.00';
process.env.LOG_LEVEL = 'error'; // Reduce log noise during tests

// Mock Redis connection for tests
jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    quit: jest.fn().mockResolvedValue('OK'),
  }));
});

describe('Shared Test Setup', () => {
  it('should configure test environment', () => {
    expect(process.env.NODE_ENV).toBe('test');
    expect(process.env.LOG_LEVEL).toBe('error');
  });
});
