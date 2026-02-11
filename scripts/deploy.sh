#!/bin/bash

# Configuration
PROJECT_DIR="/home/user/whatsapp-integration" # Update this to your project path on the VPS

echo "🚀 Starting deployment..."

# Navigate to project directory
cd $PROJECT_DIR || { echo "❌ Directory not found"; exit 1; }

# Pull latest changes from Git
echo "📥 Pulling latest changes..."
git pull origin main

# Check if .env exists, if not create from example
if [ ! -f .env ]; then
    echo "⚠️ .env file not found. Creating from .env.example..."
    cp .env.example .env
    echo "❗ Please update the .env file with your credentials before proceeding."
    exit 1
fi

# Rebuild and restart containers
echo "🔄 Rebuilding and restarting Docker containers..."
docker compose up --build -d

echo "✅ Deployment finished successfully!"
echo "📡 Check logs with: docker compose logs -f"
