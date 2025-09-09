# Cross-Border Exchange API - System Architecture

## 🏗️ High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           Cross-Border Exchange API                            │
│                              (Node.js/TypeScript)                              │
└─────────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                API Layer                                        │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   Health Routes │   Quote Routes  │  Order Routes   │     Error Handler       │
│                 │                 │                 │                         │
│ • /health       │ • POST /quotes  │ • POST /orders  │ • Global error handling │
│ • /ready        │ • GET /:id      │ • GET /:id      │ • Request validation    │
│ • /live         │ • GET /currencies│                │ • Response formatting   │
│                 │                 │                 │                         │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            Onramp/Offramp Services                              │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│  Onramp Routes  │ Offramp Routes  │  Onramp Service │   Offramp Service       │
│                 │                 │                 │                         │
│ • POST /collect │ • POST /payout  │ • USD Collection│ • Local Payout          │
│ • GET /fees     │ • GET /fees     │ • Provider mgmt │ • Provider mgmt         │
│ • GET /transactions│ • GET /transactions│ • Fallback logic│ • Fallback logic      │
│ • PUT /status   │ • PUT /status   │ • Fee calc      │ • Fee calc              │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              Service Layer                                      │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│  Quote Service  │  Order Service  │   Fee Engine    │ Exchange Rate Service   │
│                 │                 │                 │                         │
│ • Generate      │ • Orchestrate   │ • Base fees     │ • Real-time rates       │
│   quotes        │   exchange flow │ • Currency fees │ • Caching               │
│ • Validate      │ • Coordinate    │ • Country fees  │ • Fallback              │
│   quotes        │   onramp/offramp│ • Configurable  │ • 5min TTL              │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            Provider Layer                                       │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   Onramp        │   Onramp        │   Offramp       │   Offramp               │
│   Providers     │   Providers     │   Providers     │   Providers             │
│                 │                 │                 │                         │
│ • Stripe        │ • Circle        │ • Wise          │ • PayPal                │
│ • USD Collection│ • USD Collection│ • Local Payout  │ • Local Payout          │
│ • 95% success   │ • 97% success   │ • 98% success   │ • 95% success           │
│ • 2.9% + $0.30  │ • 2.5% + $0.25  │ • Variable fees │ • Variable fees         │
│ • Fee calc      │ • Fee calc      │ • Fee calc      │ • Fee calc              │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            External Dependencies                               │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   PostgreSQL    │  Exchange Rate  │   Logging       │    Environment          │
│                 │      API        │                 │                         │
│ • Persistence   │ • Real-time     │ • Winston       │ • Configuration         │
│ • Quotes        │   rates         │ • Structured    │ • Feature flags         │
│ • Orders        │ • Mock/Real     │ • JSON format   │ • Secrets management    │
│ • Onramp Txns   │ • 5min cache    │ • Error tracking│ • Development/Prod      │
│ • Offramp Txns  │                 │                 │                         │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
```

## 🏛️ Domain-Driven Design Architecture

This project follows Domain-Driven Design (DDD) principles with clean separation of concerns and domain boundaries.

### Directory Structure

```
src/
├── apps/                          # Application domains
│   ├── quotes/                    # Quote domain
│   │   ├── index.ts              # Domain exports
│   │   ├── service.ts            # Quote business logic
│   │   ├── repository.ts         # Quote data access
│   │   ├── routes.ts             # Quote API routes
│   │   └── types.ts              # Quote-specific types
│   ├── orders/                    # Order domain (orchestrator)
│   │   ├── index.ts              # Domain exports
│   │   ├── service.ts            # Order orchestration logic
│   │   ├── repository.ts         # Order data access
│   │   ├── routes.ts             # Order API routes
│   │   └── types.ts              # Order-specific types
│   ├── onramp/                    # Onramp domain (USD collection)
│   │   ├── index.ts              # Domain exports
│   │   ├── service.ts            # Onramp business logic
│   │   ├── repository.ts         # Onramp data access
│   │   ├── routes.ts             # Onramp API routes
│   │   ├── types.ts              # Onramp-specific types
│   │   └── providers/            # Onramp providers
│   │       ├── index.ts          # Provider exports
│   │       ├── stripe.ts         # Stripe provider
│   │       ├── circle.ts         # Circle provider
│   │       └── types.ts          # Provider types
│   ├── offramp/                   # Offramp domain (local payout)
│   │   ├── index.ts              # Domain exports
│   │   ├── service.ts            # Offramp business logic
│   │   ├── repository.ts         # Offramp data access
│   │   ├── routes.ts             # Offramp API routes
│   │   ├── types.ts              # Offramp-specific types
│   │   └── providers/            # Offramp providers
│   │       ├── index.ts          # Provider exports
│   │       ├── wise.ts           # Wise provider
│   │       ├── paypal.ts         # PayPal provider
│   │       └── types.ts          # Provider types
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
│   │   └── feeEngine.ts
│   ├── middleware/               # Express middleware
│   │   └── errorHandler.ts
│   ├── utils/                    # Utility functions
│   │   └── logger.ts
│   └── types/                    # Shared types
│       └── index.ts
└── index.ts                      # Application entry point
```

### Domain Principles

#### 1. Quote Domain (`src/apps/quotes/`)
- **Single Responsibility**: Handles all quote-related functionality
- **Encapsulation**: All quote logic contained within the domain
- **Dependencies**: Uses shared services but doesn't expose internal details

**Components:**
- `service.ts`: Core business logic for quote generation and validation
- `repository.ts`: Data access layer for quote persistence
- `routes.ts`: HTTP API endpoints for quote operations
- `types.ts`: Quote-specific type definitions

#### 2. Order Domain (`src/apps/orders/`)
- **Single Responsibility**: Orchestrates the complete exchange flow
- **Encapsulation**: All order orchestration logic contained within the domain
- **Dependencies**: Uses shared services, quote domain, and onramp/offramp services

**Components:**
- `service.ts`: Orchestration logic for complete exchange flow
- `repository.ts`: Data access layer for order persistence
- `routes.ts`: HTTP API endpoints for order operations
- `types.ts`: Order-specific type definitions

#### 3. Onramp Domain (`src/apps/onramp/`)
- **Single Responsibility**: Handles USD collection from customers
- **Encapsulation**: All onramp logic and provider management contained within the domain
- **Dependencies**: Uses shared services and manages onramp providers

**Components:**
- `service.ts`: Core business logic for USD collection and provider management
- `repository.ts`: Data access layer for onramp transaction persistence
- `routes.ts`: HTTP API endpoints for onramp operations
- `types.ts`: Onramp-specific type definitions
- `providers/`: Onramp provider implementations (Stripe, Circle)

#### 4. Offramp Domain (`src/apps/offramp/`)
- **Single Responsibility**: Handles local currency payout to recipients
- **Encapsulation**: All offramp logic and provider management contained within the domain
- **Dependencies**: Uses shared services and manages offramp providers

**Components:**
- `service.ts`: Core business logic for local currency payout and provider management
- `repository.ts`: Data access layer for offramp transaction persistence
- `routes.ts`: HTTP API endpoints for offramp operations
- `types.ts`: Offramp-specific type definitions
- `providers/`: Offramp provider implementations (Wise, PayPal)

#### 5. Health Domain (`src/apps/health/`)
- **Single Responsibility**: Handles system health monitoring
- **Simplicity**: Lightweight health check functionality

**Components:**
- `routes.ts`: Health check endpoints (/, /ready, /live)

#### 6. Shared Infrastructure (`src/shared/`)
- **Reusability**: Common functionality used across domains
- **Separation**: Infrastructure concerns separated from business logic

**Components:**
- `db/`: Database schema and connection management
- `services/`: Shared business services (fee engine, exchange rates)
- `middleware/`: Express middleware for cross-cutting concerns
- `utils/`: Utility functions and helpers
- `types/`: Common type definitions

## 🔄 Exchange Flow Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Client App    │───▶│  Exchange API   │───▶│  External APIs  │
│                 │    │                 │    │                 │
│ • Requests      │    │ • Generates     │    │ • Stripe/Circle │
│   quote         │    │   quotes        │    │ • Wise/PayPal   │
│ • Confirms      │    │ • Validates     │    │ • Exchange APIs │
│   order         │    │   orders        │    │                 │
│                 │    │ • Processes     │    │                 │
│                 │    │   payments      │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   PostgreSQL    │
                       │  (Persistence)  │
                       └─────────────────┘
```

