# AWS Deployment Guide for Three-Tier Architecture

## Prerequisites

- AWS Account with appropriate IAM permissions
- EC2 instance (Amazon Linux 2 or Ubuntu)
- SSH access to the instance
- Security Groups properly configured

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     INTERNET (0.0.0.0/0)                    │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP/HTTPS (80, 443)
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   AWS SECURITY GROUP                        │
│  Inbound: 80, 443 from 0.0.0.0/0                           │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                    NGINX CONTAINER                          │
│  - Reverse Proxy                                           │
│  - Load Balancer                                           │
│  - SSL/TLS Termination                                     │
│  - Static Asset Caching                                    │
└────────────────────────┬────────────────────────────────────┘
                         │ Internal Network (172.21.0.0/16)
          ┌──────────────┴──────────────┐
          ▼                              ▼
┌──────────────────────┐    ┌──────────────────────┐
│  NODE.JS APP #1      │    │  NODE.JS APP #2      │
│  - Business Logic    │    │  - Business Logic    │
│  - API Endpoints     │    │  - API Endpoints     │
│  - Health Checks     │    │  - Health Checks     │
└────────┬─────────────┘    └──────────┬───────────┘
         │                             │
         └──────────────┬──────────────┘
                        ▼
         ┌──────────────────────────┐
         │   MYSQL DATABASE         │
         │  - Persistent Storage    │
         │  - Replication Ready     │
         │  - Backup Scripts        │
         └──────────────────────────┘
```

## Step 1: Launch EC2 Instance

### Using AWS Console

1. Go to EC2 Dashboard → Instances → Launch Instance
2. Select **Amazon Linux 2 AMI** (or Ubuntu LTS)
3. Choose instance type: **t3.medium** (2 vCPU, 4 GB RAM minimum)
4. Configure Network:
   - VPC: Default or custom
   - Public IP: Enable
   - Subnet: Default
5. Add Storage: **50 GB** (gp3 recommended)
6. Add Security Group:
   ```
   Inbound Rules:
   - SSH (22): Your IP
   - HTTP (80): 0.0.0.0/0
   - HTTPS (443): 0.0.0.0/0
   ```
7. Review and Launch
8. Create/Select key pair and download `.pem` file

### Using AWS CLI

```bash
aws ec2 run-instances \
  --image-id ami-0c55b159cbfafe1f0 \
  --instance-type t3.medium \
  --key-name your-key-pair \
  --security-groups three-tier-sg \
  --count 1
```

## Step 2: Connect to Instance

```bash
# Set permissions on key file
chmod 400 your-key.pem

# SSH into instance
ssh -i your-key.pem ec2-user@your-instance-public-ip
```

## Step 3: Initialize Instance

```bash
# Update system packages
sudo yum update -y

# Install required tools
sudo yum install -y git curl wget

# Install Docker
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker ec2-user

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" \
  -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

## Step 4: Deploy Application

```bash
# Clone repository (or upload files)
git clone https://github.com/your-repo/three-tier-app.git
cd three-tier-app

# Create environment file
cp .env.example .env
nano .env  # Edit with strong passwords

# Build and start services
docker-compose build
docker-compose up -d

# Verify deployment
docker-compose ps
```

## Step 5: Health Checks and Testing

```bash
# Run health checks
bash scripts/health-check.sh

# Test API endpoints
curl http://your-instance-ip/api/users
curl http://your-instance-ip/api/products

# View logs
docker-compose logs -f
```

## Step 6: Set Up Domain and SSL/TLS

### Using Let's Encrypt (Free)

```bash
# Install Certbot
sudo yum install -y certbot python3-certbot-nginx

# Generate certificate
sudo certbot certonly --standalone -d your-domain.com

# Update docker-compose.yml to mount certificates
```

### Update Nginx Configuration

Edit `nginx/nginx.conf`:

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    
    # ... rest of configuration
}
```

## Step 7: Scaling and High Availability

### Horizontal Scaling (Add More App Instances)

Update `docker-compose.yml`:

```yaml
services:
  app:
    deploy:
      replicas: 3  # Scale to 3 instances
```

### Auto-Recovery

Enable auto-restart:

```bash
# Docker restart policy already configured in docker-compose.yml
# Services will auto-recover on failure
docker-compose up -d --no-deps --scale app=3
```

### Database Replication (Optional)

For production, set up MySQL replication:

```bash
# Primary server configuration
# Edit my.cnf:
[mysqld]
server-id=1
log_bin=mysql-bin
binlog_format=row

