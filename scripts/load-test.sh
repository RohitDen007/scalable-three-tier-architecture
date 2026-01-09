#!/bin/bash

# Performance testing script
# Load test the three-tier architecture

set -e

# Configuration
BASE_URL="${1:-http://localhost}"
REQUESTS="${2:-1000}"
CONCURRENCY="${3:-10}"

echo "========================================="
echo "Three-Tier Architecture Load Test"
echo "========================================="
echo "Target: $BASE_URL"
echo "Requests: $REQUESTS"
echo "Concurrency: $CONCURRENCY"
echo ""

# Check if Apache Bench is installed
if ! command -v ab &> /dev/null; then
    echo "Installing Apache Bench..."
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        sudo apt-get update && sudo apt-get install -y apache2-utils
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        brew install httpd
    fi
fi

# Test endpoints
declare -a endpoints=("/api/users" "/api/products" "/health")

for endpoint in "${endpoints[@]}"; do
    echo ""
    echo "Testing: $BASE_URL$endpoint"
    echo "---"
    ab -n $REQUESTS -c $CONCURRENCY -q "$BASE_URL$endpoint"
    echo ""
done

# Test with different request methods
echo ""
echo "Testing POST /api/users"
echo "---"
ab -n 100 -c 5 -p /dev/stdin -T application/json "$BASE_URL/api/users" << 'EOF'
{"name":"Test User","email":"test@example.com"}
EOF

echo ""
echo "Load test completed!"
