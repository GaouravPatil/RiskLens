import os
import sys
import uuid
from pathlib import Path

import psycopg2
import pytest
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(BACKEND_DIR / ".env")

TEST_DB_NAME = f"risklens_test_{uuid.uuid4().hex[:12]}"

os.environ["DB_NAME"] = TEST_DB_NAME

from fastapi.testclient import TestClient

from app.database import close_pool
from app.main import app


def _connection_kwargs(database):
    return {
        "host": os.getenv("DB_HOST", "localhost"),
        "port": os.getenv("DB_PORT", "5432"),
        "user": os.getenv("DB_USER", "postgres"),
        "password": os.getenv("DB_PASSWORD"),
        "dbname": database,
    }


def _run_sql_files(database, *relative_paths):
    with psycopg2.connect(**_connection_kwargs(database)) as conn:
        conn.autocommit = True
        with conn.cursor() as cur:
            for relative_path in relative_paths:
                cur.execute((PROJECT_ROOT / relative_path).read_text())


def _seed_test_risk(database):
    with psycopg2.connect(**_connection_kwargs(database)) as conn:
        conn.autocommit = True
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO risklens.risk_events (
                    risk_code,
                    entity_type,
                    entity_id,
                    risk_type,
                    risk_score,
                    severity,
                    detected_at,
                    status,
                    ai_summary
                )
                VALUES (
                    'TEST-RISK-0001',
                    'TRANSACTION',
                    1,
                    'TEST_RISK',
                    95.0,
                    'critical',
                    CURRENT_TIMESTAMP,
                    'open',
                    'Synthetic risk event used by the API test suite.'
                )
                ON CONFLICT (risk_code) DO NOTHING
            """)
            cur.execute("""
                INSERT INTO risklens.risk_evidence (
                    risk_id,
                    evidence_type,
                    metric_name,
                    metric_value,
                    description
                )
                SELECT
                    risk_id,
                    'RISK_SCORE_COMPONENT',
                    'test_score',
                    95,
                    'Synthetic evidence used by the API test suite.'
                FROM risklens.risk_events
                WHERE risk_code = 'TEST-RISK-0001'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM risklens.risk_evidence
                      WHERE risk_id = risklens.risk_events.risk_id
                  )
            """)


@pytest.fixture(scope="session", autouse=True)
def test_database():
    try:
        admin = psycopg2.connect(**_connection_kwargs("postgres"))
    except psycopg2.OperationalError as exc:
        pytest.skip(f"PostgreSQL is not available: {exc}")

    admin.autocommit = True
    with admin.cursor() as cur:
        cur.execute(f'DROP DATABASE IF EXISTS "{TEST_DB_NAME}"')
        cur.execute(f'CREATE DATABASE "{TEST_DB_NAME}"')
    admin.close()

    try:
        _run_sql_files(
            TEST_DB_NAME,
            "database/schema.sql",
            "database/seed.sql",
            "database/analytics/risk_features.sql",
            "database/analytics/risk_scoring.sql",
            "database/analytics/risk_decisions.sql",
            "database/analytics/risk_events.sql",
        )
        _seed_test_risk(TEST_DB_NAME)
        yield
    finally:
        close_pool()
        admin = psycopg2.connect(**_connection_kwargs("postgres"))
        admin.autocommit = True
        with admin.cursor() as cur:
            cur.execute(
                "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                "WHERE datname = %s AND pid <> pg_backend_pid()",
                (TEST_DB_NAME,),
            )
            cur.execute(f'DROP DATABASE IF EXISTS "{TEST_DB_NAME}"')
        admin.close()


@pytest.fixture(scope="session")
def client(test_database):
    with TestClient(app) as test_client:
        yield test_client


def _login(client, username, password="Password123!"):
    response = client.post(
        "/api/auth/login",
        json={"username": username, "password": password},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


@pytest.fixture(scope="session")
def admin_token(client):
    return _login(client, "U10001")


@pytest.fixture(scope="session")
def auditor_token(client):
    return _login(client, "U10004")


@pytest.fixture
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture
def auditor_headers(auditor_token):
    return {"Authorization": f"Bearer {auditor_token}"}