# Replica server configuration
server-id=2
relay-log=mysql-relay-bin
master-user=replication_user
master-password=password
master-host=primary.aws.internal
```

## Step 8: Monitoring and Logging

### CloudWatch Integration

```bash
# Install CloudWatch agent
wget https://s3.amazonaws.com/amazoncloudwatch-agent/amazon_linux/amd64/latest/amazon-cloudwatch-agent.rpm
sudo rpm -U ./amazon-cloudwatch-agent.rpm

# Configure and start
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config \
  -m ec2 \
  -c file:/path/to/config.json \
  -s
```

### View Prometheus Metrics

```bash
# Metrics available at: http://your-ip:3000/metrics
curl http://localhost:3000/metrics
```

## Step 9: Backup and Disaster Recovery

### Automated Backups

```bash
# Create backup script in cron
crontab -e

# Add: Daily backup at 2 AM
0 2 * * * cd /opt/three-tier-app && bash scripts/backup-db.sh

# Export to S3
aws s3 sync ./backups s3://your-bucket/backups/
```

## Step 10: Production Hardening

### Security Best Practices

```bash
# Disable root SSH
sudo sed -i 's/^#PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config
sudo systemctl restart sshd

# Configure firewall
sudo yum install -y firewalld
sudo systemctl start firewalld
sudo firewall-cmd --permanent --add-port=80/tcp
sudo firewall-cmd --permanent --add-port=443/tcp
sudo firewall-cmd --permanent --add-port=22/tcp
sudo firewall-cmd --reload

# Enable SELinux (optional)
sudo setenforce 1
```

### Database Security

```bash
# Change default passwords in .env
MYSQL_ROOT_PASSWORD=VeryStrongRootPassword123!@
MYSQL_PASSWORD=VeryStrongAppPassword456!@

# Restrict MySQL access to app container only
# This is already configured in docker-compose.yml
```

### Network Isolation

All backend communication happens on internal network:
- Frontend network: 172.20.0.0/16 (Nginx exposed)
- Backend network: 172.21.0.0/16 (Internal only)

## Troubleshooting

### Services Won't Start

```bash
# Check logs
docker-compose logs -f

# Verify MySQL is initialized
docker exec three-tier-mysql mysql -u root -p<password> -e "SHOW DATABASES;"

# Check port conflicts
sudo netstat -tlnp | grep LISTEN
```

### High Memory Usage

```bash
# Check memory stats
docker stats

# Reduce MySQL buffer pool
# Edit docker-compose.yml - set innodb_buffer_pool_size to lower value

# Monitor application memory
curl http://localhost:3000/health | grep memory
```

### Database Connection Issues

```bash
# Verify connectivity
docker exec three-tier-app ping mysql
docker exec three-tier-app mysql -h mysql -u appuser -p<password> appdb -e "SELECT 1;"

# Check MySQL logs
docker logs three-tier-mysql
```

## Performance Optimization

### Nginx Tuning (Already Configured)

- Worker processes: auto (scales with CPU cores)
- Worker connections: 4096
- Gzip compression: Enabled
- Caching: Enabled for API responses

### Application Optimization

- Connection pooling: 10 connections
- Health checks: 30-second intervals
- Prometheus metrics: Real-time monitoring

### Database Optimization

- Indexes on frequently queried columns
- Query caching ready
- InnoDB buffer pool: 256MB
- Max connections: 200

## Cost Estimation (Monthly)

- t3.medium instance: ~$35
- EBS storage (50GB): ~$5
- Data transfer: ~$1
- **Total: ~$40/month** (for single instance)

For high availability (3 instances + RDS):
- 3x t3.medium: ~$105
- RDS MySQL: ~$50
- **Total: ~$155/month**

## Next Steps for Production

1. **Load Balancer**: Use AWS Application Load Balancer (ALB)
2. **RDS**: Move to managed MySQL database
3. **Auto Scaling**: Configure EC2 Auto Scaling Group
4. **CDN**: Use CloudFront for static content
5. **Monitoring**: Set up CloudWatch dashboards and alarms
6. **Backup**: Configure automated RDS backups to S3
7. **CI/CD**: Implement CodePipeline for automatic deployments
