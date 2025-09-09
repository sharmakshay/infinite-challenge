# Cross-Border Exchange API

A comprehensive REST API that demonstrates USD → stablecoin → multi-currency exchange flow with quote generation, order management, sophisticated fee engine, stablecoin conversion, and webhook support.

## 🚀 Features

- **Quote System**: Generate exchange quotes with real-time rates and fees
- **Order Management**: Convert quotes to orders with recipient information
- **Idempotency**: Duplicate order prevention with idempotency keys
- **Stablecoin Conversion**: Automatic USD → stablecoin → local currency conversion
- **Fee Engine**: Dynamic fee calculation based on amount and destination
- **Display Formatting**: Human-readable amounts and fees for all currencies
- **Provider Attribution**: Clear provider information for all fees
- **Onramp Service**: Dedicated service for USD collection via Stripe/Circle
- **Offramp Service**: Dedicated service for local currency payout via Wise/PayPal
- **Provider Management**: Independent provider management with fallback strategies
- **Exchange Rates**: Real-time currency conversion with caching
- **Stablecoin Support**: USDC, USDT, and DAI stablecoin conversion
- **Webhooks**: Async order status updates
- **Validation**: Comprehensive request validation with minimum amounts
- **Logging**: Structured logging with Winston
- **Security**: Rate limiting, CORS, helmet protection, and idempotency
- **Code Quality**: Biome for linting and formatting

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Client App    │───▶│  Exchange API   │───▶│  External APIs  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   PostgreSQL    │
                       │  (Persistence)  │
                       └─────────────────┘
```

### Exchange Flow
1. **Quote Generation** → Create exchange quote with rates and fees
2. **Stablecoin Conversion** → Convert USD to stablecoin (USDC by default)
3. **Currency Conversion** → Convert stablecoin to destination currency
4. **Quote Validation** → Validate quote before order creation
5. **Order Confirmation** → Convert quote to order with recipient info
6. **Fee Calculation** → Calculate fees including stablecoin conversion costs
7. **USD Collection** → Collect USD via onramp provider
8. **Stablecoin Conversion** → Convert USD to stablecoin for stability
9. **Local Payout** → Convert stablecoin to local currency and payout
10. **Status Updates** → Send webhook notifications

## 🛠️ Setup Instructions

### Prerequisites
- Node.js 18+
- PostgreSQL 12+
- npm or yarn

### Installation

1. **Clone and install dependencies**
```bash
git clone <repository-url>
cd cross-border-payment-api
npm install
```

2. **Environment setup**
```bash
cp env.example .env
# Edit .env with your configuration
```

3. **Start PostgreSQL**
```bash
# macOS with Homebrew
brew install postgresql
brew services start postgresql

# Ubuntu/Debian
sudo apt-get install postgresql postgresql-contrib
sudo systemctl start postgresql

# Docker
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=password postgres:15
```

4. **Run database migrations**
```bash
# Generate and run migrations
npm run db:generate
npm run db:migrate
```

5. **Start the application**
```bash
# Development
npm run dev

# Production
npm run build
npm start
```

The API will be available at `http://localhost:3000`

## 📚 API Documentation

### Base URL
```
http://localhost:3000/api/v1
```

### Authentication
Currently, the API doesn't require authentication for demo purposes. In production, implement JWT or API key authentication.

### Idempotency
The API supports idempotency to prevent duplicate operations:
- **Order Creation**: Submitting the same quote multiple times returns the existing order
- **Idempotency Keys**: Optional client-provided keys for additional duplicate prevention
- **Database Constraints**: Unique constraints prevent duplicate orders at the database level

### Endpoints

#### Quote Management
```http
POST /quotes                    # Create exchange quote
GET /quotes/{quoteId}           # Get quote details
GET /quotes/currencies/supported # Get supported currencies
```

#### Order Management
```http
POST /orders                    # Confirm exchange order
GET /orders/{orderId}           # Get order status
```

#### Onramp Service (USD Collection)
```http
POST /onramp/collect            # Collect USD from customer
GET /onramp/fees/estimate       # Get fee estimate
GET /onramp/transactions/{orderId} # Get onramp transactions
PUT /onramp/transactions/{transactionId}/status # Update transaction status
```

