import {
  decimal,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// Enums
export const exchangeOrderStatusEnum = pgEnum('exchange_order_status', [
  'quote_pending', // Quote created, waiting for user confirmation
  'quote_expired', // Quote expired before confirmation
  'processing', // User confirmed, executing exchange
  'completed', // Exchange completed successfully
  'failed', // Exchange failed
  'cancelled', // User cancelled before confirmation
]);

export const quoteStatusEnum = pgEnum('quote_status', [
  'active', // Quote is valid and can be confirmed
  'expired', // Quote has expired
  'confirmed', // Quote was confirmed and converted to order
  'cancelled', // Quote was cancelled
]);

// Tables
export const exchangeQuotes = pgTable('exchange_quotes', {
  id: uuid('id').primaryKey().defaultRandom(),
  quoteId: varchar('quote_id', { length: 255 }).notNull().unique(), // User-facing quote ID
  status: quoteStatusEnum('status').notNull().default('active'),
  // User input
  sourceAmount: integer('source_amount').notNull(), // USD amount in cents
  destinationCurrency: varchar('destination_currency', { length: 3 }).notNull(),
  destinationCountry: varchar('destination_country', { length: 2 }).notNull(),
  // Quote details
  exchangeRate: decimal('exchange_rate', { precision: 10, scale: 6 }).notNull(),
  destinationAmount: integer('destination_amount').notNull(), // Amount recipient will receive
  estimatedDeliveryTime: varchar('estimated_delivery_time', { length: 100 }),
  // Calculated amounts for easy access
  netUsdAmount: integer('net_usd_amount').notNull(), // USD amount after internal fees
  netDestinationAmount: integer('net_destination_amount').notNull(), // Destination amount before offramp fees
  // Quote validity
  expiresAt: timestamp('expires_at').notNull(), // Quote expiration time
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const exchangeOrders = pgTable('exchange_orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: varchar('order_id', { length: 255 }).notNull().unique(), // User-facing order ID
  quoteId: uuid('quote_id')
    .notNull()
    .references(() => exchangeQuotes.id, { onDelete: 'cascade' }),
  status: exchangeOrderStatusEnum('status').notNull().default('processing'),
  // Final amounts after execution
  finalDestinationAmount: integer('final_destination_amount').notNull(), // Final amount sent to recipient
  // Execution tracking
  executedAt: timestamp('executed_at'), // When the exchange was actually executed
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Fee types enum
export const feeTypeEnum = pgEnum('fee_type', ['internal', 'onramp', 'offramp']);

export const feeBreakdowns = pgTable('fee_breakdowns', {
  id: uuid('id').primaryKey().defaultRandom(),
  exchangeQuoteId: uuid('exchange_quote_id')
    .notNull()
    .references(() => exchangeQuotes.id, { onDelete: 'cascade' }),
  feeType: feeTypeEnum('fee_type').notNull(), // 'internal', 'onramp', 'offramp'
  feeName: varchar('fee_name', { length: 50 }).notNull(), // 'base_fee', 'currency_conversion', 'stripe_fee', etc.
  amount: integer('amount').notNull(), // Fee amount in cents
  currency: varchar('currency', { length: 3 }).notNull(), // 'USD' or destination currency
  provider: varchar('provider', { length: 50 }), // Provider name (for onramp/offramp)
  description: text('description'), // Human readable description
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const recipientInfo = pgTable('recipient_info', {
  id: uuid('id').primaryKey().defaultRandom(),
  exchangeOrderId: uuid('exchange_order_id')
    .notNull()
    .references(() => exchangeOrders.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 50 }),
  address: jsonb('address'), // Store address as JSON
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const webhookEvents = pgTable('webhook_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  exchangeOrderId: uuid('exchange_order_id').references(() => exchangeOrders.id, {
    onDelete: 'set null',
  }),
  type: varchar('type', { length: 100 }).notNull(),
  data: jsonb('data').notNull(),
  signature: varchar('signature', { length: 500 }),
  delivered: timestamp('delivered'),
  failed: timestamp('failed'),
  retryCount: integer('retry_count').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const onrampTransactions = pgTable('onramp_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  exchangeOrderId: uuid('exchange_order_id')
    .notNull()
    .references(() => exchangeOrders.id, { onDelete: 'cascade' }),
  provider: varchar('provider', { length: 100 }).notNull(),
  transactionId: varchar('transaction_id', { length: 255 }).notNull(),
  status: varchar('status', { length: 50 }).notNull(),
  amount: integer('amount').notNull(),
  fees: integer('fees'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const offrampTransactions = pgTable('offramp_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  exchangeOrderId: uuid('exchange_order_id')
    .notNull()
    .references(() => exchangeOrders.id, { onDelete: 'cascade' }),
  provider: varchar('provider', { length: 100 }).notNull(),
  transactionId: varchar('transaction_id', { length: 255 }).notNull(),
  status: varchar('status', { length: 50 }).notNull(),
  amount: integer('amount').notNull(),
  currency: varchar('currency', { length: 3 }).notNull(),
  estimatedDeliveryTime: varchar('estimated_delivery_time', { length: 100 }),
  fees: integer('fees'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Type exports for TypeScript
export type ExchangeQuote = typeof exchangeQuotes.$inferSelect;
export type NewExchangeQuote = typeof exchangeQuotes.$inferInsert;
export type ExchangeOrder = typeof exchangeOrders.$inferSelect;
export type NewExchangeOrder = typeof exchangeOrders.$inferInsert;
export type FeeBreakdown = typeof feeBreakdowns.$inferSelect;
export type NewFeeBreakdown = typeof feeBreakdowns.$inferInsert;
export type FeeType = 'internal' | 'onramp' | 'offramp';
export type QuoteStatus = 'active' | 'expired' | 'confirmed' | 'cancelled';
export type ExchangeOrderStatus =
  | 'quote_pending'
  | 'quote_expired'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';
export type RecipientInfo = typeof recipientInfo.$inferSelect;
export type NewRecipientInfo = typeof recipientInfo.$inferInsert;
export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type NewWebhookEvent = typeof webhookEvents.$inferInsert;
export type OnrampTransaction = typeof onrampTransactions.$inferSelect;
export type NewOnrampTransaction = typeof onrampTransactions.$inferInsert;
export type OfframpTransaction = typeof offrampTransactions.$inferSelect;
export type NewOfframpTransaction = typeof offrampTransactions.$inferInsert;
