# 💧 AquaFlow System Architecture: Three Panels & Role Hierarchy

AquaFlow operates on a strict **Three-Tier Governance Model**:

```
👑 Super Admin (Global System Control)
       │
       ▼ (Adds Community Admins & assigns Username + Password + Colony/Building)
🏛️ Community Admin (Area Water Manager)
       │
       ▼ (Seeds resident emails, names, house numbers & meter IDs)
🏠 Household User / Resident (Public Registration Gate)
```

---

## 🔒 Three-Panel Architecture & Registration Rules

### 1. 👑 Super Admin Panel (`/admin` with `ROLE_ADMIN`)
- **Credentials**: `suyash` / `Suyash1234@` (`deshmukhsuyash97@gmail.com`)
- **Capability**: 
  - Adds new **Community Admins** directly and assigns them their `username`, `password`, `colonyName`, and `apartmentBlock`.
  - The created Community Admin is immediately `APPROVED` and ready to log in.
  - Manages global colonies, buildings, system tariffs, global water audit reports, and escalated tickets.

### 2. 🏛️ Community Admin Panel (`/admin` with `ROLE_COMMUNITY_ADMIN`)
- **Credentials**: `abhay` / `Krishna1234@` (Taj Mahal, Bharat Nagar) or `sushant` / `Krishna1234@` (Block A2, Amarpur)
- **Capability**:
  - Seeds / whitelists all residents in their assigned community block (`fullName`, `email`, `houseNumber`, `meterId`).
  - Supports **Single Resident Seeding** or **Bulk Seeding via CSV**.
  - Manages monthly billing cycles, records daily meter readings, flags anomalies, and logs bulk tanker water purchases.

### 3. 🏠 User / Resident Panel (`/dashboard` with `ROLE_USER`)
- **Strict Registration Gateway (`/register`)**:
  1. A user is **ONLY able to register if their email exists** in their Community Admin's seeded whitelist.
  2. If an unseeded email attempts to register, it is **blocked** with:
     > *"Registration failed: Your email has not been added by any Community Admin. Please contact your Community Admin to add your details first."*
  3. **One-Time Registration**: Once registered, the user is permanently bound to their community. If they (or someone else) attempt to register a second time with the same email, it is **blocked** with:
     > *"Error: User already exists with this email address! Please log in instead."*
  4. Real-time email verification provides instant feedback on the registration page with pre-filled community details.

---

## 🔑 Common Password
All seeded accounts share the same password for ease of testing:
> **Password**: `Krishna1234@`

---

## ⚡ Super Admin (Global System Control)

| Field | Details |
| :--- | :--- |
| **Username** | `suyash` |
| **Full Name** | Suyash |
| **Role** | `ROLE_ADMIN` (Super Admin) |
| **Email** | `deshmukhsuyash97@gmail.com` |
| **Password** | `Suyash1234@` |
| **Mobile Number** | `9876543210` |
| **Scope** | System-wide (Colonies, Buildings, Tariff Rules, Reports, Tickets) |
| **Account Status** | `APPROVED` |

---

## 🏛️ Colony 1: Bharat Nagar (Bhopal, MP)

### 👑 Community Admin: Taj Mahal
- **Username**: `abhay`
- **Full Name**: Abhay Raj
- **Role**: `ROLE_COMMUNITY_ADMIN`
- **Colony**: `Bharat Nagar`
- **Building / Block**: `Taj Mahal`
- **Email**: `abhay.raj@gmail.com`
- **Mobile Number**: `9876543220`
- **Account Status**: `APPROVED`

### 🏠 Household Residents under Abhay Raj (`Taj Mahal`)

| Full Name | Username | House No | Meter ID | Email | Mobile | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Yash Kumar** | `yash` | `101` | `MTR-TM-101` | `yash.tajmahal@gmail.com` | `9876543221` | `APPROVED` |
| **Ramendra Singh** | `ramendra` | `102` | `MTR-TM-102` | `ramendra.tajmahal@gmail.com` | `9876543222` | `APPROVED` |
| **Vivek Sharma** | `vivek` | `103` | `MTR-TM-103` | `vivek.tajmahal@gmail.com` | `9876543223` | `APPROVED` |

---

## 🏛️ Colony 2: Amarpur (Bhopal, MP)

### 👑 Community Admin: Block A2
- **Username**: `sushant`
- **Full Name**: Sushant Kumar
- **Role**: `ROLE_COMMUNITY_ADMIN`
- **Colony**: `Amarpur`
- **Building / Block**: `Block A2`
- **Email**: `sushant.amarpur@gmail.com`
- **Mobile Number**: `9876543230`
- **Account Status**: `APPROVED`

### 🏠 Household Residents under Sushant Kumar (`Block A2`)

| Full Name | Username | House No | Meter ID | Email | Mobile | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Ayush Kumar** | `ayush` | `201` | `MTR-A2-201` | `ayush.amarpur@gmail.com` | `9876543231` | `APPROVED` |
| **Adarsh Singh** | `adarsh` | `202` | `MTR-A2-202` | `adarsh.amarpur@gmail.com` | `9876543232` | `APPROVED` |
| **Chhotu Sharma** | `chhotu` | `203` | `MTR-A2-203` | `chhotu.amarpur@gmail.com` | `9876543233` | `APPROVED` |

---

## 🧪 Testing Guidelines

1. **Super Admin Flow**:
   - Log in with `suyash` / `Suyash1234@`.
   - Access global metrics, Colony & Building management, system-wide billing settings, and support ticket escalations.

2. **Community Admin Flow**:
   - Log in with `abhay` or `sushant`.
   - Manage residents for your assigned building (`Taj Mahal` or `Block A2`), record meter readings, issue monthly water bills, and configure tariff limits.

3. **Household Resident Flow**:
   - Log in with any resident username (`yash`, `ramendra`, `vivek`, `ayush`, `adarsh`, `chhotu`).
   - View water usage graphs, inspect monthly invoices, pay bills via Razorpay integration, and interact with the AI assistant.
