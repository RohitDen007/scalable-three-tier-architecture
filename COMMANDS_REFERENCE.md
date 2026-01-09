# DEPLOYMENT COMMANDS REFERENCE

## Quick Start

```bash
# 1. Enter project directory
cd three-tier-architecture

# 2. Configure environment
cp .env.example .env
# Edit .env with your settings

# 3. Build images
docker-compose build

# 4. Start services
docker-compose up -d

# 5. Verify
docker-compose ps
curl http://localhost/health
```

## Service Management

### Start Services
```bash
# Start all services in background
docker-compose up -d

# Start specific service
docker-compose up -d mysql
docker-compose up -d app
docker-compose up -d nginx

# Start and rebuild
docker-compose up -d --build

# Start with specific environment
NODE_ENV=staging docker-compose up -d
```

### Stop Services
```bash
# Stop all services (preserve volumes)
docker-compose stop

# Stop specific service
docker-compose stop app

# Stop and remove containers
docker-compose down

# Stop, remove containers, and volumes
docker-compose down -v
```

### Restart Services
```bash
# Restart all services
docker-compose restart

# Restart specific service
docker-compose restart app

# Graceful restart
docker-compose restart --timeout=30
```

## View Logs

```bash
# View all logs
docker-compose logs

# Follow logs (tail)
docker-compose logs -f

# View specific service logs
docker-compose logs app
docker-compose logs mysql
docker-compose logs nginx

# View last 100 lines
docker-compose logs --tail=100

# View logs from last hour
docker-compose logs --since=1h

# Combine multiple filters
docker-compose logs -f --tail=50 app mysql
```

## Database Management

### Backup Database
```bash
# Quick backup
docker exec three-tier-mysql mysqldump -u root -p<password> appdb > backup.sql

# Compressed backup
docker exec three-tier-mysql mysqldump -u root -p<password> appdb | gzip > backup_$(date +%Y%m%d_%H%M%S).sql.gz

# Using helper script
bash scripts/backup-db.sh

# Export to S3
bash scripts/backup-db.sh
aws s3 cp backups/ s3://your-bucket/backups/ --recursive
```

### Restore Database
```bash
# Restore from SQL file
docker exec -i three-tier-mysql mysql -u root -p<password> appdb < backup.sql

# Restore from compressed file
gunzip < backup.sql.gz | docker exec -i three-tier-mysql mysql -u root -p<password> appdb

# Restore from S3
aws s3 cp s3://your-bucket/backups/backup.sql.gz - | gunzip | docker exec -i three-tier-mysql mysql -u root -p<password> appdb
```

### Database Operations
```bash
# Open MySQL shell
docker exec -it three-tier-mysql mysql -u appuser -p appdb

# Execute SQL command
docker exec three-tier-mysql mysql -u appuser -p<password> appdb -e "SELECT * FROM users;"

# Import SQL file
docker exec -i three-tier-mysql mysql -u appuser -p<password> appdb < schema.sql

# View database size
docker exec three-tier-mysql mysql -u appuser -p<password> appdb -e "SELECT table_name, round(((data_length + index_length) / 1024 / 1024), 2) AS size_mb FROM information_schema.tables WHERE table_schema = 'appdb';"

# Show all databases
docker exec three-tier-mysql mysql -u root -p<password> -e "SHOW DATABASES;"

# Show table status
docker exec three-tier-mysql mysql -u appuser -p<password> appdb -e "SHOW TABLE STATUS;"

# Run OPTIMIZE
docker exec three-tier-mysql mysql -u root -p<password> appdb -e "OPTIMIZE TABLE users, products, orders;"
```

## Testing & Health Checks

```bash
# Run comprehensive health checks
bash scripts/health-check.sh

# Test individual endpoints
curl -X GET http://localhost/health
curl -X GET http://localhost/api/users
curl -X GET http://localhost/api/products
curl -X POST http://localhost/api/users -H "Content-Type: application/json" -d '{"name":"Test","email":"test@example.com"}'

# Performance load test
bash scripts/load-test.sh http://localhost 1000 10

# Using Apache Bench directly
ab -n 1000 -c 10 http://localhost/api/users
ab -n 100 -c 5 -p data.json -T application/json http://localhost/api/users

# Using wrk (install: brew install wrk)
wrk -t4 -c100 -d30s http://localhost/api/users

# Test database connectivity
docker exec three-tier-app mysql -h mysql -u appuser -p<password> appdb -e "SELECT 1;"
```

## Monitoring & Metrics

```bash
# View Docker stats
docker stats

# Real-time container stats
docker stats --no-stream

# View specific container stats
docker stats three-tier-app

# Collect system metrics
docker ps -q | xargs docker stats --no-stream

# View Prometheus metrics (raw)
curl http://localhost:3000/metrics | head -50

# Get specific metric
curl http://localhost:3000/metrics | grep http_request_duration

# Monitor container logs with timestamps
docker-compose logs -f --timestamps

# CPU and memory trends
watch -n 1 'docker stats --no-stream | tail -n +2'
```

