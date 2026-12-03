from fastapi import Request
from app.services.auth import hash_password, verify_password
from app.services.rate_limit import RateLimiter


def test_password_hashing_uses_salted_scrypt():
    pw = "SuperSecret123!"
    h1 = hash_password(pw)
    h2 = hash_password(pw)
    assert h1 != pw
    assert h1 != h2  # unique random salt per hash
    assert verify_password(pw, h1) is True
    assert verify_password("wrong-password", h1) is False


def test_register_login_and_patient_ownership_isolation(client):
    # Register User A
    reg_a = client.post(
        "/api/v1/auth/register",
        json={"email": "alice@example.com", "full_name": "Alice", "password": "Password123!"},
    )
    assert reg_a.status_code == 201
    token_a = reg_a.json()["access_token"]

    # Register User B
    reg_b = client.post(
        "/api/v1/auth/register",
        json={"email": "bob@example.com", "full_name": "Bob", "password": "Password123!"},
    )
    assert reg_b.status_code == 201
    token_b = reg_b.json()["access_token"]

    # /auth/me works with token and rejects without token
    assert client.get("/api/v1/auth/me").status_code == 401
    me_a = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"})
    assert me_a.status_code == 200
    assert me_a.json()["email"] == "alice@example.com"

    # User A creates a private patient
    p_res = client.post(
        "/api/v1/patients",
        json={"display_name": "Alice Private", "age": 30},
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert p_res.status_code == 201
    pid = p_res.json()["id"]

    # User B cannot access User A's patient (403 Forbidden)
    forbidden = client.get(
        f"/api/v1/patients/{pid}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert forbidden.status_code == 403

    # User A can access their own patient
    ok = client.get(
        f"/api/v1/patients/{pid}",
        headers={"Authorization": f"Bearer {token_a}"},
    )
    assert ok.status_code == 200


def test_rate_limiter_blocks_excess_requests():
    limiter = RateLimiter(max_requests_per_minute=2)
    scope = {"type": "http", "client": ("127.0.0.1", 12345), "headers": []}
    req = Request(scope)
    limiter.check(req)
    limiter.check(req)
    try:
        limiter.check(req)
        assert False, "Expected 429 HTTPException"
    except Exception as exc:
        assert getattr(exc, "status_code", None) == 429
