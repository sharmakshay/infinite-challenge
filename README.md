# Cross-Border Payment API

A comprehensive REST API that demonstrates USD → multi-currency payout flow with a sophisticated fee engine, idempotency handling, and webhook support.

## 🚀 Features

- **Payment Flow**: Accept USD payments and payout in user's chosen currency
- **Fee Engine**: Dynamic fee calculation based on amount and destination
- **Mock Integrations**:
  - Onramp: Stripe/Circle for USD collection
  - Offramp: Wise/PayPal for local currency payout
- **Idempotency**: Handle duplicate payment requests safely
- **Webhooks**: Async payment status updates
- **Exchange Rates**: Real-time currency conversion with caching
- **Validation**: Comprehensive request validation
- **Logging**: Structured logging with Winston
- **Security**: Rate limiting, CORS, and helmet protection
- **Code Quality**: Biome for linting and formatting

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Client App    │───▶│  Payment API    │───▶│  External APIs  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   Redis Cache   │
                       │  (Idempotency)  │
                       └─────────────────┘
```

### Payment Flow
1. **Request Validation** → Validate payment request
2. **Idempotency Check** → Check for duplicate requests
3. **Fee Calculation** → Calculate fees based on amount/destination
4. **Exchange Rate** → Get current exchange rate
5. **USD Collection** → Collect USD via onramp provider
6. **Local Payout** → Payout in local currency via offramp provider
7. **Status Updates** → Send webhook notifications

## 🛠️ Setup Instructions

### Prerequisites
- Node.js 18+
- Redis server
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

3. **Start Redis**
```bash
# macOS with Homebrew
brew install redis
brew services start redis

# Ubuntu/Debian
sudo apt-get install redis-server
sudo systemctl start redis

# Docker
docker run -d -p 6379:6379 redis:alpine
```

4. **Start the application**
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

### Endpoints

#### 1. Create Payment
```http
POST /payments
```

**Request Body:**
```json
{
  "idempotencyKey": "unique-key-123",
  "amount": 5000,
  "destinationCurrency": "EUR",
  "destinationCountry": "DE",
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
  },
  "metadata": {
    "orderId": "order-123",
    "customerId": "cust-456"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid-123",
    "status": "pending",
    "amount": 5000,
    "destinationCurrency": "EUR",
    "destinationAmount": 4250,
    "fees": {
      "baseFee": 25,
      "currencyConversionFee": 15,
      "destinationFee": 5,
      "totalFee": 45,
      "totalFeePercentage": 0.9
    },
    "exchangeRate": 0.85,
    "estimatedDeliveryTime": "1-2 business days",
    "createdAt": "2024-01-15T10:30:00Z",
    "updatedAt": "2024-01-15T10:30:00Z"
  }
}
```

#### 2. Get Fee Estimate
```http
POST /payments/estimate
```

**Request Body:**
```json
{
  "amount": 5000,
  "currency": "EUR",
  "country": "DE"
}
```

#### 3. Get Supported Currencies
```http
GET /payments/currencies/supported
```

#### 4. Get Payment Status
```http
GET /payments/{paymentId}
```

#### 5. Webhook Configuration
```http
GET /webhooks/config
```

#### 6. Test Webhook
```http
POST /webhooks/test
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
| `REDIS_URL` | Redis connection URL | redis://localhost:6379 |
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

## 🧪 Testing

### Manual Testing with curl

1. **Create a payment:**
```bash
curl -X POST http://localhost:3000/api/v1/payments \
  -H "Content-Type: application/json" \
  -d '{
    "idempotencyKey": "test-123",
    "amount": 5000,
    "destinationCurrency": "EUR",
    "destinationCountry": "DE",
    "recipientInfo": {
      "name": "Test User",
      "email": "test@example.com"
    }
  }'
```

2. **Get fee estimate:**
```bash
curl -X POST http://localhost:3000/api/v1/payments/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 5000,
    "currency": "EUR",
    "country": "DE"
  }'
```

3. **Test webhook:**
```bash
curl -X POST http://localhost:3000/api/v1/webhooks/test \
  -H "Content-Type: application/json" \
  -d '{
    "event_type": "payment.completed",
    "payload": {"id": "test-123"}
  }'
```

## 🚀 Production Scaling Approach

### 1. Infrastructure Scaling

**Database Layer:**
- Replace in-memory storage with PostgreSQL/MySQL
- Implement database sharding for high volume
- Use read replicas for payment status queries
- Implement connection pooling

**Caching Strategy:**
- Redis cluster for idempotency and session data
- CDN for static content
- Application-level caching for exchange rates

**Message Queue:**
- Implement RabbitMQ/Apache Kafka for async processing
- Separate queues for different payment stages
- Dead letter queues for failed payments
- Retry mechanisms with exponential backoff

### 2. Application Scaling

**Microservices Architecture:**
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Payment API    │    │  Fee Service    │    │ Exchange Rate   │
│   (Gateway)     │    │                 │    │    Service      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Onramp Service │    │ Offramp Service │    │ Notification    │
│                 │    │                 │    │    Service      │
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

1. **Input Validation**: All inputs are validated using Joi schemas
2. **Rate Limiting**: Implemented to prevent abuse
3. **CORS**: Configured for cross-origin requests
4. **Helmet**: Security headers for Express
5. **Idempotency**: Prevents duplicate payments
6. **Webhook Signatures**: Verify webhook authenticity

## 📝 Development Notes

### Code Structure
```
src/
├── index.ts              # Application entry point
├── types/                # TypeScript interfaces
├── services/             # Business logic
│   ├── paymentService.ts
│   ├── feeEngine.ts
│   ├── exchangeRateService.ts
│   └── idempotencyService.ts
├── providers/            # External service integrations
│   └── mockProviders.ts
├── routes/               # API routes
│   ├── paymentRoutes.ts
│   ├── webhookRoutes.ts
│   └── healthRoutes.ts
├── middleware/           # Express middleware
│   └── errorHandler.ts
└── utils/                # Utility functions
    └── logger.ts
```

### Development Tools
- **Biome**: Fast linting and formatting
- **TypeScript**: Type-safe development
- **Jest**: Unit testing framework
- **Docker**: Containerization

### Key Design Decisions

1. **Idempotency**: Uses Redis for idempotency key storage
2. **Provider Abstraction**: Interface-based design for easy provider switching
3. **Async Processing**: Non-blocking payment processing with webhooks
4. **Fee Engine**: Configurable fee calculation based on multiple factors
5. **Error Handling**: Comprehensive error handling with proper HTTP status codes
6. **Code Quality**: Biome for consistent code formatting and linting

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
