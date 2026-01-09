#!/bin/bash

# Build script for three-tier architecture
# This script builds Docker images for all services

set -e

echo "================================"
echo "Building Three-Tier Architecture"
echo "================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

print_info() {
    echo -e "${YELLOW}[i]${NC} $1"
}

# Check Docker installation
if ! command -v docker &> /dev/null; then
    print_error "Docker is not installed"
    exit 1
fi

print_status "Docker found: $(docker --version)"

# Check docker-compose
if ! command -v docker-compose &> /dev/null; then
    print_error "docker-compose is not installed"
    exit 1
fi

print_status "docker-compose found: $(docker-compose --version)"

# Build images
echo ""
print_info "Building Docker images..."

docker-compose build --no-cache

echo ""
print_status "Build completed successfully!"

# Display image information
echo ""
echo "================================"
echo "Built Images:"
echo "================================"
docker images | grep three-tier

echo ""
echo "Next steps:"
echo "1. Start services: docker-compose up -d"
echo "2. Check logs: docker-compose logs -f"
echo "3. Access API: http://localhost/api/users"
