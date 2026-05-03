# 🚢 Logistics ERP — Port-to-Door SaaS

A comprehensive Port-to-Door Logistics ERP SaaS platform built with React, Node.js, and PostgreSQL. It manages the complete shipment lifecycle from port arrival to final invoicing and container return.

## 🌟 Key Features

- **Multi-Tenant Architecture**: Secure row-level isolation for different logistics companies.
- **Job Lifecycle Management**: Automated status transitions and document verification.
- **Department Dashboards**: Specialized views for Clearing, Transport, Returns, and Finance staff.
- **Production Grade**: 
    - Automated overdue container detection (Cron).
    - Email notifications for status changes and alerts.
    - Comprehensive audit logging with JSON diffs.
    - Real-time financial KPIs and reporting.

## 🛠️ Tech Stack

- **Frontend**: React 18, Vite, TailwindCSS, React Query, React Router.
- **Backend**: Node.js, Express, TypeScript, Prisma ORM, Zod.
- **Database**: PostgreSQL.
- **Infrastructure**: Docker & Docker Compose.

## 🚀 Getting Started

### Prerequisites

- Docker and Docker Compose
- Node.js 20+ (if running locally)

### Option 1: Quick Start with Docker

The easiest way to run the entire stack:

```bash
docker-compose up --build
```

- **Frontend**: http://localhost
- **Backend API**: http://localhost:3000/api/v1
- **Database**: localhost:5433

### Option 2: Local Development

#### 1. Setup Database
Start a local PostgreSQL instance on port 5433 or update the `DATABASE_URL` in `.env`.

#### 2. Backend Setup
```bash
cd backend
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

#### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

## 🏗️ Architecture Summary

The project follows a **Modular Monolith** pattern with a strict 4-layer architecture in the backend:
1. **API Layer**: Express routes and controllers.
2. **Service Layer**: Business logic and cross-module orchestration.
3. **Repository Layer**: Data access via Prisma with auto-tenancy filtering.
4. **Schema Layer**: Runtime validation using Zod.

## 📜 Business Rules

- **R1 - Money**: All monetary values are stored as integer cents to avoid floating-point errors.
- **R2 - Tenancy**: Every query is scoped to a `tenantId`.
- **R3 - Status**: All transitions are validated by a central `StatusEngine`.
- **R4 - Soft Deletes**: Jobs and Users are never hard-deleted.

## 📄 License

Internal Project - All Rights Reserved.
