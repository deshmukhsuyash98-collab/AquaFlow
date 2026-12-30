# 💧 AquaFlow — Smart Community Water Management & Billing Platform

AquaFlow is a full-stack, multi-tenant smart water telemetry, analytics, and automated utility billing platform built for gated residential societies, apartments, and colonies. It helps residents track water consumption, detect leaks early, pay itemized bills online, and get AI-powered water insights—while empowering Community Admins and Super Admins to manage colonies, tariffs, bulk tanker costs, and CSV telemetry logs effortlessly.

---

## 🚀 Key Features

### 🏢 Multi-Tenant Governance (Super Admin & Community Admin)
- **Colony & Building Management**: Create, edit, and manage colonies and apartment buildings; colony/building renames automatically cascade across associated users, usage logs, bills, and billing cycles.
- **Direct Admin Provisioning**: Super Admins can directly provision Community Admin accounts with login credentials—no separate self-registration required.
- **Meter Workstation & Bulk CSV Ingestion**: Fast manual meter reading entry plus bulk CSV upload (`houseNumber, apartmentBlock, readingDate, readingLiters, logType`) powered by `Multer` and `csv-parser`.
- **Scoped Log & Bill Cleanup**: Community Admins can delete all water usage logs for their block, which automatically cleans up associated resident bills, billing cycles, and bill/usage alert notifications.
- **24-Hour Audit Trail**: Tracks all water usage edits and deletions in `WaterUsageAuditLog`.

### 💧 Automated Billing, Tanker Sharing & Leak Detection
- **Progressive Multi-Tier Slab Tariffs**: Configurable slab pricing that keeps baseline consumption affordable while discouraging excess usage.
- **Proportional Bulk Tanker Apportionment**: Equitably distributes emergency commercial water tanker expenses across flats based on consumption.
- **Automated Anomaly & Leak Detection**: Screens every meter reading against a **500 L/day overuse threshold** and a **`2σ` statistical baseline** (`alertService.js`), dispatching real-time WebSocket and dashboard alerts.
- **Online Payments & PDF Invoices**: Integrated **Razorpay** checkout (UPI, Cards, NetBanking) with server-side `HMAC-SHA256` signature verification and downloadable watermarked PDF invoices.

### 👤 Resident Portal, AI Assistant & Accessibility
- **Household Dashboard**: Interactive daily, weekly, and monthly consumption charts (`Recharts`), current bill summary, recent alerts, and a gamified block conservation leaderboard.
- **AquaFlow AI Assistant**: Powered by **Google Gemini 1.5 Flash** (RAG) to explain itemized bills, tariff slabs, and personalized water-saving tips in natural language.
- **Voice Search**: Hands-free speech-to-text search (`Web Speech API`) across usage history, billing history, and workstations.
- **Light & Dark Themes**: Synchronized responsive UI built with React 19, Tailwind CSS v4, and Framer Motion.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Framer Motion, Recharts, Lucide Icons, Axios, jsPDF |
| **Backend** | Node.js, Express.js, Sequelize ORM, WebSockets (`ws`), Multer, `csv-parser`, `node-cron`, Nodemailer |
| **Database** | MySQL 8.0 (also supports PostgreSQL / SQLite via Sequelize) |
| **Auth & Security** | JWT (`jsonwebtoken`), BCrypt (`bcryptjs`), Role-Based Access Control (RBAC), `HMAC-SHA256` payment verification |
| **AI & Payments** | Google Gemini 1.5 Flash API, Razorpay SDK, Web Speech API |

---

## 📦 Repository Structure

```text
AquaFlow/
├── backend/                    # Node.js + Express REST API & WebSocket server
│   ├── server.js               # Application entry point (HTTP + WS on port 8080)
│   ├── .env.example            # Sample backend environment variables
│   ├── package.json
│   └── src/
│       ├── config/             # Sequelize DB connection & initial data seeder
│       ├── models/             # Sequelize SQL models (User, Colony, Building, WaterUsageLog, Bill, etc.)
│       ├── controllers/        # Auth, billing, usage, colony, chatbot & ticket controllers
│       ├── routes/             # REST API route definitions
│       ├── services/           # AlertService (2σ + 500L), BillingEngine, Email, Reminders
│       └── middleware/         # JWT auth guard & Multer CSV upload middleware
├── frontend/                   # React 19 + Vite 8 client application
│   ├── public/                 # Static assets, manifest.json, sw.js
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── components/         # Header, Sidebar, HouseholdChatbot, RazorpayModal, MicSearchBox
│       ├── pages/              # Landing, Login, Dashboard, AdminDashboard, Bills, WaterBillingHistory, etc.
│       ├── hooks/              # useSpeechToText, useWebSocketAlerts, useUsernameCheck
│       └── api.js              # Axios client with caching & JWT injection
├── .agents/                    # Workspace agent skills & workflows
├── README.md                   # Project documentation
└── USERS.md                    # Demo user accounts & role guide
```

---

## ⚙️ Local Setup Instructions

### 1. Prerequisites
- **Node.js**: v18 or higher (with `npm`)
- **MySQL**: v8.0 or higher

### 2. Backend Setup
1. Create the MySQL database:
   ```sql
   CREATE DATABASE aquaflow;
   ```
2. Navigate to `backend/` and configure environment variables:
   ```bash
   cd backend
   cp .env.example .env
   ```
   Update `.env` with your MySQL credentials, `JWT_SECRET`, `GEMINI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and SMTP credentials.
3. Install dependencies and start the backend:
   ```bash
   npm install
   npm start
   ```
   - REST API runs at `http://localhost:8080/api`
   - WebSocket server listens at `ws://localhost:8080/ws-aquaflow`

### 3. Frontend Setup
1. Navigate to `frontend/`, install dependencies, and start the dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   - Frontend runs at `http://localhost:5173`

---

## 🔑 Default Super Admin Credentials
- **Username**: `suyash`
- **Email**: `deshmukhsuyash97@gmail.com`
- **Password**: `Suyash1234@`
- **Role**: `ROLE_ADMIN`

See [USERS.md](USERS.md) for additional demo Community Admin and Resident credentials.
