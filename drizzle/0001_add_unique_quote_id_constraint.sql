-- Add unique constraint on quote_id to prevent duplicate orders
ALTER TABLE "exchange_orders"
ADD CONSTRAINT "unique_quote_id" UNIQUE ("quote_id");