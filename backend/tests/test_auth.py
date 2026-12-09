import pytest


@pytest.mark.parametrize(
    ("username", "expected_role"),
    [
        ("rahul@example.com", "ADMIN"),
        ("U10002", "RISK_MANAGER"),
        ("U10003", "RISK_ANALYST"),
        ("U10004", "AUDITOR"),
    ],
)
def test_login_with_email_or_user_code(client, username, expected_role):
    response = client.post(
        "/api/auth/login",
        json={"username": username, "password": "Password123!"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["roles"] == [expected_role]


def test_login_rejects_bad_password(client):
    response = client.post(
        "/api/auth/login",
        json={"username": "U10001", "password": "wrong-password"},
    )

    assert response.status_code == 401


def test_login_rejects_unknown_user(client):
    response = client.post(
        "/api/auth/login",
        json={"username": "nobody@example.com", "password": "Password123!"},
    )

    assert response.status_code == 401


def test_me_requires_token(client):
    response = client.get("/api/auth/me")

    assert response.status_code in (401, 403)


def test_me_returns_authenticated_user(client, auth_headers):
    response = client.get("/api/auth/me", headers=auth_headers)

    assert response.status_code == 200
    body = response.json()
    assert body["user_code"] == "U10001"
    assert body["email"] == "rahul@example.com"
