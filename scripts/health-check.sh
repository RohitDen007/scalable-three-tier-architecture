#!/bin/bash

# Health check and monitoring script
# Validates the health of all services in the three-tier architecture

set -e

# Configuration
NGINX_URL="http://localhost"
APP_URL="http://localhost:3000"
MYSQL_HOST="localhost"
MYSQL_PORT="3306"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

print_pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
print_fail() { echo -e "${RED}[FAIL]${NC} $1"; }
print_info() { echo -e "${YELLOW}[INFO]${NC} $1"; }

echo "========================================="
echo "Three-Tier Architecture Health Check"
echo "========================================="
echo ""

# Check Nginx
print_info "Checking Nginx..."
if curl -sf "$NGINX_URL/health" > /dev/null 2>&1; then
    print_pass "Nginx is healthy"
else
    print_fail "Nginx health check failed"
fi

# Check Application
print_info "Checking Node.js Application..."
if curl -sf "$APP_URL/health" > /dev/null 2>&1; then
    print_pass "Application is healthy"
    
    # Get detailed health info
    HEALTH_JSON=$(curl -s "$APP_URL/health")
    UPTIME=$(echo $HEALTH_JSON | grep -o '"uptime":[0-9.]*' | cut -d: -f2)
    MEMORY=$(echo $HEALTH_JSON | grep -o '"rss":[0-9]*' | cut -d: -f2)
    print_info "Application uptime: ${UPTIME}s, Memory usage: $((MEMORY/1024/1024))MB"
else
    print_fail "Application health check failed"
fi

# Check MySQL
print_info "Checking MySQL Database..."
if nc -z $MYSQL_HOST $MYSQL_PORT 2>/dev/null; then
    print_pass "MySQL is running on $MYSQL_HOST:$MYSQL_PORT"
    
    # Try connecting with docker
    if docker exec three-tier-mysql mysqladmin ping -h localhost > /dev/null 2>&1; then
        print_pass "MySQL is responsive"
    else
        print_fail "MySQL is not responsive"
    fi
else
    print_fail "Cannot connect to MySQL"
fi

# Check Docker containers
print_info "Checking Docker containers..."
echo ""
docker-compose ps

# Get metrics
print_info "Retrieving Prometheus metrics..."
if curl -sf "$APP_URL/metrics" > /dev/null 2>&1; then
    print_pass "Metrics endpoint available"
else
    print_fail "Metrics endpoint unavailable"
fi

# Test API endpoints
echo ""
print_info "Testing API endpoints..."

# Test GET /api/users
RESPONSE=$(curl -s -w "\n%{http_code}" "$NGINX_URL/api/users")
HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)
if [ "$HTTP_CODE" = "200" ]; then
    print_pass "GET /api/users - HTTP $HTTP_CODE"
else
    print_fail "GET /api/users - HTTP $HTTP_CODE"
fi

# Test GET /api/products
RESPONSE=$(curl -s -w "\n%{http_code}" "$NGINX_URL/api/products")
HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)
if [ "$HTTP_CODE" = "200" ]; then
    print_pass "GET /api/products - HTTP $HTTP_CODE"
else
    print_fail "GET /api/products - HTTP $HTTP_CODE"
fi

# Load testing with Apache Bench (if available)
if command -v ab &> /dev/null; then
    echo ""
    print_info "Running basic load test (10 requests, 2 concurrent)..."
    ab -n 10 -c 2 -q "$NGINX_URL/api/users" 2>/dev/null || print_fail "Load test failed"
    print_pass "Load test completed"
fi

# Check logs for errors
echo ""
print_info "Checking recent logs for errors..."
if docker-compose logs --tail=20 | grep -i "error"; then
    print_fail "Errors found in logs"
else
    print_pass "No errors in recent logs"
fi

echo ""
echo "========================================="
echo "Health check complete!"
echo "========================================="