#### Offramp Service (Local Payout)
```http
POST /offramp/payout            # Payout to local currency (with stablecoin conversion)
GET /offramp/fees/estimate      # Get fee estimate
GET /offramp/transactions/{orderId} # Get offramp transactions
PUT /offramp/transactions/{transactionId}/status # Update transaction status
POST /offramp/stablecoin/convert # Get stablecoin conversion estimate
GET /offramp/stablecoin/supported # Get supported stablecoins
```

#### 1. Create Quote
```http
POST /quotes
```

**Request Body:**
```json
{
  "sourceAmount": 5000,
  "destinationCurrency": "EUR",
  "destinationCountry": "DE"
}
```

**Response:**
```json
{
  "quoteId": "quote-123",
  "status": "active",
  "sourceAmount": 5000,
  "destinationCurrency": "EUR",
  "destinationAmount": 4250,
  "exchangeRate": 0.85,
  "fees": {
    "internal": {
      "total": 40,
      "fees": [
        {
          "name": "base_fee",
          "amount": 25,
          "description": "Platform base fee",
          "provider": "platform"
        },
        {
          "name": "currency_conversion_fee",
          "amount": 15,
          "description": "Currency conversion fee",
          "provider": "platform"
        }
      ]
    },
    "onramp": {
      "total": 0,
      "fees": []
    },
    "offramp": {
      "total": 5,
      "fees": [
        {
          "name": "destination_fee",
          "amount": 5,
          "provider": "platform"
        }
      ]
    },
    "total": 45,
    "totalPercentage": 0
  },
  "display": {
    "sourceAmount": "50.00 USD",
    "destinationAmount": "42.50 EUR",
    "exchangeRate": "0.85 EUR per USD",
    "fees": {
      "internal": {
        "total": "$0.40 USD",
        "fees": [
          {
            "name": "base_fee",
            "amount": "$0.25 USD",
            "description": "Platform base fee",
            "provider": "platform"
          },
          {
            "name": "currency_conversion_fee",
            "amount": "$0.15 USD",
            "description": "Currency conversion fee",
            "provider": "platform"
          }
        ]
      },
      "onramp": {
        "total": "$0.00 USD",
        "fees": []
      },
      "offramp": {
        "total": "€0.05 EUR",
        "fees": [
          {
            "name": "destination_fee",
            "amount": "€0.05 EUR",
            "provider": "platform"
          }
        ]
      },
      "total": "$0.45 USD"
    }
  },
  "estimatedDeliveryTime": "1-2 business days",
  "expiresAt": "2024-01-15T10:35:00Z",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

#### 2. Confirm Order
```http
POST /orders
```

**Request Body:**
```json
{
  "quoteId": "quote-123",
  "idempotencyKey": "unique-key-123",
  "recipientInfo": {
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "+1234567890",
    "address": {
      "street": "123 Main St",
      "city": "Berlin",
      "state": "Berlin",
      "postalCode": "10115",
      "country": "DE"
    }
  }
}
```

#### 3. Get Quote Details
```http
GET /quotes/{quoteId}
```

#### 4. Get Order Status
```http
GET /orders/{orderId}
```

#### 5. Get Supported Currencies
```http
GET /quotes/currencies/supported
```

### Health Checks
```http
GET /health
GET /health/ready
```

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3000 |
| `NODE_ENV` | Environment | development |
| `DATABASE_URL` | PostgreSQL connection URL | postgresql://localhost:5432/exchange_api |
| `BASE_FEE_PERCENTAGE` | Base fee percentage | 0.5 |
| `MIN_FEE_USD` | Minimum fee in USD | 1.00 |
| `MAX_FEE_USD` | Maximum fee in USD | 50.00 |
| `WEBHOOK_SECRET` | Webhook signature secret | - |
| `LOG_LEVEL` | Logging level | info |

### Supported Currencies
- EUR (Euro)
- GBP (British Pound)
- CAD (Canadian Dollar)
- AUD (Australian Dollar)
- JPY (Japanese Yen)
- INR (Indian Rupee)
- MXN (Mexican Peso)
- BRL (Brazilian Real)
- CNY (Chinese Yuan)
- RUB (Russian Ruble)
- NGN (Nigerian Naira)

### Supported Stablecoins
- USDC (USD Coin) - Default stablecoin
- USDT (Tether)
- DAI (Dai Stablecoin)

## 🧪 Testing

### Manual Testing with curl

1. **Create a quote:**
```bash
curl -X POST http://localhost:3000/api/v1/quotes \
  -H "Content-Type: application/json" \
  -d '{
    "sourceAmount": 5000,
    "destinationCurrency": "EUR",
    "destinationCountry": "DE"
  }'
