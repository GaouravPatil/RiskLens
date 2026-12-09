# RiskLens — Financial Risk Monitoring & Investigation Platform

RiskLens is a full-stack risk management platform designed for monitoring financial transactions and access logs, scoring risks, and managing analyst investigations.

---

## REST API

See the [endpoint reference](backend/API.md) for authentication, filters, examples, and error responses.

## Interface

The dashboard uses a light, sidebar-based layout with four views:

- **Cases** — search and filter the risk queue, open a case to see its evidence and status history, and update its status if your role allows it.
- **Live activity** — start or stop the simulator, insert sample transactions and risk events, and watch the live feed.
- **Analytics** — severity mix, score distribution, entity breakdown, and detection volume over time.
- **Audit trail** — the latest reviewed cases with reviewer, timestamp, and summary.

The layout adapts to smaller screens, with the case detail panel moving above the queue on mobile.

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
                               │  • Demo Data Simulator    │
                               └─────────────┬─────────────┘
                                             │ REST API (Vite env)
                                             ▼
                               ┌───────────────────────────┐
                               │  React 19 + Vite Frontend │
                               │  • Case review workflow   │
                               │  • Analytics              │
                               │  • Live activity          │
                               │  • Audit trail            │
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

The app runs at `http://localhost:5173/RiskLens/`. API docs are available at
`http://127.0.0.1:8000/docs` once the backend is running.

---

## Demo User Accounts

Sign in with either the user code or email. The demo password is the same
for every account: `Password123!`.

| User code | Email | Password | Role |
|---|---|---|---|
| `U10001` | `rahul@example.com` | `Password123!` | ADMIN |
| `U10002` | `priya@example.com` | `Password123!` | RISK_MANAGER |
| `U10003` | `amit@example.com` | `Password123!` | RISK_ANALYST |
| `U10004` | `sneha@example.com` | `Password123!` | AUDITOR |

`ADMIN`, `RISK_MANAGER`, and `RISK_ANALYST` can change a case status. The
`AUDITOR` account has read-only access.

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
│   │       └── simulation.py # Stream + batch demo data API
│   ├── .env.example
│   └── requirements.txt
├── database/
│   ├── analytics/            # SQL risk detection & scoring rules
│   ├── etl/                  # Raw CSV staging & core loading
│   ├── migrations/           # Schema migration scripts
│   ├── schema.sql            # Complete DB DDL definition
│   └── seed.sql              # Seed users & initial data
├── data_generator/           # Python synthetic dataset generator
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # Dashboard shell & case workflow
│   │   ├── components/       # Login, charts, feeds, simulator UI
│   │   └── services/         # API client & role permissions
│   ├── .env.example
│   ├── index.html
│   └── package.json
└── README.md
```
