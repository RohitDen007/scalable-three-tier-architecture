# MySQL database container
FROM mysql:8.0

# Environment variables
ENV MYSQL_ROOT_PASSWORD=root_password \
    MYSQL_DATABASE=appdb \
    MYSQL_USER=appuser \
    MYSQL_PASSWORD=app_password

# Configure MySQL for optimal performance
RUN echo "skip-host-cache" >> /etc/mysql/conf.d/docker.cnf && \
    echo "skip-name-resolve" >> /etc/mysql/conf.d/docker.cnf && \
    echo "max_connections=200" >> /etc/mysql/conf.d/docker.cnf && \
    echo "innodb_buffer_pool_size=256M" >> /etc/mysql/conf.d/docker.cnf && \
    echo "innodb_log_file_size=100M" >> /etc/mysql/conf.d/docker.cnf && \
    echo "character-set-server=utf8mb4" >> /etc/mysql/conf.d/docker.cnf && \
    echo "collation-server=utf8mb4_unicode_ci" >> /etc/mysql/conf.d/docker.cnf

# Copy initialization script
COPY init.sql /docker-entrypoint-initdb.d/

# Expose MySQL port
EXPOSE 3306

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD mysqladmin ping -h localhost || exit 1