```

**Note:** Minimum source amount is $20.00 (2000 cents)

2. **Confirm an order:**
```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{
    "quoteId": "quote-123",
    "idempotencyKey": "unique-key-123",
    "recipientInfo": {
      "name": "Test User",
      "email": "test@example.com"
    }
  }'
```

**Note:** The `idempotencyKey` is optional but recommended for duplicate prevention

3. **Get quote details:**
```bash
curl -X GET http://localhost:3000/api/v1/quotes/quote-123
```

4. **Get onramp fee estimate:**
```bash
curl -X GET "http://localhost:3000/api/v1/onramp/fees/estimate?amount=5000"
```

5. **Get offramp fee estimate:**
```bash
curl -X GET "http://localhost:3000/api/v1/offramp/fees/estimate?amount=4250&currency=EUR"
```

6. **Get onramp transactions for an order:**
```bash
curl -X GET http://localhost:3000/api/v1/onramp/transactions/order-123
```

7. **Get offramp transactions for an order:**
```bash
curl -X GET http://localhost:3000/api/v1/offramp/transactions/order-123
```

8. **Get stablecoin conversion estimate:**
```bash
curl -X POST http://localhost:3000/api/v1/offramp/stablecoin/convert \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 5000,
    "stablecoin": "USDC"
  }'
