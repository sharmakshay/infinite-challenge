// Common types that can be shared across different apps
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
  page?: number;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    total: number;
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
  };
}

export interface HealthCheck {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  uptime: number;
  responseTime: string;
  services: {
    database: 'connected' | 'disconnected';
    redis: 'connected' | 'disconnected';
    api: 'running' | 'stopped';
  };
  version: string;
  environment: string;
}

export interface ErrorDetails {
  code: string;
  message: string;
  field?: string;
  value?: unknown;
}

export interface FeeBreakdown {
  internal: {
    total: number;
    fees: Array<{
      name: string;
      amount: number;
      description: string;
      provider: string;
    }>;
  };
  onramp: {
    total: number;
    fees: Array<{
      name: string;
      amount: number;
      provider: string;
    }>;
  };
  offramp: {
    total: number;
    fees: Array<{
      name: string;
      amount: number;
      provider: string;
    }>;
  };
  total: number;
  totalPercentage: number;
}
