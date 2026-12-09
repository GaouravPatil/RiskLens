# RiskLens REST API

The default local base URL is `http://127.0.0.1:8000`. Open `/docs` to try the requests. Examples use illustrative records and timestamps.

Sign in with `POST /api/auth/login`, then send `Authorization: Bearer <access_token>` on protected requests. Any signed-in role can read transactions and risks. An investigation status change requires `ADMIN`, `RISK_MANAGER`, or `RISK_ANALYST`. The server takes the reviewer ID from the token.

Successful responses below use HTTP 200. All GET requests have no body. An em dash in a table means no parameter, body, or endpoint-specific error applies. A protected endpoint can return 401 for missing, invalid, or expired credentials. Database-backed endpoints can return 500 for an unexpected database failure. Application errors generally look like `{"detail":"Transaction not found"}`. FastAPI validation errors (422) have a `detail` array identifying the invalid field.

## Transactions, investigations, and health

| Method and URL | Purpose | Query parameters | JSON request body | Additional errors |
|---|---|---|---|---|
| GET `/api/transactions/` | Read all transactions, newest timestamp first, then highest ID | — | — | — |
| GET `/api/transactions/{transaction_id}` | Read one transaction by numeric database ID | — | — | 404 unknown ID, 422 non-integer ID |
| GET `/api/risks/` | Read all cases or a filtered queue, highest score first | Optional `severity`, `status`, `min_score` (number, inclusive). Supplied filters combine with AND. | — | 422 nonnumeric minimum score |
| GET `/api/risks/summary` | Get totals by severity and status and the average score across all recorded cases | — | — | — |
| GET `/api/risks/{risk_id}` | Read one case with evidence and review history, newest change first | — | — | 404 unknown ID, 422 non-integer ID |
| PATCH `/api/risks/{risk_id}/status` | Set investigation status and append a reviewer-attributed history entry in one transaction | — | `{"status":"investigating"}` | 400 unsupported status or missing reviewer record, 403 insufficient role, 404 unknown case, 422 invalid ID or malformed body |
| GET `/health` | Public process liveness check, independent of database availability | — | — | — |

Severity values are `low`, `medium`, `high`, and `critical`. Status values are `open`, `investigating`, `resolved`, and `false_positive`. The list accepts exact, lowercase matches. For example, `GET /api/risks/?severity=medium&status=open&min_score=40` returns matching rows. An unknown filter value or empty collection returns `[]`. Both collection endpoints return the full matching array without pagination.

### Example responses

**GET /api/transactions/1**

```json
{
  "transaction_id": 1, "transaction_code": "T900001", "account_id": 1,
  "transaction_timestamp": "2026-09-05T04:45:00Z", "amount": 4500,
  "currency": "INR", "merchant": "Amazon", "category": "Shopping",
  "location": "Hyderabad", "payment_method": "card", "channel": "online",
  "status": "success", "created_at": "2026-09-06T08:00:00Z"
}
```

**GET /api/transactions/** returns an array of the transaction objects above. For an empty database its response is `[]`.

**GET /api/risks/** and **GET /api/risks/?severity=medium&status=open** use the same response shape.

```json
[{
  "risk_id": 7, "risk_code": "TXN-T00100001", "entity_type": "TRANSACTION",
  "entity_id": 31, "risk_type": "TRANSACTION_RISK", "risk_score": 40,
  "severity": "medium", "detected_at": "2026-09-05T10:00:00Z",
  "status": "open", "ai_summary": "Amount and account activity contributed 40 points.",
  "reviewed_by": null, "reviewed_at": null, "reviewed_by_name": null
}]
```

**GET /api/risks/summary**

```json
{
  "total_risks": 1, "critical_risks": 0, "high_risks": 0,
  "medium_risks": 1, "low_risks": 0, "open_risks": 1,
  "investigating_risks": 0, "resolved_risks": 0, "false_positive_risks": 0,
  "average_risk_score": 40
}
```

**PATCH /api/risks/7/status** with `{"status":"investigating"}`

```json
{
  "risk_id": 7, "risk_code": "TXN-T00100001", "entity_type": "TRANSACTION",
  "entity_id": 31, "risk_type": "TRANSACTION_RISK", "risk_score": 40,
  "severity": "medium", "detected_at": "2026-09-05T10:00:00Z",
  "status": "investigating", "ai_summary": "Amount and account activity contributed 40 points.",
  "reviewed_by": 3, "reviewed_at": "2026-09-05T11:00:00Z"
}
```

**GET /api/risks/7** returns the same case fields as the PATCH response, plus the following two arrays. Evidence is shown with one example row for brevity.

```json
{
  "evidence": [{
    "evidence_id": 12, "evidence_type": "RISK_SCORE_COMPONENT",
    "metric_name": "amount_score", "metric_value": 30,
    "description": "Risk points contributed by transaction amount.",
    "created_at": "2026-09-05T10:00:00Z"
  }],
  "status_history": [{
    "history_id": 2, "old_status": "open", "new_status": "investigating",
    "reviewed_by": 3, "reviewed_by_name": "Amit Patel",
    "changed_at": "2026-09-05T11:00:00Z"
  }]
}
```

**GET /health** returns `{"status":"healthy"}`.

## Session and live activity endpoints

The frontend uses these routes for login, restoring a session, stream controls, and the live feed. None accepts query parameters. All simulation routes currently require a signed-in user, including the three simulation commands. The investigation write-role restriction applies specifically to the case status PATCH.

| Method and URL | Purpose | JSON body | Example response | Additional errors |
|---|---|---|---|---|
| GET `/` | Public service identification | — | `{"service":"RiskLens","status":"running"}` | — |
| POST `/api/auth/login` | Public login by email or user code | `{"username":"U10003","password":"Password123!"}` (local seed) | Token and user object below | 401 invalid credentials, 403 inactive account, 422 invalid body |
| GET `/api/auth/me` | Reload signed-in user and roles | — | The user object from the login example | 401 missing user, 403 inactive account |
| GET `/api/simulation/status` | Read this server process's stream state and cumulative transaction count | — | `{"active":false,"events_generated":0,"events_per_sec":2,"uptime_seconds":0}` | — |
| GET `/api/simulation/feed` | Read recent in-memory simulated activity | — | `{"active":false,"feed":[]}` | — |
| POST `/api/simulation/start` | Start background sample generation | — | `{"status":"started","active":true}` | — |
| POST `/api/simulation/stop` | Signal the generator to stop | — | `{"status":"stopped","active":false}` | — |
| POST `/api/simulation/batch` | Insert a batch and return feed items | `{"count":1,"anomaly_ratio":0}`. Count is 1–1000, ratio is 0–1. An empty object uses 20 and 0.3. | Batch example below | 422 missing or invalid body |

**Login response**

```json
{
  "access_token": "<JWT>", "token_type": "bearer",
  "user": {
    "user_id": 3, "user_code": "U10003", "full_name": "Amit Patel",
    "email": "amit@example.com", "department": "IT", "status": "active",
    "role": "RISK_ANALYST", "roles": ["RISK_ANALYST"]
  }
}
```

**Batch response**

```json
{
  "status": "success", "inserted_count": 1,
  "new_items": [{
    "timestamp": "2026-09-05T10:00:00Z", "type": "transaction",
    "code": "TX-ABC123", "amount": 4500, "merchant": "Amazon",
    "location": "Mumbai", "is_anomaly": false
  }]
}
```
