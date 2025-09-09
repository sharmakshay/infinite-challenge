# Database Setup Guide

This guide explains how to set up the PostgreSQL database for the Cross-Border Exchange API using Drizzle ORM.

## Prerequisites

- PostgreSQL 12+ installed and running
- Node.js 18+ installed
- npm or yarn package manager

## Database Schema

The application uses the following main tables:

- **exchange_quotes**: Quote information and rates
- **exchange_orders**: Order information and status
- **fee_breakdowns**: Detailed fee calculations
- **recipient_info**: Recipient details and address
- **webhook_events**: Webhook delivery tracking
- **onramp_transactions**: USD collection transactions (Stripe/Circle)
- **offramp_transactions**: Local currency payout transactions (Wise/PayPal)

## Setup Steps

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Configuration

Create a `.env` file based on `env.example`:

```bash
cp env.example .env
```

Update the `DATABASE_URL` in your `.env` file:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/exchange_api
```

### 3. Create Database

Create a PostgreSQL database:

```sql
CREATE DATABASE exchange_api;
```

### 4. Run Migrations

Generate and run database migrations:

```bash
# Generate migration files
npm run db:generate

# Run migrations
npm run db:migrate

# Or use the migration script
./scripts/migrate.sh
```

### 5. Verify Setup

Start the application to verify database connection:

```bash
npm run dev
```

You should see:
```
🗄️  Database connected successfully
```

## Database Management

### Available Scripts

- `npm run db:generate` - Generate migration files from schema changes
- `npm run db:migrate` - Run pending migrations
- `npm run db:push` - Push schema changes directly to database (development only)
- `npm run db:studio` - Open Drizzle Studio for database management

### Schema Changes

When modifying the database schema:

1. Update `src/db/schema.ts`
2. Run `npm run db:generate` to create migration files
3. Review the generated migration files in `drizzle/` directory
4. Run `npm run db:migrate` to apply changes

### Database Studio

Access Drizzle Studio for visual database management:

```bash
npm run db:studio
```

This opens a web interface at `http://localhost:4983` where you can:
- View table data
- Run queries
- Manage records
- Monitor database performance

## Production Considerations

### Connection Pooling

The database connection is configured with:
- Maximum 20 connections
- 20-second idle timeout
- 10-second connection timeout
- SSL enabled in production

### Backup Strategy

For production deployments:

1. Set up regular database backups
2. Configure point-in-time recovery
3. Test backup restoration procedures
4. Monitor database performance and disk usage

### Environment Variables

Required production environment variables:

```env
DATABASE_URL=postgresql://user:password@host:port/database?sslmode=require
NODE_ENV=production
```

## Troubleshooting

### Connection Issues

1. Verify PostgreSQL is running: `pg_ctl status`
2. Check connection string format
3. Ensure database exists
4. Verify user permissions

### Migration Issues

1. Check migration files in `drizzle/` directory
2. Verify database permissions
3. Review error logs for specific issues
4. Consider rolling back if needed

### Performance Issues

1. Monitor connection pool usage
2. Check query performance
3. Review database indexes
4. Consider read replicas for heavy read workloads

## Schema Overview

### Exchange Quotes Table
- Stores quote information and rates
- Tracks quote status and expiration
- Links to fee breakdowns

### Exchange Orders Table
- Stores order information and status
- Links to quotes and recipient info
- Tracks execution details

### Fee Breakdowns
- Detailed fee calculations
- Separate table for normalization
- Links to quotes via foreign key

### Transaction Tables

#### Onramp Transactions
- Tracks USD collection via Stripe/Circle providers
- Stores provider-specific transaction IDs and fees
- Links to exchange orders via foreign key
- Enables detailed onramp transaction history

#### Offramp Transactions
- Tracks local currency payout via Wise/PayPal providers
- Stores provider-specific transaction IDs and fees
- Links to exchange orders via foreign key
- Enables detailed offramp transaction history

### Webhook Events
- Tracks webhook delivery
- Enables retry logic
- Audit trail for notifications

This setup provides a robust foundation for exchange processing with full audit trails and detailed transaction tracking.
