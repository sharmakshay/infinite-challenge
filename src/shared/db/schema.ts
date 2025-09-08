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
export const paymentStatusEnum = pgEnum('payment_status', [
  'pending',
  'processing',
  'completed',
  'failed',
  'cancelled',
]);

// Tables
export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  idempotencyKey: varchar('idempotency_key', { length: 255 }).notNull().unique(),
  status: paymentStatusEnum('status').notNull().default('pending'),
  amount: integer('amount').notNull(), // USD amount in cents
  destinationCurrency: varchar('destination_currency', { length: 3 }).notNull(),
  destinationAmount: integer('destination_amount').notNull(),
  exchangeRate: decimal('exchange_rate', { precision: 10, scale: 6 }).notNull(),
  estimatedDeliveryTime: varchar('estimated_delivery_time', { length: 100 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const feeBreakdowns = pgTable('fee_breakdowns', {
  id: uuid('id').primaryKey().defaultRandom(),
  paymentId: uuid('payment_id')
    .notNull()
    .references(() => payments.id, { onDelete: 'cascade' }),
  baseFee: integer('base_fee').notNull(),
  currencyConversionFee: integer('currency_conversion_fee').notNull(),
  destinationFee: integer('destination_fee').notNull(),
  totalFee: integer('total_fee').notNull(),
  totalFeePercentage: decimal('total_fee_percentage', { precision: 5, scale: 2 }).notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const recipientInfo = pgTable('recipient_info', {
  id: uuid('id').primaryKey().defaultRandom(),
  paymentId: uuid('payment_id')
    .notNull()
    .references(() => payments.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 50 }),
  address: jsonb('address'), // Store address as JSON
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const paymentMetadata = pgTable('payment_metadata', {
  id: uuid('id').primaryKey().defaultRandom(),
  paymentId: uuid('payment_id')
    .notNull()
    .references(() => payments.id, { onDelete: 'cascade' }),
  key: varchar('key', { length: 255 }).notNull(),
  value: text('value').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const webhookEvents = pgTable('webhook_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  paymentId: uuid('payment_id').references(() => payments.id, { onDelete: 'set null' }),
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
  paymentId: uuid('payment_id')
    .notNull()
    .references(() => payments.id, { onDelete: 'cascade' }),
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
  paymentId: uuid('payment_id')
    .notNull()
    .references(() => payments.id, { onDelete: 'cascade' }),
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
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type FeeBreakdown = typeof feeBreakdowns.$inferSelect;
export type NewFeeBreakdown = typeof feeBreakdowns.$inferInsert;
export type RecipientInfo = typeof recipientInfo.$inferSelect;
export type NewRecipientInfo = typeof recipientInfo.$inferInsert;
export type PaymentMetadata = typeof paymentMetadata.$inferSelect;
export type NewPaymentMetadata = typeof paymentMetadata.$inferInsert;
export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type NewWebhookEvent = typeof webhookEvents.$inferInsert;
export type OnrampTransaction = typeof onrampTransactions.$inferSelect;
export type NewOnrampTransaction = typeof onrampTransactions.$inferInsert;
export type OfframpTransaction = typeof offrampTransactions.$inferSelect;
export type NewOfframpTransaction = typeof offrampTransactions.$inferInsert;
