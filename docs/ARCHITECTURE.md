# Cross-Border Payment API - System Architecture

## 🏗️ High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           Cross-Border Payment API                              │
│                              (Node.js/TypeScript)                              │
└─────────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                API Layer                                        │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   Health Routes │  Payment Routes │  Webhook Routes │     Error Handler       │
│                 │                 │                 │                         │
│ • /health       │ • POST /payments│ • POST /updates │ • Global error handling │
│ • /ready        │ • GET /:id      │ • POST /test    │ • Request validation    │
│ • /live         │ • POST /estimate│ • GET /config   │ • Response formatting   │
│                 │ • GET /currencies│                │                         │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              Service Layer                                      │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│  Payment Service│   Fee Engine    │ Exchange Rate   │  Idempotency Service    │
│                 │                 │    Service      │                         │
│ • Orchestrates  │ • Base fees     │ • Real-time     │ • Redis-based storage   │
│   payment flow  │ • Currency fees │   rates         │ • 24h TTL               │
│ • Async process │ • Country fees  │ • Caching       │ • Duplicate prevention  │
│ • Webhook events│ • Configurable  │ • Fallback      │ • Fast lookups          │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            Provider Layer                                       │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   Onramp        │   Onramp        │   Offramp       │   Offramp               │
│   Providers     │   Providers     │   Providers     │   Providers             │
│                 │                 │                 │                         │
│ • Mock Stripe   │ • Mock Circle   │ • Mock Wise     │ • Mock PayPal           │
│ • USD Collection│ • USD Collection│ • Local Payout  │ • Local Payout          │
│ • 95% success   │ • 97% success   │ • 98% success   │ • 95% success           │
│ • 2.9% + $0.30  │ • 2.5% + $0.25  │ • Variable fees │ • Variable fees         │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            External Dependencies                               │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│     Redis       │  Exchange Rate  │   Logging       │    Environment          │
│                 │      API        │                 │                         │
│ • Idempotency   │ • Real-time     │ • Winston       │ • Configuration         │
│ • Caching       │   rates         │ • Structured    │ • Feature flags         │
│ • Session data  │ • Mock/Real     │ • JSON format   │ • Secrets management    │
│ • 24h TTL       │ • 5min cache    │ • Error tracking│ • Development/Prod      │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
```

## 🏛️ Domain-Driven Design Architecture

This project follows Domain-Driven Design (DDD) principles with clean separation of concerns and domain boundaries.

### Directory Structure

```
src/
├── apps/                          # Application domains
│   ├── payment/                   # Payment domain
│   │   ├── index.ts              # Domain exports
│   │   ├── service.ts            # Payment business logic
│   │   ├── repository.ts         # Payment data access
│   │   ├── routes.ts             # Payment API routes
│   │   ├── webhookRoutes.ts      # Webhook handling
│   │   ├── types.ts              # Payment-specific types
│   │   └── providers.ts          # Payment providers (Stripe, Circle, etc.)
│   ├── health/                   # Health check domain
│   │   ├── index.ts              # Domain exports
│   │   └── routes.ts             # Health check routes
│   └── index.ts                  # All apps exports
├── shared/                       # Shared infrastructure
│   ├── db/                       # Database layer
│   │   ├── schema.ts             # Database schema
│   │   └── connection.ts         # Database connection
│   ├── services/                 # Shared services
│   │   ├── exchangeRateService.ts
│   │   ├── feeEngine.ts
│   │   └── idempotencyService.ts
│   ├── middleware/               # Express middleware
│   │   └── errorHandler.ts
│   ├── utils/                    # Utility functions
│   │   └── logger.ts
│   └── types/                    # Shared types
│       └── index.ts
└── index.ts                      # Application entry point
```

### Domain Principles

#### 1. Payment Domain (`src/apps/payment/`)
- **Single Responsibility**: Handles all payment-related functionality
- **Encapsulation**: All payment logic contained within the domain
- **Dependencies**: Uses shared services but doesn't expose internal details

**Components:**
- `service.ts`: Core business logic for payment processing
- `repository.ts`: Data access layer for payment persistence
- `routes.ts`: HTTP API endpoints for payment operations
- `webhookRoutes.ts`: Webhook handling for payment events
- `types.ts`: Payment-specific type definitions
- `providers.ts`: External payment provider implementations

#### 2. Health Domain (`src/apps/health/`)
- **Single Responsibility**: Handles system health monitoring
- **Simplicity**: Lightweight health check functionality

**Components:**
- `routes.ts`: Health check endpoints (/, /ready, /live)

#### 3. Shared Infrastructure (`src/shared/`)
- **Reusability**: Common functionality used across domains
- **Separation**: Infrastructure concerns separated from business logic

**Components:**
- `db/`: Database schema and connection management
- `services/`: Shared business services (fee engine, exchange rates, etc.)
- `middleware/`: Express middleware for cross-cutting concerns
- `utils/`: Utility functions and helpers
- `types/`: Common type definitions

## 🔄 Payment Flow Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Client App    │───▶│  Payment API    │───▶│  External APIs  │
│                 │    │                 │    │                 │
│ • Sends payment │    │ • Validates     │    │ • Stripe/Circle │
│   request       │    │ • Checks        │    │ • Wise/PayPal   │
│ • Idempotency   │    │   idempotency   │    │ • Exchange APIs │
│   key           │    │ • Calculates    │    │                 │
│                 │    │   fees          │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   Redis Cache   │
                       │  (Idempotency)  │
                       └─────────────────┘
```

