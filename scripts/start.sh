#!/bin/bash

# Cross-Border Payment API - Quick Start Script

echo "🚀 Starting Cross-Border Payment API..."

# Check if Redis is running
if ! redis-cli ping > /dev/null 2>&1; then
    echo "⚠️  Redis is not running. Starting Redis..."

    # Try to start Redis based on OS
    if command -v brew > /dev/null 2>&1; then
        # macOS with Homebrew
        brew services start redis
    elif command -v systemctl > /dev/null 2>&1; then
        # Linux with systemd
        sudo systemctl start redis
    else
        echo "❌ Redis is not running and we couldn't start it automatically."
        echo "Please start Redis manually:"
        echo "  - macOS: brew services start redis"
        echo "  - Linux: sudo systemctl start redis"
        echo "  - Docker: docker run -d -p 6379:6379 redis:alpine"
        exit 1
    fi

    # Wait for Redis to be ready
    echo "⏳ Waiting for Redis to be ready..."
    sleep 3
fi

# Check if .env file exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp env.example .env
    echo "✅ .env file created. You may want to customize it."
fi

# Install dependencies if node_modules doesn't exist
if [ ! -d node_modules ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Start the application
echo "🎯 Starting the API server..."
npm run dev