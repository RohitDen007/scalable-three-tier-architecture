const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const bodyParser = require('body-parser');
const client = require('prom-client');
const os = require('os');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// MySQL Connection Pool Configuration
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'mysql',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_NAME || 'appdb',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelayMs: 0,
});

// === PROMETHEUS METRICS ===
const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const databaseQueryDuration = new client.Histogram({
  name: 'database_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['operation', 'table'],
  registers: [register],
});

const activeConnections = new client.Gauge({
  name: 'active_connections',
  help: 'Number of active database connections',
  registers: [register],
});

// === MIDDLEWARE ===
app.use(helmet()); // Security headers
app.use(cors()); // CORS enabled
app.use(morgan('combined')); // Request logging
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));

// Metrics middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    httpRequestDuration
      .labels(req.method, req.route?.path || req.path, res.statusCode)
      .observe(duration);
  });
  next();
});

// === DATABASE INITIALIZATION ===
async function initializeDatabase() {
  try {
    const conn = await pool.getConnection();
    
    // Create tables if they don't exist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price DECIMAL(10, 2) NOT NULL,
        stock INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        product_id INT NOT NULL,
        quantity INT NOT NULL,
        status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    conn.release();
    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Database initialization error:', error);
    process.exit(1);
  }
}

// === ROUTES ===

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    
    res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: NODE_ENV,
      hostname: os.hostname(),
      memory: process.memoryUsage(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
    });
  }
});

// Readiness check endpoint
app.get('/ready', async (req, res) => {
  try {
    const conn = await pool.getConnection();
    await conn.query('SELECT 1');
    conn.release();
    res.status(200).json({ ready: true });
  } catch (error) {
    res.status(503).json({ ready: false, error: error.message });
  }
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

// === USERS API ===
// Get all users
app.get('/api/users', async (req, res) => {
  try {
    const start = Date.now();
    const conn = await pool.getConnection();
    const [rows] = await conn.query('SELECT * FROM users LIMIT 100');
    conn.release();
    
    databaseQueryDuration
      .labels('SELECT', 'users')
      .observe((Date.now() - start) / 1000);

    res.json({
      success: true,
      data: rows,
      count: rows.length,
    });
  } catch (error) {
    console.error('GET /api/users error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Get user by ID
app.get('/api/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const conn = await pool.getConnection();
    const [rows] = await conn.query('SELECT * FROM users WHERE id = ?', [id]);
    conn.release();

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
      });
    }

    res.json({
      success: true,
      data: rows[0],
    });
  } catch (error) {
    console.error('GET /api/users/:id error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Create user
app.post('/api/users', async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        error: 'Name and email are required',
      });
    }

    const start = Date.now();
    const conn = await pool.getConnection();
    const [result] = await conn.query(
      'INSERT INTO users (name, email) VALUES (?, ?)',
      [name, email]
    );
    conn.release();

    databaseQueryDuration
      .labels('INSERT', 'users')
      .observe((Date.now() - start) / 1000);

    res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        name,
        email,
      },
    });
  } catch (error) {
    console.error('POST /api/users error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// === PRODUCTS API ===
// Get all products with caching consideration
app.get('/api/products', async (req, res) => {
  try {
    const start = Date.now();
    const conn = await pool.getConnection();
    const [rows] = await conn.query('SELECT * FROM products LIMIT 100');
    conn.release();

    databaseQueryDuration
      .labels('SELECT', 'products')
      .observe((Date.now() - start) / 1000);

    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      success: true,
      data: rows,
      count: rows.length,
    });
  } catch (error) {
    console.error('GET /api/products error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Create product
app.post('/api/products', async (req, res) => {
  try {
    const { name, description, price, stock } = req.body;

    if (!name || !price) {
      return res.status(400).json({
        success: false,
        error: 'Name and price are required',
      });
    }

    const start = Date.now();
    const conn = await pool.getConnection();
    const [result] = await conn.query(
      'INSERT INTO products (name, description, price, stock) VALUES (?, ?, ?, ?)',
      [name, description || null, price, stock || 0]
    );
    conn.release();

    databaseQueryDuration
      .labels('INSERT', 'products')
      .observe((Date.now() - start) / 1000);

    res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        name,
        description,
        price,
        stock,
      },
    });
  } catch (error) {
    console.error('POST /api/products error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// === ORDERS API ===
// Create order
app.post('/api/orders', async (req, res) => {
  try {
    const { user_id, product_id, quantity } = req.body;

    if (!user_id || !product_id || !quantity) {
      return res.status(400).json({
        success: false,
        error: 'user_id, product_id, and quantity are required',
      });
    }

    const conn = await pool.getConnection();
    const start = Date.now();
    const [result] = await conn.query(
      'INSERT INTO orders (user_id, product_id, quantity) VALUES (?, ?, ?)',
      [user_id, product_id, quantity]
    );
    conn.release();

    databaseQueryDuration
      .labels('INSERT', 'orders')
      .observe((Date.now() - start) / 1000);

    res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        user_id,
        product_id,
        quantity,
        status: 'pending',
      },
    });
  } catch (error) {
    console.error('POST /api/orders error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// === ERROR HANDLING ===
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: NODE_ENV === 'production' ? 'Internal Server Error' : err.message,
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    path: req.path,
  });
});

// === SERVER STARTUP ===
async function startServer() {
  try {
    await initializeDatabase();
    
    app.listen(PORT, () => {
      console.log(`\n${'='.repeat(50)}`);
      console.log(`Node.js Backend Server Started`);
      console.log(`${'='.repeat(50)}`);
      console.log(`Environment: ${NODE_ENV}`);
      console.log(`Server running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
      console.log(`Metrics: http://localhost:${PORT}/metrics`);
      console.log(`${'='.repeat(50)}\n`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing connections...');
  await pool.end();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, closing connections...');
  await pool.end();
  process.exit(0);
});

module.exports = app;
