#!/bin/bash

# Database migration script
# This script generates and runs database migrations

set -e

echo "🚀 Starting database migration process..."

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
    echo "❌ Error: DATABASE_URL environment variable is not set"
    echo "Please set DATABASE_URL in your .env file or environment"
    exit 1
fi

# Generate migrations
echo "📝 Generating database migrations..."
npm run db:generate

# Run migrations
echo "🔄 Running database migrations..."
npm run db:migrate

echo "✅ Database migration completed successfully!"
