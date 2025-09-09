CREATE TYPE "public"."exchange_order_status" AS ENUM('quote_pending', 'quote_expired', 'processing', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."fee_type" AS ENUM('internal', 'onramp', 'offramp');--> statement-breakpoint
CREATE TYPE "public"."quote_status" AS ENUM('active', 'expired', 'confirmed', 'cancelled');--> statement-breakpoint
CREATE TABLE "exchange_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" varchar(255) NOT NULL,
	"quote_id" uuid NOT NULL,
	"status" "exchange_order_status" DEFAULT 'processing' NOT NULL,
	"final_destination_amount" integer NOT NULL,
	"executed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_orders_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE TABLE "exchange_quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"quote_id" varchar(255) NOT NULL,
	"status" "quote_status" DEFAULT 'active' NOT NULL,
	"source_amount" integer NOT NULL,
	"destination_currency" varchar(3) NOT NULL,
	"destination_country" varchar(2) NOT NULL,
	"exchange_rate" numeric(10, 6) NOT NULL,
	"destination_amount" integer NOT NULL,
	"estimated_delivery_time" varchar(100),
	"net_usd_amount" integer NOT NULL,
	"net_destination_amount" integer NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_quotes_quote_id_unique" UNIQUE("quote_id")
);
--> statement-breakpoint
CREATE TABLE "fee_breakdowns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exchange_quote_id" uuid NOT NULL,
	"fee_type" "fee_type" NOT NULL,
	"fee_name" varchar(50) NOT NULL,
	"amount" integer NOT NULL,
	"currency" varchar(3) NOT NULL,
	"provider" varchar(50),
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offramp_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exchange_order_id" uuid NOT NULL,
	"provider" varchar(100) NOT NULL,
	"transaction_id" varchar(255) NOT NULL,
	"status" varchar(50) NOT NULL,
	"amount" integer NOT NULL,
	"currency" varchar(3) NOT NULL,
	"estimated_delivery_time" varchar(100),
	"fees" integer,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onramp_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exchange_order_id" uuid NOT NULL,
	"provider" varchar(100) NOT NULL,
	"transaction_id" varchar(255) NOT NULL,
	"status" varchar(50) NOT NULL,
	"amount" integer NOT NULL,
	"fees" integer,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipient_info" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exchange_order_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"phone" varchar(50),
	"address" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exchange_order_id" uuid,
	"type" varchar(100) NOT NULL,
	"data" jsonb NOT NULL,
	"signature" varchar(500),
	"delivered" timestamp,
	"failed" timestamp,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exchange_orders" ADD CONSTRAINT "exchange_orders_quote_id_exchange_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."exchange_quotes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_breakdowns" ADD CONSTRAINT "fee_breakdowns_exchange_quote_id_exchange_quotes_id_fk" FOREIGN KEY ("exchange_quote_id") REFERENCES "public"."exchange_quotes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offramp_transactions" ADD CONSTRAINT "offramp_transactions_exchange_order_id_exchange_orders_id_fk" FOREIGN KEY ("exchange_order_id") REFERENCES "public"."exchange_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onramp_transactions" ADD CONSTRAINT "onramp_transactions_exchange_order_id_exchange_orders_id_fk" FOREIGN KEY ("exchange_order_id") REFERENCES "public"."exchange_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipient_info" ADD CONSTRAINT "recipient_info_exchange_order_id_exchange_orders_id_fk" FOREIGN KEY ("exchange_order_id") REFERENCES "public"."exchange_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_events" ADD CONSTRAINT "webhook_events_exchange_order_id_exchange_orders_id_fk" FOREIGN KEY ("exchange_order_id") REFERENCES "public"."exchange_orders"("id") ON DELETE set null ON UPDATE no action;