## Build & Image Management

```bash
# Build all images
docker-compose build

# Rebuild without cache
docker-compose build --no-cache

# Build specific service
docker-compose build app

# List images
docker images | grep three-tier

# View image details
docker inspect three-tier-nginx:latest

# Remove unused images
docker image prune -a

# Remove specific image
docker rmi three-tier-app:latest

# Save image to file
docker save three-tier-app:latest > three-tier-app.tar

# Load image from file
docker load < three-tier-app.tar
```

## Container Operations

```bash
# List running containers
docker-compose ps

# List all containers
docker-compose ps -a

# View container details
docker inspect three-tier-app

# Execute command in container
docker exec three-tier-app ls -la /app

# Open interactive shell
docker exec -it three-tier-app /bin/sh

# Copy files from container
docker cp three-tier-app:/app/server.js ./server.js

# Copy files to container
docker cp ./config.json three-tier-app:/app/config.json

# View container processes
docker top three-tier-app

# Kill container
docker kill three-tier-app

# Pause/unpause container
docker-compose pause app
docker-compose unpause app
```

## Scaling Operations

```bash
# Scale app to 3 instances
docker-compose up -d --scale app=3

# Edit docker-compose.yml and increase replicas
# Then restart
docker-compose up -d

# Rolling restart (zero downtime)
docker-compose up -d --no-deps --build app

# Check load distribution
curl http://localhost/api/users
# Repeat and check logs - requests should be distributed

# View Nginx upstream status
docker logs three-tier-nginx | grep upstream
```

## Network & Connectivity

```bash
# View network interfaces
docker network ls

# View network details
docker network inspect three-tier-architecture_backend

# Test connectivity between containers
docker exec three-tier-app ping mysql
docker exec three-tier-app nc -zv mysql 3306

# View container network stats
docker exec three-tier-app netstat -an | grep ESTABLISHED

# DNS resolution test
docker exec three-tier-app nslookup mysql
```

## Security & Hardening

```bash
# Scan image for vulnerabilities
docker scan three-tier-app:latest

# View running processes in container
docker exec three-tier-app ps aux

# Check file permissions
docker exec three-tier-app ls -la /app

# Verify non-root execution
docker exec three-tier-app id

# View security context
docker inspect three-tier-app --format='{{json .HostConfig.SecurityOpt}}'

# Check mounted volumes
docker inspect three-tier-app --format='{{json .Mounts}}'
```

## AWS Deployment

```bash
# SSH into EC2 instance
ssh -i your-key.pem ec2-user@instance-ip

# Upload project files
scp -i your-key.pem -r . ec2-user@instance-ip:/opt/three-tier-app

# Deploy using script
bash scripts/deploy-to-aws.sh

# Deploy using CloudFormation
aws cloudformation create-stack \
  --stack-name three-tier-app \
  --template-body file://deployment/cloudformation.yml \
  --parameters ParameterKey=KeyName,ParameterValue=your-key \
               ParameterKey=InstanceType,ParameterValue=t3.medium

# Check stack status
aws cloudformation describe-stacks --stack-name three-tier-app

# Update stack
aws cloudformation update-stack \
  --stack-name three-tier-app \
  --template-body file://deployment/cloudformation.yml

# Delete stack
aws cloudformation delete-stack --stack-name three-tier-app
```

## Troubleshooting Commands

```bash
# Check if ports are available
netstat -tlnp | grep -E ':(80|443|3306)'

# Kill process using port
lsof -i :80
kill -9 <PID>

# View all Docker objects (cleanup)
docker system df

# Prune unused resources
docker system prune -a

# Check logs for errors
docker-compose logs | grep ERROR

# Validate docker-compose.yml
docker-compose config

# Rebuild from scratch
docker-compose down -v
docker system prune -a
docker-compose up -d --build

# Monitor real-time events
docker events --filter type=container

# Check resource constraints
docker inspect three-tier-app | grep -A 20 "HostConfig"
```

## Production Checklist

```bash
# Before going live:

# 1. Security
docker exec three-tier-mysql mysql -u root -p<OLD_PASS> -e "ALTER USER 'root'@'localhost' IDENTIFIED BY '<NEW_PASS>';"

# 2. Backups
bash scripts/backup-db.sh
aws s3 cp backups/ s3://your-bucket/backups/ --recursive

# 3. Monitoring
curl http://localhost:3000/metrics

# 4. Load test
bash scripts/load-test.sh http://localhost 1000 50

# 5. Health check
bash scripts/health-check.sh

# 6. Log rotation
docker-compose logs --tail=0

# 7. Resource limits
docker stats --no-stream

# 8. SSL/TLS
# Install certificates for production domain

# 9. DNS
# Point domain to EC2 instance IP

# 10. Auto-backup setup
crontab -e
# Add: 0 2 * * * cd /opt/three-tier-app && bash scripts/backup-db.sh
```

---

**Always test changes in development/staging before production!**