## 📊 Data Flow Sequence

```
1. Request Validation
   ┌─────────────────┐
   │ Client Request  │
   │ • idempotencyKey│
   │ • amount        │
   │ • currency      │
   │ • recipientInfo │
   └─────────────────┘
            │
            ▼
   ┌─────────────────┐
   │ Joi Validation  │
   │ • Schema check  │
   │ • Type safety   │
   │ • Required fields│
   └─────────────────┘
            │
            ▼
2. Idempotency Check
   ┌─────────────────┐
   │ Redis Lookup    │
   │ • Check key     │
   │ • Return cached │
   │   if exists     │
   └─────────────────┘
            │
            ▼
3. Fee Calculation
   ┌─────────────────┐
   │ Fee Engine      │
   │ • Base fee      │
   │ • Currency fee  │
   │ • Country fee   │
   │ • Total calc    │
   └─────────────────┘
            │
            ▼
4. Exchange Rate
   ┌─────────────────┐
   │ Exchange Service│
   │ • Get rate      │
   │ • Cache result  │
   │ • Fallback      │
   └─────────────────┘
            │
            ▼
5. Payment Processing
   ┌─────────────────┐
   │ Payment Service │
   │ • Create payment│
   │ • Store in Redis│
   │ • Async process │
   └─────────────────┘
            │
            ▼
6. Provider Execution
   ┌─────────────────┐
   │ Onramp Provider │
   │ • Collect USD   │
   │ • Try Stripe    │
   │ • Fallback to   │
   │   Circle        │
   └─────────────────┘
            │
            ▼
   ┌─────────────────┐
   │ Offramp Provider│
   │ • Payout local  │
   │ • Try Wise      │
   │ • Fallback to   │
   │   PayPal        │
   └─────────────────┘
            │
            ▼
7. Webhook Notification
   ┌─────────────────┐
   │ Webhook Service │
   │ • Send event    │
   │ • Update status │
   │ • Notify client │
   └─────────────────┘
```

## 🏛️ Component Responsibilities

### **API Layer**
- **Health Routes**: System health monitoring (`/health`, `/ready`, `/live`)
- **Payment Routes**: Core payment operations (`POST /payments`, `GET /:id`, `POST /estimate`, `GET /currencies`)
- **Webhook Routes**: Async event handling (`POST /updates`, `POST /test`, `GET /config`)
- **Error Handler**: Global error management, request validation, response formatting

### **Service Layer**
- **Payment Service**: Main orchestration logic for payment processing
- **Fee Engine**: Dynamic fee calculation with base, currency, and country-specific fees
- **Exchange Rate Service**: Currency conversion with real-time rates and caching
- **Idempotency Service**: Duplicate prevention using Redis with 24h TTL

### **Provider Layer**
- **Onramp Providers**: USD collection (Mock Stripe, Mock Circle)
- **Offramp Providers**: Local currency payout (Mock Wise, Mock PayPal)
- **Fallback Strategy**: Automatic provider switching for reliability

