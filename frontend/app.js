const API_BASE = '/api';

// Global state
let users = [];
let products = [];
let orders = [];

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    checkHealth();
    loadData();
    setupEventListeners();
    setInterval(updateMetrics, 30000); // Update metrics every 30 seconds
});

// Tab management
function showTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Show selected tab
    document.getElementById(tabName).classList.add('active');
    event.target.classList.add('active');
    
    // Load data for specific tabs
    if (tabName === 'metrics') {
        updateMetrics();
    }
}

// Health check
async function checkHealth() {
    try {
        const response = await fetch('/health');
        const data = await response.json();
        
        const statusEl = document.getElementById('status');
        if (data.status === 'healthy') {
            statusEl.textContent = '✅ System Healthy';
            statusEl.className = 'status healthy';
        } else {
            statusEl.textContent = '❌ System Unhealthy';
            statusEl.className = 'status error';
        }
    } catch (error) {
        document.getElementById('status').textContent = '❌ Connection Failed';
        document.getElementById('status').className = 'status error';
    }
}

// Load initial data
async function loadData() {
    await Promise.all([
        loadUsers(),
        loadProducts()
    ]);
    populateDropdowns();
}

// API calls
async function loadUsers() {
    try {
        const response = await fetch(`${API_BASE}/users`);
        const data = await response.json();
        users = data.data || [];
        renderUsers();
    } catch (error) {
        showError('Failed to load users');
    }
}

async function loadProducts() {
    try {
        const response = await fetch(`${API_BASE}/products`);
        const data = await response.json();
        products = data.data || [];
        renderProducts();
    } catch (error) {
        showError('Failed to load products');
    }
}

async function createUser(name, email) {
    try {
        const response = await fetch(`${API_BASE}/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email })
        });
        
        if (response.ok) {
            showSuccess('User created successfully');
            loadUsers();
            document.getElementById('userForm').reset();
        } else {
            throw new Error('Failed to create user');
        }
    } catch (error) {
        showError('Failed to create user');
    }
}

async function createProduct(name, description, price, stock) {
    try {
        const response = await fetch(`${API_BASE}/products`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description, price: parseFloat(price), stock: parseInt(stock) })
        });
        
        if (response.ok) {
            showSuccess('Product created successfully');
            loadProducts();
            document.getElementById('productForm').reset();
        } else {
            throw new Error('Failed to create product');
        }
    } catch (error) {
        showError('Failed to create product');
    }
}

async function createOrder(user_id, product_id, quantity) {
    try {
        const response = await fetch(`${API_BASE}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                user_id: parseInt(user_id), 
                product_id: parseInt(product_id), 
                quantity: parseInt(quantity) 
            })
        });
        
        if (response.ok) {
            showSuccess('Order created successfully');
            document.getElementById('orderForm').reset();
        } else {
            throw new Error('Failed to create order');
        }
    } catch (error) {
        showError('Failed to create order');
    }
}

// Render functions
function renderUsers() {
    const container = document.getElementById('usersList');
    if (users.length === 0) {
        container.innerHTML = '<div class="loading">No users found</div>';
        return;
    }
    
    container.innerHTML = users.map(user => `
        <div class="data-item">
            <h4>${user.name}</h4>
            <p>📧 ${user.email}</p>
            <p>🆔 ID: ${user.id}</p>
        </div>
    `).join('');
}

function renderProducts() {
    const container = document.getElementById('productsList');
    if (products.length === 0) {
        container.innerHTML = '<div class="loading">No products found</div>';
        return;
    }
    
    container.innerHTML = products.map(product => `
        <div class="data-item">
            <h4>${product.name}</h4>
            <p>${product.description || 'No description'}</p>
            <p>💰 $${product.price} | 📦 Stock: ${product.stock}</p>
        </div>
    `).join('');
}

function populateDropdowns() {
    // Populate user dropdown
    const userSelect = document.getElementById('orderUser');
    userSelect.innerHTML = '<option value="">Select User</option>' + 
        users.map(user => `<option value="${user.id}">${user.name}</option>`).join('');
    
    // Populate product dropdown
    const productSelect = document.getElementById('orderProduct');
    productSelect.innerHTML = '<option value="">Select Product</option>' + 
        products.map(product => `<option value="${product.id}">${product.name} ($${product.price})</option>`).join('');
}

// Event listeners
function setupEventListeners() {
    // User form
    document.getElementById('userForm').addEventListener('submit', function(e) {
        e.preventDefault();
        const name = document.getElementById('userName').value;
        const email = document.getElementById('userEmail').value;
        createUser(name, email);
    });
    
    // Product form
    document.getElementById('productForm').addEventListener('submit', function(e) {
        e.preventDefault();
        const name = document.getElementById('productName').value;
        const description = document.getElementById('productDesc').value;
        const price = document.getElementById('productPrice').value;
        const stock = document.getElementById('productStock').value;
        createProduct(name, description, price, stock);
    });
    
    // Order form
    document.getElementById('orderForm').addEventListener('submit', function(e) {
        e.preventDefault();
        const user_id = document.getElementById('orderUser').value;
        const product_id = document.getElementById('orderProduct').value;
        const quantity = document.getElementById('orderQuantity').value;
        createOrder(user_id, product_id, quantity);
    });
}

// Metrics
async function updateMetrics() {
    try {
        const healthResponse = await fetch('/health');
        const healthData = await healthResponse.json();
        
        document.getElementById('healthStatus').textContent = 
            healthData.status === 'healthy' ? '✅ Healthy' : '❌ Unhealthy';
        
        document.getElementById('totalUsers').textContent = users.length;
        document.getElementById('totalProducts').textContent = products.length;
        
        if (healthData.uptime) {
            const uptime = Math.floor(healthData.uptime);
            const hours = Math.floor(uptime / 3600);
            const minutes = Math.floor((uptime % 3600) / 60);
            document.getElementById('serverUptime').textContent = `${hours}h ${minutes}m`;
        }
    } catch (error) {
        console.error('Failed to update metrics:', error);
    }
}

// Utility functions
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error';
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);
    setTimeout(() => errorDiv.remove(), 5000);
}

function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.className = 'success';
    successDiv.textContent = message;
    document.body.appendChild(successDiv);
    setTimeout(() => successDiv.remove(), 3000);
}