#!/bin/bash

# Master deployment script
# Coordinates the entire deployment process

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

print_status() { echo -e "${GREEN}[✓]${NC} $1"; }
print_info() { echo -e "${YELLOW}[i]${NC} $1"; }
print_error() { echo -e "${RED}[✗]${NC} $1"; }

echo "╔════════════════════════════════════════════════════╗"
echo "║   Three-Tier Architecture Deployment Script        ║"
echo "╚════════════════════════════════════════════════════╝"
echo ""

# Check prerequisites
print_info "Checking prerequisites..."

if ! command -v docker &> /dev/null; then
    print_error "Docker not installed"
    exit 1
fi
print_status "Docker is installed"

if ! command -v docker-compose &> /dev/null; then
    print_error "Docker Compose not installed"
    exit 1
fi
print_status "Docker Compose is installed"

if [ ! -f .env ]; then
    print_info "Creating .env file from template..."
    cp .env.example .env
    print_status ".env created - Please review and update with production values"
fi

# Build phase
echo ""
print_info "Building Docker images..."
docker-compose build --no-cache

# Pre-flight checks
echo ""
print_info "Running pre-flight checks..."

# Check port availability
if lsof -Pi :80 -sTCP:LISTEN -t >/dev/null 2>&1; then
    print_error "Port 80 is already in use"
    exit 1
fi
print_status "Port 80 is available"

if lsof -Pi :3306 -sTCP:LISTEN -t >/dev/null 2>&1; then
    print_error "Port 3306 is already in use"
    exit 1
fi
print_status "Port 3306 is available"

# Deployment phase
echo ""
print_info "Starting services..."
docker-compose up -d

# Wait for services to stabilize
print_info "Waiting for services to stabilize..."
sleep 10

# Health verification
echo ""
print_info "Running health checks..."
bash scripts/health-check.sh

# Post-deployment
echo ""
echo "╔════════════════════════════════════════════════════╗"
echo "║   Deployment Successful!                           ║"
echo "╚════════════════════════════════════════════════════╝"
echo ""

print_status "All services are running"
echo ""
echo "Quick Start Commands:"
echo "  • View logs: docker-compose logs -f"
echo "  • Stop services: docker-compose down"
echo "  • Run tests: bash scripts/load-test.sh"
echo "  • Backup DB: bash scripts/backup-db.sh"
echo ""
echo "Access Points:"
echo "  • Web: http://localhost"
echo "  • API: http://localhost/api"
echo "  • Health: http://localhost/health"
echo "  • Metrics: http://localhost:3000/metrics"
echo ""

# Display service status
echo "Service Status:"
docker-compose ps

echo ""
print_status "Deployment completed successfully!"