### **Infrastructure Layer**
- **Redis**: Idempotency and caching with 24h TTL
- **External APIs**: Exchange rates and payment processing
- **Logging**: Winston for structured logging with JSON format
- **Environment**: Configuration management and secrets

## 🔧 Technology Stack

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              Technology Stack                                  │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   Runtime       │   Framework     │   Database      │    Tools                │
│                 │                 │                 │                         │
│ • Node.js 18+   │ • Express.js    │ • PostgreSQL    │ • TypeScript            │
│ • TypeScript    │ • CORS          │ • Redis         │ • Biome (lint/format)   │
│ • ES2020        │ • Helmet        │ • Drizzle ORM   │ • Jest (testing)        │
│                 │ • Rate Limiting │                 │ • Docker                │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
```

## 🚀 Scalability Considerations

### **Current Architecture (Single Instance)**
```
┌─────────────────┐
│   Load Balancer │
│   (nginx)       │
└─────────────────┘
         │
         ▼
┌─────────────────┐
│  Payment API    │
│  (Single Node)  │
└─────────────────┘
         │
         ▼
┌─────────────────┐
│     Redis       │
│   (Single)      │
└─────────────────┘
```

### **Scaled Architecture (Multi-Instance)**
```
┌─────────────────┐
│   Load Balancer │
│   (nginx)       │
└─────────────────┘
         │
    ┌────┴────┐
    ▼         ▼
┌───────┐ ┌───────┐
│ API 1 │ │ API 2 │
└───────┘ └───────┘
    │         │
    └────┬────┘
         ▼
┌─────────────────┐
│  Redis Cluster  │
│  (Multi-Node)   │
└─────────────────┘
```

## 📈 Performance Characteristics

- **Response Time**: < 200ms for payment creation
- **Throughput**: 1000+ TPS per instance
- **Idempotency**: O(1) Redis lookups
- **Exchange Rates**: 5-minute cache TTL
- **Provider Fallback**: < 2s per provider attempt
- **Webhook Delivery**: Async, non-blocking

## 🎯 DDD Benefits

### 1. **Clear Boundaries**
- Each domain has its own directory with all related components
- Easy to understand what belongs to each domain
- Reduced coupling between different business areas

### 2. **Maintainability**
- Changes to payment logic only affect the payment domain
- Easy to locate and modify specific functionality
- Clear separation of concerns

### 3. **Scalability**
- Easy to add new domains (e.g., `apps/notifications/`)
- Each domain can be developed independently
- Shared infrastructure promotes code reuse

### 4. **Testability**
- Each domain can be tested in isolation
- Clear interfaces between domains
- Easy to mock dependencies

### 5. **Team Organization**
- Different teams can work on different domains
- Clear ownership of code areas
- Reduced merge conflicts

## 🔄 Usage Examples

### Adding a New Domain
```typescript
// Create new domain structure
src/apps/notifications/
├── index.ts
├── service.ts
├── repository.ts
├── routes.ts
├── types.ts
└── providers.ts

// Export from apps/index.ts
export * from './notifications';
```

### Using Shared Services
```typescript
// In any domain
import { logger } from '../../shared/utils/logger';
import { FeeEngine } from '../../shared/services/feeEngine';
```

### Cross-Domain Communication
```typescript
// Use events or shared services for cross-domain communication
// Avoid direct imports between domains
```

## 🐳 Container Architecture

The application is containerized using Docker with a multi-stage build:

### Dockerfile Structure
```dockerfile
# Multi-stage build for optimized production image
FROM node:18-alpine AS builder
# Install all dependencies and build TypeScript
RUN npm ci && npm run build

FROM node:18-alpine AS production
# Install only production dependencies
RUN npm ci --only=production
# Copy built application from builder stage
COPY --from=builder /app/dist ./dist
```

### Docker Compose Services
- **app**: Main application with health checks
- **redis**: Redis cache for idempotency
- **postgres**: PostgreSQL database for persistence

### Health Checks
- **Redis**: `redis-cli ping` every 5s
- **PostgreSQL**: `pg_isready` every 5s
- **App**: HTTP health check every 30s

This architecture provides a robust, scalable foundation for cross-border payments with proper separation of concerns, error handling, and performance optimization while following Domain-Driven Design best practices.