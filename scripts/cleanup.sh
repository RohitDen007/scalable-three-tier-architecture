#!/bin/bash

# Cleanup script
# Removes all containers, volumes, and images

set -e

RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${RED}WARNING: This will remove all containers, volumes, and images!${NC}"
echo "Press CTRL+C to cancel..."
sleep 5

echo -e "${YELLOW}Stopping all services...${NC}"
docker-compose down

echo -e "${YELLOW}Removing volumes...${NC}"
docker-compose down -v

echo -e "${YELLOW}Removing images...${NC}"
docker-compose down --rmi all

echo -e "${YELLOW}Pruning unused resources...${NC}"
docker system prune -af

echo "Cleanup completed!"
