#!/bin/bash

# MySQL backup script
# Creates backups of the application database

set -e

BACKUP_DIR="${1:-.}/backups"
CONTAINER_NAME="three-tier-mysql"
DB_NAME="${2:-appdb}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="$BACKUP_DIR/backup_${DB_NAME}_${TIMESTAMP}.sql"

# Create backup directory
mkdir -p "$BACKUP_DIR"

echo "Creating MySQL backup..."
echo "Database: $DB_NAME"
echo "File: $BACKUP_FILE"

# Create backup
docker exec $CONTAINER_NAME mysqldump -u root -p$(docker-compose config | grep MYSQL_ROOT_PASSWORD | cut -d= -f2) $DB_NAME > "$BACKUP_FILE"

# Compress backup
gzip "$BACKUP_FILE"
FINAL_FILE="${BACKUP_FILE}.gz"

echo "Backup completed successfully!"
echo "Size: $(du -h $FINAL_FILE | cut -f1)"
echo ""

# Keep only last 7 backups
echo "Cleaning up old backups (keeping last 7)..."
ls -t "$BACKUP_DIR"/backup_${DB_NAME}_*.sql.gz | tail -n +8 | xargs -r rm

echo "Cleanup completed!"
