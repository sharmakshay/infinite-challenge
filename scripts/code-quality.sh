#!/bin/bash

# Code Quality Script for Cross-Border Payment API

echo "🔍 Running code quality checks..."

# Check if Biome is installed
if ! command -v npx biome > /dev/null 2>&1; then
    echo "❌ Biome is not installed. Installing..."
    npm install
fi

echo "📝 Formatting code..."
npx biome format --write .

echo "🔍 Linting code..."
npx biome lint --write .

echo "✅ Running full check..."
npx biome check --write .

echo "🧪 Running tests..."
npm test

echo "🎉 Code quality checks completed!"