```

9. **Get supported stablecoins:**
```bash
curl -X GET http://localhost:3000/api/v1/offramp/stablecoin/supported
```

## 🚀 Production Scaling Approach

### 1. Infrastructure Scaling

**Database Layer:**
- PostgreSQL with connection pooling
- Implement database sharding for high volume
- Use read replicas for quote and order queries
- Implement connection pooling

**Caching Strategy:**
- Application-level caching for exchange rates
- CDN for static content
- Database query result caching

**Message Queue:**
- Implement RabbitMQ/Apache Kafka for async processing
- Separate queues for different exchange stages
- Dead letter queues for failed orders
- Retry mechanisms with exponential backoff

### 2. Application Scaling

**Microservices Architecture:**
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Exchange API   │    │  Quote Service  │    │ Exchange Rate   │
│   (Gateway)     │    │                 │    │    Service      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Order Service  │    │  Onramp Service │    │ Offramp Service │
│   (Orchestrator)│    │ (USD Collection)│    │ (Local Payout)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   PostgreSQL    │    │ Stripe/Circle   │    │ Wise/PayPal     │
│   (Persistence) │    │   Providers     │    │   Providers     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

**Load Balancing:**
- Use nginx/HAProxy for load balancing
- Implement health checks
- Auto-scaling based on CPU/memory metrics

### 3. Security & Compliance

**Authentication & Authorization:**
- JWT tokens with short expiry
- API key management
- Role-based access control
- OAuth 2.0 integration

**Data Protection:**
- Encrypt sensitive data at rest
- TLS 1.3 for data in transit
- PCI DSS compliance for payment data
- GDPR compliance for EU users

**Fraud Prevention:**
- Implement fraud detection algorithms
- Rate limiting per user/IP
- Transaction monitoring
- Suspicious activity alerts

### 4. Monitoring & Observability

**Logging:**
- Structured logging with correlation IDs
- Centralized log aggregation (ELK stack)
- Log retention policies

**Metrics:**
- Prometheus for metrics collection
- Grafana for visualization
- Custom business metrics (success rate, fees, etc.)

**Tracing:**
- Distributed tracing with Jaeger
- Performance monitoring
- Error tracking with Sentry

### 5. High Availability

**Multi-Region Deployment:**
- Deploy across multiple AWS regions
- Route traffic based on latency
- Cross-region data replication

**Disaster Recovery:**
- Automated backups
- Point-in-time recovery
- Failover procedures
- Business continuity planning

### 6. Performance Optimization

**Database Optimization:**
- Index optimization
- Query optimization
- Connection pooling
- Read/write splitting

**Application Optimization:**
- Code profiling and optimization
- Memory leak detection
- Garbage collection tuning
- Async processing optimization

## 🔒 Security Considerations

1. **Input Validation**: All inputs are validated using Joi schemas with minimum amounts
2. **Rate Limiting**: Implemented to prevent abuse
3. **CORS**: Configured for cross-origin requests
4. **Helmet**: Security headers for Express
5. **Idempotency**: Prevents duplicate orders and payments with database constraints
6. **Webhook Signatures**: Verify webhook authenticity
7. **Exchange Validation**: Prevents unviable exchanges with negative amounts

## 📝 Development Notes

### Code Structure
```
src/
├── index.ts              # Application entry point
├── apps/                 # Domain-driven design structure
│   ├── quotes/           # Quote domain
│   │   ├── index.ts
│   │   ├── service.ts
│   │   ├── repository.ts
│   │   ├── routes.ts
│   │   └── types.ts
│   ├── orders/           # Order domain (orchestrator)
│   │   ├── index.ts
│   │   ├── service.ts
│   │   ├── repository.ts
│   │   ├── routes.ts
│   │   └── types.ts
│   ├── onramp/           # Onramp domain (USD collection)
│   │   ├── index.ts
│   │   ├── service.ts
│   │   ├── repository.ts
│   │   ├── routes.ts
│   │   ├── types.ts
│   │   └── providers/
│   │       ├── index.ts
│   │       ├── stripe.ts
│   │       ├── circle.ts
│   │       └── types.ts
│   ├── offramp/          # Offramp domain (local payout)
│   │   ├── index.ts
│   │   ├── service.ts
│   │   ├── repository.ts
│   │   ├── routes.ts
│   │   ├── types.ts
│   │   └── providers/
│   │       ├── index.ts
│   │       ├── wise.ts
│   │       ├── paypal.ts
│   │       └── types.ts
│   ├── health/           # Health check domain
│   │   ├── index.ts
│   │   └── routes.ts
│   └── index.ts          # All apps exports
├── shared/               # Shared infrastructure
│   ├── db/               # Database layer
│   │   ├── schema.ts
│   │   └── connection.ts
│   ├── services/         # Shared services
│   │   ├── exchangeRateService.ts
│   │   ├── feeEngine.ts
│   │   └── stablecoinService.ts
│   ├── middleware/       # Express middleware
│   │   └── errorHandler.ts
│   ├── types/            # Shared types
│   │   └── index.ts
│   └── utils/            # Utility functions
│       └── logger.ts
└── index.ts              # Application entry point
```

### Development Tools
- **Biome**: Fast linting and formatting
- **TypeScript**: Type-safe development
- **Jest**: Unit testing framework
- **Docker**: Containerization

### Key Design Decisions

1. **Domain-Driven Design**: Clean separation of concerns with quotes, orders, onramp, offramp, and health domains
2. **Microservices Architecture**: Independent onramp/offramp services for better scalability and maintainability
3. **Provider Abstraction**: Interface-based design for easy provider switching within each domain
4. **Stablecoin Conversion**: Automatic USD → stablecoin → local currency conversion for stability
5. **Service Orchestration**: Order service orchestrates onramp/offramp services for complete exchange flow
6. **Async Processing**: Non-blocking order processing with webhooks
7. **Fee Engine**: Configurable fee calculation based on multiple factors including stablecoin costs
8. **Display Formatting**: Human-readable amounts and fees for better user experience
9. **Idempotency**: Duplicate prevention with database constraints and client-side keys
10. **Database Persistence**: PostgreSQL with Drizzle ORM for reliable data storage
11. **Error Handling**: Comprehensive error handling with proper HTTP status codes
12. **Code Quality**: Biome for consistent code formatting and linting

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For questions or issues, please open a GitHub issue or contact the development team.
