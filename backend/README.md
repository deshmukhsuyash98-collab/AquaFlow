# 💧 AquaFlow Backend (Express.js & SQL)

This is the Express.js & SQL backend for the **AquaFlow Smart Water Management & Billing Platform**, migrated from Spring Boot.

## 🚀 Features

- **Express.js REST API**: High-performance, modular architecture mirroring original controller and service structure.
- **SQL Database Support**: Seamless compatibility with **PostgreSQL**, **MySQL**, and **SQLite** via Sequelize ORM.
- **Authentication**: JWT token-based authentication (24h validity), Refresh Tokens (7d), and BCrypt password encryption.
- **WebSocket Server**: STOMP-compatible WebSocket listener at `/ws-aquaflow` for live alerts and broadcast announcements (`/topic/announcements`).
- **Tiered Tariff Billing Engine**: Automatic bill generation, quota calculation, penalty tiers, and shared cost apportionment.
- **Payment Gateway**: Razorpay order creation and HMAC-SHA256 signature verification.
- **AI Chatbot**: Contextual RAG engine with Google Gemini 1.5 Flash support and local intent classification fallbacks.
- **Automated Cron Jobs**: Monthly pending billing scans and automatic 15-day support ticket purges.

---

## 📁 Directory Structure

```
backend/
├── aquaflow.sqlite            # Local SQLite database (auto-created)
├── package.json                # Dependencies and scripts
├── server.js                   # Application entry point & WebSocket server
├── .env                        # Active environment variables
├── .env.example                # Example environment template
└── src/
    ├── config/
    │   ├── db.js               # SQL database connection (Sequelize)
    │   └── dataInitializer.js # Seeds initial Super Admin ('krishna')
    ├── models/                 # 18 SQL models (User, Bill, UsageLog, etc.)
    ├── controllers/            # Request handlers matching Spring Boot controllers
    ├── routes/                 # Express REST API routes
    ├── services/               # Core business logic (billing, alerts, emails)
    └── middleware/             # Auth & Multer upload middlewares
```

---

## 🛠️ Setup & Running

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (`.env`)
By default, the backend runs with zero-config SQLite (`DB_DIALECT=sqlite`).
To connect to PostgreSQL or MySQL, update `.env`:
```env
PORT=8080
DB_DIALECT=postgres   # or 'mysql' or 'sqlite'
DB_HOST=localhost
DB_PORT=5432          # 3306 for MySQL
DB_NAME=aquaflow
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=aquaflowSecretKeyForWaterMonitoringPlatform2026
```

### 3. Start Server
```bash
# Development with hot-reload
npm run dev

# Production
npm start
```

### 4. Default Super Admin Credentials
- **Username**: `suyash`
- **Password**: `Suyash1234@`
- **Role**: `ROLE_ADMIN`
- **Email**: `deshmukhsuyash97@gmail.com`
