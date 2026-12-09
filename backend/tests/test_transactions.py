import pytest


@pytest.mark.parametrize("path", ["/api/transactions/", "/api/transactions/1"])
def test_transaction_reads_require_auth(client, path):
    assert client.get(path).status_code == 401


def test_auditor_can_read_transactions(client, auditor_headers):
    response = client.get("/api/transactions/", headers=auditor_headers)
    assert response.status_code == 200
    rows = response.json()
    assert {row["transaction_code"] for row in rows} >= {
        "T900001", "T900002", "T900003", "T900004",
    }
    order = [(row["transaction_timestamp"], row["transaction_id"]) for row in rows]
    assert order == sorted(order, reverse=True)
    first = rows[0]
    detail = client.get(
        f"/api/transactions/{first['transaction_id']}", headers=auditor_headers
    )
    assert detail.status_code == 200
    assert detail.json() == first


@pytest.mark.parametrize(("identifier", "expected"), [("unknown", 422), ("-1", 404)])
def test_transaction_lookup_errors(client, auth_headers, identifier, expected):
    response = client.get(f"/api/transactions/{identifier}", headers=auth_headers)
    assert response.status_code == expected
