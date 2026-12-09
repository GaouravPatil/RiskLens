def test_simulation_requires_auth(client):
    response = client.get("/api/simulation/status")

    assert response.status_code in (401, 403)


def test_simulation_status_and_feed(client, auth_headers):
    status = client.get("/api/simulation/status", headers=auth_headers).json()
    feed = client.get("/api/simulation/feed", headers=auth_headers).json()

    assert status["active"] is False
    assert set(status) == {
        "active",
        "events_generated",
        "events_per_sec",
        "uptime_seconds",
    }
    assert feed["active"] is False
    assert isinstance(feed["feed"], list)


def test_batch_inserts_requested_records(client, auth_headers):
    before = client.get(
        "/api/simulation/status", headers=auth_headers
    ).json()["events_generated"]

    response = client.post(
        "/api/simulation/batch",
        json={"count": 2, "anomaly_ratio": 1.0},
        headers=auth_headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["inserted_count"] == 2
    assert len(body["new_items"]) == 2

    after = client.get(
        "/api/simulation/status", headers=auth_headers
    ).json()["events_generated"]
    assert after == before + 2
