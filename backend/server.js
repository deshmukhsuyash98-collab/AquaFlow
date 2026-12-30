const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');
const { WebSocketServer } = require('ws');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const { sequelize, SupportTicket } = require('./src/models');
const { ensureAdminExists } = require('./src/config/dataInitializer');
const { Op } = require('sequelize');
const paymentReminderService = require('./src/services/paymentReminderService');

// Initialize Express App
const app = express();
const server = http.createServer(app);

// CORS Configuration
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
  : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:5176'];

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests or matching origins
    if (!origin) return callback(null, true);
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return callback(null, true);
    }
    if (allowedOrigins.some(o => o === origin || (o.includes('*') && origin.endsWith(o.replace('https://*', ''))))) {
      return callback(null, true);
    }
    return callback(null, true); // Dev-friendly permissive CORS
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['*'],
  exposedHeaders: ['*']
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Mount API Routes
app.use('/api', require('./src/routes/healthRoutes'));
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/admin', require('./src/routes/adminRoutes'));
app.use('/api', require('./src/routes/colonyRoutes'));
app.use('/api/users', require('./src/routes/userRoutes'));
app.use('/api/tariff', require('./src/routes/tariffRoutes'));
app.use('/api/notifications', require('./src/routes/notificationRoutes'));
app.use('/api/bulk-purchases', require('./src/routes/bulkPurchaseRoutes'));
app.use('/api/usage', require('./src/routes/usageRoutes'));
app.use('/api/billing-cycles', require('./src/routes/billingCycleRoutes'));
app.use('/api/bills', require('./src/routes/billRoutes'));
app.use('/api/tickets', require('./src/routes/ticketRoutes'));
app.use('/api/chatbot', require('./src/routes/chatbotRoutes'));
app.use('/api/dashboard', require('./src/routes/dashboardRoutes'));

// Root test route
app.get('/', (req, res) => {
  res.json({
    service: 'AquaFlow Backend API',
    framework: 'Express.js & SQL',
    status: 'ACTIVE',
    health: '/api/health'
  });
});

// ─── WebSocket Server (/ws-aquaflow) with STOMP Support ───
const wss = new WebSocketServer({ noServer: true });
const activeSockets = new Set();

server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;
  if (pathname === '/ws-aquaflow' || pathname === '/ws-aquatrack') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', (ws) => {
  activeSockets.add(ws);

  ws.on('message', (message) => {
    const text = message.toString();
    // Handle STOMP handshake
    if (text.startsWith('CONNECT')) {
      const response = "CONNECTED\nversion:1.2\nheart-beat:4000,4000\n\n\x00";
      ws.send(response);
    } else if (text.startsWith('DISCONNECT')) {
      activeSockets.delete(ws);
      ws.close();
    }
  });

  ws.on('close', () => {
    activeSockets.delete(ws);
  });
});

// Broadcast notification helper
function broadcastWsNotification(data) {
  const body = JSON.stringify(data);
  const stompFrame = `MESSAGE\ndestination:/topic/announcements\ncontent-type:application/json\n\n${body}\x00`;
  for (const socket of activeSockets) {
    if (socket.readyState === socket.OPEN) {
      socket.send(stompFrame);
    }
  }
}
global.broadcastWsNotification = broadcastWsNotification;

// ─── Scheduled Background Automation (Cron) ───
// 1. Monthly Unpaid Bills Check: 1st of every month at 9:00 AM
cron.schedule('0 0 9 1 * *', async () => {
  console.log('[AquaFlow Cron] Running monthly unpaid bills notification check...');
  try {
    await paymentReminderService.checkAndNotifyUnpaidBills();
  } catch (err) {
    console.error('[AquaFlow Cron Error] Failed to run unpaid bills check:', err);
  }
});

// 2. Midnight Support Tickets Auto-Purge (> 15 days)
cron.schedule('0 0 0 * * *', async () => {
  console.log('[AquaFlow Purge] Cleaning up support tickets older than 15 days...');
  try {
    const cutoff = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
    const count = await SupportTicket.destroy({
      where: {
        createdAt: { [Op.lt]: cutoff }
      }
    });
    console.log(`[AquaFlow Purge] Automatically deleted ${count} old support tickets.`);
  } catch (err) {
    console.error('[AquaFlow Purge Error]:', err);
  }
});

// ─── Database Synchronization & Server Boot ───
const PORT = process.env.PORT || 8080;

async function startServer() {
  try {
    // If MySQL is selected, auto-create database if it doesn't already exist
    const dialect = process.env.DB_DIALECT || 'sqlite';
    if (dialect === 'mysql' && !process.env.DATABASE_URL) {
      try {
        const mysql = require('mysql2/promise');
        const host = process.env.DB_HOST || 'localhost';
        const port = process.env.DB_PORT ? parseInt(process.env.DB_PORT) : 3306;
        const user = process.env.DB_USER || 'root';
        const password = process.env.DB_PASSWORD || '';
        const dbName = process.env.DB_NAME || 'aquaflow';
        const conn = await mysql.createConnection({ host, port, user, password });
        await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await conn.end();
        console.log(`[AquaFlow DB] Ensured MySQL database '${dbName}' exists.`);
      } catch (dbInitErr) {
        console.warn(`[AquaFlow DB] Pre-check note for database '${process.env.DB_NAME || 'aquaflow'}': ${dbInitErr.message}`);
      }
    }

    await sequelize.authenticate();
    console.log(`[AquaFlow DB] Successfully connected to SQL database (${sequelize.getDialect()}).`);

    // Synchronize SQL schema safely without duplicating indexes on restart
    await sequelize.sync();
    console.log('[AquaFlow DB] All SQL tables synchronized successfully.');

    // Seed super admin
    await ensureAdminExists();

    server.listen(PORT, () => {
      console.log(`🚀 AquaFlow Express Backend running on port ${PORT}`);
      console.log(`📡 WebSocket server listening at ws://localhost:${PORT}/ws-aquaflow`);
      console.log(`🌐 REST API base at http://localhost:${PORT}/api`);
    });
  } catch (error) {
    console.error('❌ Failed to connect to database or start server:', error);
    process.exit(1);
  }
}

const startPromise = startServer();

module.exports = { app, server, startPromise };
