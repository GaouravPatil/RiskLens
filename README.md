# RiskLens — Financial Risk Monitoring & Investigation Platform

RiskLens is a full-stack risk management platform designed for monitoring financial transactions and access logs, scoring risks, and managing analyst investigations.

---

## System Architecture

```
                               ┌───────────────────────────┐
                               │     Python Generator      │
                               │  (Synthetic Transactions  │
                               │      & Access Logs)       │
                               └─────────────┬─────────────┘
                                             │ CSV Ingestion
                                             ▼
                               ┌───────────────────────────┐
                               │   PostgreSQL Database     │
                               │  • ETL Staging & Core     │
                               │  • SQL Risk Analytics     │
                               └─────────────┬─────────────┘
                                             │ SQL Queries / psycopg2 pool
                                             ▼
                               ┌───────────────────────────┐
                               │      FastAPI Backend      │
                               │  • Simple JWT Session     │
                               │  • Audit Trail API        │
                               └─────────────┬─────────────┘
                                             │ REST API (Vite env)
                                             ▼
                               ┌───────────────────────────┐
                               │  React 19 + Vite Frontend │
                               │  • Real-time Dashboard    │
                               │  • Severity Distribution  │
                               │  • Role-gated Audit Flow  │
                               └───────────────────────────┘
```

---

## Quick Start

### 1. Database Setup (PostgreSQL)

Create database `risklens` and apply the schema, seed, ETL, and analytics scripts:

```bash
# Create database
createdb risklens

# Initialize database schema and demo data
psql -d risklens -f database/schema.sql
psql -d risklens -f database/seed.sql

# Run ETL & Analytics pipeline
psql -d risklens -f database/etl/staging.sql
psql -d risklens -f database/etl/load_core.sql
psql -d risklens -f database/analytics/risk_events.sql
psql -d risklens -f database/analytics/risk_features.sql
psql -d risklens -f database/analytics/risk_scoring.sql
psql -d risklens -f database/analytics/risk_decisions.sql
```

### 2. Backend Setup (FastAPI)

```bash
cd backend

# Create & activate virtual environment
python -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env

# Run server
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup (React + Vite)

```bash
cd frontend

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env

# Run development server
npm run dev
```

---

## Demo User Accounts

Sign in with either the user code or email. The demo password is the same
for every account: `Password123!`.

| Username | Email | Password | Role |
|---|---|---|---|
| `U10001` | `rahul@example.com` | `Password123!` | ADMIN |
| `U10002` | `priya@example.com` | `Password123!` | RISK_MANAGER |
| `U10003` | `amit@example.com` | `Password123!` | RISK_ANALYST |
| `U10004` | `sneha@example.com` | `Password123!` | AUDITOR |

---

## Project Structure

```
RiskLens/
├── backend/
│   ├── app/
│   │   ├── auth.py           # Password hashing & JWT tokens
│   │   ├── database.py       # Connection pool & DB helpers
│   │   ├── dependencies.py   # Auth & role verification
│   │   ├── main.py           # FastAPI entrypoint & CORS
│   │   └── routes/
│   │       ├── auth.py       # /api/auth endpoints
│   │       ├── risks.py      # /api/risks endpoints
│   │       └── simulation.py # Live demo data generation
│   └── requirements.txt
├── database/
│   ├── analytics/            # SQL risk detection & scoring rules
│   ├── etl/                  # Raw CSV staging & core loading
│   ├── migrations/           # Schema migration scripts
│   ├── schema.sql            # Complete DB DDL definition
│   └── seed.sql              # Seed users & initial data
├── data_generator/           # Python synthetic dataset generator
├── frontend/
│   ├── src/                  # React dashboard components & API client
│   ├── index.html
│   └── package.json
└── README.md
```
