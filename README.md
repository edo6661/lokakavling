# LokaKavling — Property Developer & Kavling Management ERP

[![Node.js](https://img.shields.io/badge/Node.js-Express%205%20%2B%20TypeScript-339933?logo=node.js&logoColor=white)](backend/package.json)
[![React 19](https://img.shields.io/badge/React-19%20%2B%20Vite%207-61DAFB?logo=react&logoColor=black)](frontend/package.json)
[![Prisma](https://img.shields.io/badge/Prisma-6.19%20%2B%20MySQL%208.0-2D3748?logo=prisma&logoColor=white)](backend/prisma/schema.prisma)
[![License: Proprietary](https://img.shields.io/badge/License-Portfolio%20Only%20%7C%20All%20Rights%20Reserved-64748b)](LICENSE)

**Live Demo:** [https://kavling.edawg.my.id/](https://kavling.edawg.my.id/) *(includes 1-Click Quick-Login Demo Switcher across all roles; demo data resets daily)*

**LokaKavling** (`PT Loka Properti Nusantara`) is an end-to-end **Property Developer & Kavling Management ERP** engineered to digitize residential land & housing development operations—from unit inventory, sales pipelines, SPK construction & contractor payroll, Indonesian tax compliance (PPh Final & PPN), to dedicated portals for Agents, Banks, and Customers.

Built as an engineering portfolio showcase demonstrating **Backend Clean Architecture (Controller → Use Case → Repository)**, **Dynamic Role-Based Access Control (RBAC)**, **Multi-Portal Architecture**, **Real-Time Socket.IO Notifications**, and a **Feature-Based React 19 + TypeScript** frontend.

---

## Screenshots

> Captured from the local Docker/Nginx build. Place screenshots in `docs/screenshots/`.

| Public Landing Page | 1-Click Quick-Login Demo Switcher |
| :---: | :---: |
| ![Landing Page](docs/screenshots/01-landing.png) | ![Login Demo Switcher](docs/screenshots/02-login.png) |

| Executive Dashboard | Kavling & Sales Management |
| :---: | :---: |
| ![Executive Dashboard](docs/screenshots/03-dashboard.png) | ![Kavling & Sales](docs/screenshots/04-kavling-sales.png) |

| SPK & Project Progress | Finance, Tax & Customer Portal |
| :---: | :---: |
| ![SPK & Project](docs/screenshots/05-spk-project.png) | ![Customer Portal](docs/screenshots/06-customer-portal.png) |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend API** | Node.js, Express 5, TypeScript, Prisma ORM 6.19, Zod, JWT (`jsonwebtoken`), `bcrypt`, `pino`, `socket.io`, `multer` |
| **Document & Export** | `pdfkit`, `pdf-lib`, `pdfjs-dist`, `exceljs`, `xlsx`, `qrcode`, `sharp` (PDF SPR, Surat Pernyataan, Excel & QR Verification) |
| **Frontend Web** | React 19, TypeScript, Vite 7, Tailwind CSS v4, TanStack Query v5, React Router v7, `react-i18next` (ID/EN), Recharts, Framer Motion, Lucide Icons |
| **Database** | MySQL 8.0 (`mysql:8.0` with `Asia/Jakarta` timezone), Prisma Migrate & Idempotent WIB-Relative Demo Seeder |
| **Storage & Media** | Local Storage (`uploads/seed/` offline demo assets + `uploads/user/` authenticated uploads with magic-byte validation), optional Cloudinary / R2 |
| **Integrations (Optional)** | Google Vision & Gemini AI, Telegram Bot (`telegraf`), Nodemailer, Sentry |
| **Infrastructure** | Docker, Docker Compose, Nginx Alpine (SPA fallback + `/api/` & `/socket.io/` reverse proxy) |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Web Client (React 19 + TypeScript + Vite 7)"]
        PUBLIC["Public Landing & QR Verify<br/>(/, /verify/:id)"]
        INTERNAL["Internal ERP Portal<br/>(/dashboard, /kavling, /penjualan, /spk, /finance)"]
        PORTALS["External Portals<br/>(/agent-login, /customer-login, /portal)"]
    end

    subgraph Edge["Nginx Reverse Proxy (:5173 -> :80)"]
        NGINX["Nginx Alpine<br/>SPA Fallback + /api/ & /socket.io/ Proxy"]
    end

    subgraph Backend["Express 5 Clean Architecture API (:3000)"]
        CTRL["Controllers & Middlewares<br/>(JWT Auth, Dynamic RBAC, Zod Validation, Rate Limit)"]
        SVC["Use Cases + Domain Rules<br/>(Sales, SPK/Termin, Tax PPh/PPN, PDF/QR, Socket.IO)"]
        REPO["Repositories<br/>(Prisma ORM Queries & Transactions)"]
    end

    subgraph Data["Persistence & Optional Integrations"]
        MYSQL[("MySQL 8.0 (:3306)<br/>TZ=Asia/Jakarta")]
        EXT["Optional Fallbacks<br/>(Cloudinary/R2, Gemini AI, Telegram, SMTP)"]
    end

    Client --> NGINX
    NGINX -- "/api/v1 & /socket.io" --> CTRL
    CTRL --> SVC --> REPO
    REPO --> MYSQL
    SVC -. "Graceful Demo Fallback" .-> EXT
```

### End-to-End Property & Construction Business Flow

```mermaid
flowchart LR
    A["1. Master Kavling<br/>(Perumahan, Zona, Harga)"] --> B["2. Penjualan & Booking<br/>(Cash, Bertahap, KPR)"]
    B --> C["3. Tagihan & Pembayaran<br/>(Cicilan, Bank KPR, Notaris)"]
    B --> D["4. SPK & Proyek<br/>(Mandor, Tukang, Termin, Kasbon)"]
    D --> E["5. Verifikasi Lapangan<br/>(Pengawas & Progress %%)"]
    C --> F["6. Perpajakan & Komisi<br/>(PPh Final, PPN, Fee Agent)"]
    E --> G["7. Serah Terima & Portal<br/>(Customer Portal & QR Verify)"]
```

---

## Key Engineering Highlights

- **Clean Architecture (`Controller → Use Case → Repository`):**
  - Clear separation of concerns in `backend/src/` between HTTP transport (`presentation/`, `middlewares/`), business flows (`application/usecases/`), pure calculation rules (`domain/`), and persistence (`infrastructure/` via Prisma ORM).
  - Centralized error handling, Zod request validation, structured `pino` logging, and security hardening (`helmet`, `hpp`, `express-rate-limit`).
- **Dynamic Role-Based Access Control (RBAC):**
  - Granular `RolePermission` matrix stored in MySQL and enforced on both backend middleware and frontend route/sidebar guards across 9 distinct roles (`SUPERADMIN`, `ADMIN`, `FINANCE`, `MARKETING`, `MANDOR`, `PENGAWAS`, `AGENT`, `BANK`, `CUSTOMER`).
- **Multi-Portal Architecture:**
  - **Internal ERP Portal (`/login` → `/dashboard`)**: Full operational suite for management, finance, marketing, and site supervisors.
  - **Agent Portal (`/agent-login`)**: Dedicated portal for property agents to submit sales and track commission/fee disbursements.
  - **Customer Portal (`/customer-login` → `/portal`)**: Self-service portal for buyers using Phone/NIK to monitor unit billing, payment history, and construction progress.
  - **Public QR Verification (`/verify/:id`)**: Instant authenticity verification for generated SPR and official PDF documents.
- **Visual Site Plan & Bilingual UI (`ID`/`EN`):**
  - Interactive color-coded Kavling Site Plan (`/management/kavling`) and public catalog preview (`/`) with status badges (`Tersedia`, `Booking`, `Hold`, `Terjual`).
  - Full Indonesian & English (`ID`/`EN`) switching via `react-i18next` with synchronized `Asia/Jakarta` (WIB) date and currency formatting.
- **Offline Demo Assets & One-Command Reset:**
  - `backend/scripts/generateDemoAssets.ts` generates 135+ offline demo files (logos, site plans, unit photos, mock ID/tax docs, payment receipts, PDFs) under `uploads/seed/`, cleanly separated from user uploads (`uploads/user/`).
  - External services (Cloudinary, Cloudflare R2, Gemini AI, Google Vision, Telegram Bot, SMTP, Sentry) degrade gracefully with safe fallbacks when credentials are omitted.
- **1-Click Quick-Login Demo Switcher:**
  - Built-in demo switcher on `/login`, `/agent-login`, and `/customer-login` backed by an idempotent Prisma seeder (`backend/prisma/seed.ts`).

---

## Two-Minute Tour

1. Open [`/login`](https://kavling.edawg.my.id/login) and click **Mandor Proyek**. Under **Proyek → SPK**, open **Ajukan kasbon** to see how a foreman requests wages or materials against a contract.
2. Log out, enter as **Pengawas Proyek**, then **Admin**, then **Finance**. The same request moves through **Persetujuan Kasbon** twice and ends in **Bayar SPK**. The badge counts in the sidebar follow it.
3. As **Admin**, open **Manajemen → Kavling → Site Plan Visual** and click a plot to see its buyer, documents, and status.
4. As **Customer** (`/customer-login`), see the same unit from the buyer's side: bills, payment proof, and building progress.

---

## Demo Accounts

All seeded accounts use the uniform password: **`Password123!`** (except Customer Portal which uses Phone + NIK).

| Role | Name | Email / Username | Scope |
| :--- | :--- | :--- | :--- |
| **SUPERADMIN** | Super Admin | `superadmin@lokakavling.example.com` | Full access to all modules, users & role permissions |
| **ADMIN** | Arga Pratama | `admin@lokakavling.example.com` | Kavling, sales, SPK, notary & master data |
| **FINANCE** | Sari Wijaya | `finance@lokakavling.example.com` | Payment approval, billing, tax, SPK termin & agent fees |
| **MARKETING** | Dina Marketing | `marketing@lokakavling.example.com` | Sales pipeline, customer data, agents & marketing reports |
| **MANDOR** | H. Surya Mandor | `mandor@lokakavling.example.com` | Project progress input, cash advance (kasbon) & worker wages |
| **PENGAWAS** | Rudi Pengawas | `pengawas@lokakavling.example.com` | Field progress verification & project kasbon approval |
| **AGENT** | Rizky Pratama | `agent@lokakavling.example.com` | Agent sales transactions & commission monitoring (`/agent-login`) |
| **BANK** | Andi KPR BRI | `bank@lokakavling.example.com` | KPR document monitoring, sales progress & bank disbursement |
| **CUSTOMER** | Budi Hartono | `081234567890` / NIK `3201010101900001` | Customer portal: unit status, billing & house progress (`/customer-login`) |

---

## Getting Started

### Option 1: Docker Compose (Recommended)

Run the entire stack (MySQL 8.0, Express Backend, Nginx + React Frontend) with a single command:

```bash
# 1. Build and start all services
docker compose up -d --build

# 2. Run migrations, generate offline demo assets, and seed demo data
npm run demo:reset
```

Once running, open:
- **Frontend & Landing Page:** `http://localhost:5173`
- **Backend API:** `http://localhost:3000`

### Option 2: Local Development

**Prerequisites:** Node.js 20+, MySQL 8.0+

1. **Backend Setup**
   ```bash
   cd backend
   cp .env.example .env
   # Update DATABASE_URL in .env to point to your local MySQL instance
   npm install
   npx prisma migrate deploy
   npm run seed
   npm run dev
   ```

2. **Frontend Setup**
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```

---

## Tests & Checks

```bash
# Backend: needs backend/.env.test with DATABASE_URL (a separate test database) and JWT_SECRET
cd backend
npx prisma generate
npx prisma migrate deploy   # with DATABASE_URL pointing at the test database
npx tsc --noEmit && npm run lint && npm test -- --run

# Frontend
cd frontend
npm run lint && npm run i18n:check && npm test && npm run build
```

Integration tests only clear the database when `ALLOW_TEST_DB_CLEAR=true`. CI runs the same steps on every push and pull request (`.github/workflows/ci.yml`).

---

## License

Copyright (c) 2026 Muhammad Ridho. All rights reserved.  
This repository is published as a **portfolio showcase only**. See [LICENSE](LICENSE) for full terms.
