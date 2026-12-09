def test_risks_require_auth(client):
    response = client.get("/api/risks/")

    assert response.status_code in (401, 403)


def test_list_risks(client, auth_headers):
    response = client.get("/api/risks/", headers=auth_headers)

    assert response.status_code == 200
    risks = response.json()
    assert isinstance(risks, list)
    assert risks

    expected_fields = {
        "risk_id",
        "risk_code",
        "entity_type",
        "entity_id",
        "risk_type",
        "risk_score",
        "severity",
        "status",
        "detected_at",
    }
    assert expected_fields <= risks[0].keys()


def test_risk_summary_matches_queue(client, auth_headers):
    risks = client.get("/api/risks/", headers=auth_headers).json()
    summary = client.get("/api/risks/summary", headers=auth_headers).json()

    assert summary["total_risks"] == len(risks)
    assert summary["critical_risks"] + summary["high_risks"] + (
        summary["medium_risks"] + summary["low_risks"]
    ) == len(risks)


def test_risk_detail_includes_evidence_and_history(client, auth_headers):
    risk = client.get("/api/risks/", headers=auth_headers).json()[0]
    response = client.get(f"/api/risks/{risk['risk_id']}", headers=auth_headers)

    assert response.status_code == 200
    detail = response.json()
    assert detail["risk_id"] == risk["risk_id"]
    assert isinstance(detail["evidence"], list)
    assert isinstance(detail["status_history"], list)


def test_risk_detail_unknown_id_returns_404(client, auth_headers):
    response = client.get("/api/risks/99999999", headers=auth_headers)

    assert response.status_code == 404


def test_update_status_records_history(client, auth_headers):
    risk = client.get("/api/risks/", headers=auth_headers).json()[0]
    risk_id = risk["risk_id"]

    response = client.patch(
        f"/api/risks/{risk_id}/status",
        json={"status": "investigating"},
        headers=auth_headers,
    )

    assert response.status_code == 200
    assert response.json()["status"] == "investigating"

    detail = client.get(f"/api/risks/{risk_id}", headers=auth_headers).json()
    assert detail["status"] == "investigating"
    assert any(
        entry["new_status"] == "investigating"
        for entry in detail["status_history"]
    )


def test_update_status_rejects_unknown_status(client, auth_headers):
    risk = client.get("/api/risks/", headers=auth_headers).json()[0]

    response = client.patch(
        f"/api/risks/{risk['risk_id']}/status",
        json={"status": "not-a-status"},
        headers=auth_headers,
    )

    assert response.status_code == 400


def test_auditor_cannot_update_status(client, auditor_headers):
    risk = client.get("/api/risks/", headers=auditor_headers).json()[0]

    response = client.patch(
        f"/api/risks/{risk['risk_id']}/status",
        json={"status": "resolved"},
        headers=auditor_headers,
    )

    assert response.status_code == 403


def test_filter_risks(client, auth_headers):
    url = "/api/risks/"
    cases = client.get(url, headers=auth_headers).json()
    case = cases[0]
    for filters in (
        {"severity": case["severity"]},
        {"status": case["status"]},
        {"severity": case["severity"], "status": case["status"]},
        {"severity": "unmatched"},
    ):
        response = client.get(url, params=filters, headers=auth_headers)
        assert response.status_code == 200
        assert response.json() == [
            row for row in cases if all(row[key] == value for key, value in filters.items())
        ]


def test_risk_filters_and_invalid_score(client, auth_headers):
    base = client.get("/api/risks/", headers=auth_headers).json()
    risk = base[0]

    filtered = client.get(
        "/api/risks/",
        params={"severity": risk["severity"], "status": risk["status"]},
        headers=auth_headers,
    )
    assert filtered.status_code == 200
    assert all(
        row["severity"] == risk["severity"] and row["status"] == risk["status"]
        for row in filtered.json()
    )

    invalid = client.get(
        "/api/risks/",
        params={"min_score": "not-a-number"},
        headers=auth_headers,
    )
    assert invalid.status_code == 422


def test_risk_scoring_views_calculate_seeded_transaction(client):
    from app.database import get_connection

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT amount_score, transaction_failure_score,
                       access_failure_score, access_activity_score,
                       risk_score, risk_level
                FROM analytics.risk_decisions
                WHERE transaction_code = 'T900004'
            """)
            result = cur.fetchone()

    assert result == (30, 0, 5, 0, 35, "LOW")


def test_status_update_rejects_missing_body(client, auth_headers):
    risk = client.get("/api/risks/", headers=auth_headers).json()[0]
    response = client.patch(
        f"/api/risks/{risk['risk_id']}/status", headers=auth_headers
    )
    assert response.status_code == 422
