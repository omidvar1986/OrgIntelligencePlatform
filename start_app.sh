#!/bin/bash

# Function to check if Docker is running
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        echo "Error: Docker is not running."
        echo "Please start Docker Desktop and try again."
        exit 1
    fi
}

echo "---------------------------------------------"
echo "   Org Intelligence Platform - Startup Script"
echo "---------------------------------------------"

# 1. Check Docker Status
echo "[1/4] Checking Docker status..."
check_docker
echo "✓ Docker is running."

# 2. Stop Existing Containers
echo "[2/4] Stopping existing containers..."
if docker-compose ps | grep "Up" > /dev/null 2>&1; then
    echo "Stopping currently running containers..."
    docker-compose down
else
    echo "No containers running."
fi

# 3. Start Containers
echo "[3/4] Starting application..."
docker-compose up -d --build

# 4. Wait for services to be ready (Basic wait)
echo "[4/4] Waiting for services to initialize..."
echo "Waiting 10 seconds..."
sleep 10

echo ""
echo "---------------------------------------------"
echo "🚀 Application Started Successfully!"
echo "---------------------------------------------"
echo ""
echo "You can access the services at the following URLs:"
echo ""
echo "📱 Frontend Dashboard:   http://localhost:3000"
echo "🔌 Backend API:          http://localhost:8001/api/"
echo "🗄️  Neo4j Browser:        http://localhost:7475/browser/"
echo "   (Login: neo4j / password)"
echo ""
echo "To stop the application, run: docker-compose down"
echo "---------------------------------------------"
