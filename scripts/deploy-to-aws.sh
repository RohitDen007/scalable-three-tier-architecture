#!/bin/bash

# Deployment script for AWS EC2
# This script sets up the three-tier architecture on AWS EC2

set -e

# Color codes
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

print_status() { echo -e "${GREEN}[✓]${NC} $1"; }
print_info() { echo -e "${YELLOW}[i]${NC} $1"; }
print_error() { echo -e "${RED}[✗]${NC} $1"; }

echo "================================"
echo "AWS EC2 Deployment Setup"
echo "================================"

# Update system
print_info "Updating system packages..."
sudo yum update -y

# Install Docker
print_info "Installing Docker..."
sudo yum install -y docker

# Start Docker daemon
print_info "Starting Docker daemon..."
sudo systemctl start docker
sudo systemctl enable docker

# Add ec2-user to docker group
print_info "Configuring Docker permissions..."
sudo usermod -aG docker ec2-user

# Install Docker Compose
print_info "Installing Docker Compose..."
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Install Git
print_info "Installing Git..."
sudo yum install -y git

# Create application directory
print_info "Creating application directory..."
APP_DIR="/opt/three-tier-app"
sudo mkdir -p $APP_DIR
sudo chown -R ec2-user:ec2-user $APP_DIR

# Clone or pull repository
print_info "Setting up application files..."
cd $APP_DIR

# If using git repository
# git clone https://github.com/your-repo/three-tier-app.git .

# Create environment file
print_info "Creating environment configuration..."
cat > .env << 'EOF'
NODE_ENV=production
MYSQL_ROOT_PASSWORD=SecureRootPassword123!
MYSQL_USER=appuser
MYSQL_PASSWORD=SecureAppPassword456!
MYSQL_DATABASE=appdb
COMPOSE_PROJECT_NAME=three-tier-prod
EOF

print_status "Environment file created at $APP_DIR/.env"

# Create docker-compose override for production
print_info "Creating production configuration..."
cat > docker-compose.override.yml << 'EOF'
version: '3.9'

services:
  app:
    deploy:
      replicas: 2
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3
        window: 120s

  nginx:
    ports:
      - "80:80"

volumes:
  db_data:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /data/mysql
EOF

# Create data directories
print_info "Creating persistent storage directories..."
sudo mkdir -p /data/mysql
sudo chown -R 999:999 /data/mysql
sudo chmod -R 700 /data/mysql

# Build images
print_info "Building Docker images..."
docker-compose build

# Start services
print_info "Starting services..."
docker-compose up -d

# Wait for services to be ready
print_info "Waiting for services to be ready..."
sleep 15

# Health checks
print_info "Performing health checks..."
if curl -f http://localhost/health > /dev/null 2>&1; then
    print_status "Health check passed"
else
    print_error "Health check failed"
fi

# Display service status
echo ""
echo "================================"
echo "Deployment Complete!"
echo "================================"
docker-compose ps

echo ""
echo "Service URLs:"
echo "- API: http://$(hostname -f)/api/"
echo "- Health: http://$(hostname -f)/health"

# Create monitoring script
print_info "Creating monitoring script..."
cat > /opt/three-tier-app/monitor.sh << 'EOF'
#!/bin/bash
while true; do
    clear
    echo "Three-Tier Architecture Monitoring"
    echo "=================================="
    echo ""
    echo "Container Status:"
    docker-compose ps
    echo ""
    echo "Resource Usage:"
    docker stats --no-stream
    echo ""
    echo "Recent Logs (nginx):"
    docker-compose logs --tail=5 nginx
    echo ""
    sleep 10
done
EOF

chmod +x /opt/three-tier-app/monitor.sh

print_status "Deployment script completed!"
