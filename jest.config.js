module.exports = {
  moduleNameMapper: {
    '^@/apps/(.*)$': '<rootDir>/apps/$1',
    '^@/shared/(.*)$': '<rootDir>/shared/$1',
    '^@/apps$': '<rootDir>/apps',
    '^@/shared$': '<rootDir>/shared',
  },
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: './src',
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.d.ts', '!src/index.ts'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  setupFilesAfterEnv: ['<rootDir>/shared/__tests__/setup.ts'],
};