## 📊 Data Flow Sequence

```
1. Quote Generation
   ┌─────────────────┐
   │ Client Request  │
   │ • sourceAmount  │
   │ • currency      │
   │ • country       │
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
2. Fee Calculation
   ┌─────────────────┐
   │ Fee Engine      │
   │ • Base fee      │
   │ • Currency fee  │
   │ • Country fee   │
   │ • Total calc    │
   └─────────────────┘
            │
            ▼
3. Exchange Rate
   ┌─────────────────┐
   │ Exchange Service│
   │ • Get rate      │
   │ • Cache result  │
   │ • Fallback      │
   └─────────────────┘
            │
            ▼
4. Quote Creation
   ┌─────────────────┐
   │ Quote Service   │
   │ • Create quote  │
   │ • Store in DB   │
   │ • Set expiry    │
   └─────────────────┘
            │
            ▼
5. Order Confirmation
   ┌─────────────────┐
   │ Client Request  │
   │ • quoteId       │
   │ • recipientInfo │
   └─────────────────┘
            │
            ▼
   ┌─────────────────┐
   │ Order Service   │
   │ • Validate quote│
   │ • Create order  │
   │ • Process payment│
   └─────────────────┘
            │
            ▼
6. Onramp Service Execution
   ┌─────────────────┐
   │ Onramp Service  │
   │ • Collect USD   │
   │ • Try Stripe    │
   │ • Fallback to   │
   │   Circle        │
   │ • Store txn     │
   └─────────────────┘
            │
            ▼
7. Offramp Service Execution
   ┌─────────────────┐
   │ Offramp Service │
   │ • Payout local  │
   │ • Try Wise      │
   │ • Fallback to   │
   │   PayPal        │
   │ • Store txn     │
   └─────────────────┘
            │
            ▼
8. Webhook Notification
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
- **Quote Routes**: Quote operations (`POST /quotes`, `GET /:id`, `GET /currencies`)
- **Order Routes**: Order operations (`POST /orders`, `GET /:id`)
- **Onramp Routes**: USD collection operations (`POST /collect`, `GET /fees`, `GET /transactions`)
- **Offramp Routes**: Local payout operations (`POST /payout`, `GET /fees`, `GET /transactions`)
- **Error Handler**: Global error management, request validation, response formatting

### **Service Layer**
- **Quote Service**: Quote generation, validation, and management
- **Order Service**: Exchange flow orchestration and coordination
- **Onramp Service**: USD collection, provider management, and transaction handling
- **Offramp Service**: Local currency payout, provider management, and transaction handling
- **Fee Engine**: Dynamic fee calculation with base, currency, and country-specific fees
- **Exchange Rate Service**: Currency conversion with real-time rates and caching

### **Provider Layer**
- **Onramp Providers**: USD collection (Stripe, Circle) with independent fee calculation
- **Offramp Providers**: Local currency payout (Wise, PayPal) with independent fee calculation
- **Fallback Strategy**: Automatic provider switching for reliability within each service

### **Infrastructure Layer**
- **PostgreSQL**: Persistent storage for quotes, orders, onramp transactions, and offramp transactions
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
│ • TypeScript    │ • CORS          │ • Drizzle ORM   │ • Biome (lint/format)   │
│ • ES2020        │ • Helmet        │ • Migrations    │ • Jest (testing)        │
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
│  Exchange API   │
│  (Single Node)  │
└─────────────────┘
         │
         ▼
┌─────────────────┐
│   PostgreSQL    │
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
│ PostgreSQL      │
│ (Multi-Instance)│
└─────────────────┘
```

## 📈 Performance Characteristics

- **Response Time**: < 200ms for quote creation, < 500ms for order processing
- **Throughput**: 1000+ TPS per instance
- **Database Queries**: Optimized with proper indexing
- **Exchange Rates**: 5-minute cache TTL
- **Provider Fallback**: < 2s per provider attempt
- **Webhook Delivery**: Async, non-blocking

## 🎯 DDD Benefits

### 1. **Clear Boundaries**
- Each domain has its own directory with all related components
- Easy to understand what belongs to each domain
- Reduced coupling between different business areas

### 2. **Maintainability**
- Changes to quote logic only affect the quote domain
- Changes to order logic only affect the order domain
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
└── types.ts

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
- **postgres**: PostgreSQL database for persistence

### Health Checks
- **PostgreSQL**: `pg_isready` every 5s
- **App**: HTTP health check every 30s

This architecture provides a robust, scalable foundation for cross-border exchanges with proper separation of concerns, error handling, and performance optimization while following Domain-Driven Design best practices.