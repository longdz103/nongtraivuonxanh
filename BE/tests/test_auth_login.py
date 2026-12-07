from datetime import datetime, timedelta

import pytest

from tests.conftest import make_user

REG = "/api/v1/auth/register"
LOGIN = "/api/v1/auth/login"
BASE = {"fullName": "Bình", "username": "binh", "phone": "0987654321", "password": "matkhau123"}


def test_register_ok(api):
    r = api.post(REG, json={"fullName": "Nguyễn An", "username": "An.Nguyen", "phone": "+84 912 345 678", "password": "matkhau123"})
    assert r.status_code == 201
    b = r.json()
    assert b["user"]["username"] == "an.nguyen"
    assert b["user"]["phone"] == "0912345678"
    assert b["user"]["role"] == "customer"
    assert b["user"]["fullName"] == "Nguyễn An"
    assert b["tokens"]["accessToken"] and b["tokens"]["refreshToken"] and b["tokens"]["expiresIn"] == 1800


def test_register_email_optional_but_stored_lowercase(api):
    r = api.post(REG, json=BASE | {"email": "Binh@X.vn"})
    assert r.status_code == 201 and r.json()["user"]["email"] == "binh@x.vn"


@pytest.mark.parametrize(
    ("field", "payload"),
    [("username", {"username": "ANN"}), ("phone", {"phone": "0912-345-678"}), ("email", {"email": "A@x.vn"})],
)
def test_register_conflict(api, db, field, payload):
    make_user(db, username="ann", phone="0912345678", email="a@x.vn")
    r = api.post(REG, json=BASE | payload)
    assert r.status_code == 409
    assert r.json()["code"] == "CONFLICT"
    assert field in r.json()["fieldErrors"]


def test_register_reports_all_conflicts_at_once(api, db):
    make_user(db, username="ann", phone="0912345678")
    r = api.post(REG, json=BASE | {"username": "ann", "phone": "0912345678"})
    assert r.status_code == 409 and {"username", "phone"} <= set(r.json()["fieldErrors"])


@pytest.mark.parametrize(
    ("field", "payload"),
    [
        ("password", {"password": "abcdefgh"}),
        ("username", {"username": "a b"}),
        ("phone", {"phone": "0123"}),
        ("fullName", {"fullName": "A"}),
    ],
)
def test_register_validation(api, field, payload):
    r = api.post(REG, json=BASE | payload)
    assert r.status_code == 422
    assert field in r.json()["fieldErrors"]


@pytest.mark.parametrize("identifier", ["an", "AN", "0912345678", "+84912345678", "0912 345 678"])
def test_login_by_username_or_phone(api, db, identifier):
    make_user(db)
    r = api.post(LOGIN, json={"identifier": identifier, "password": "matkhau123"})
    assert r.status_code == 200
    assert r.json()["user"]["username"] == "an"


def test_login_updates_last_login(api, db):
    u = make_user(db)
    api.post(LOGIN, json={"identifier": "an", "password": "matkhau123"})
    db.refresh(u)
    assert u.last_login_at is not None


@pytest.mark.parametrize("ident", ["an", "khongco"])
def test_login_wrong_password_generic(api, db, ident):
    make_user(db)
    r = api.post(LOGIN, json={"identifier": ident, "password": "sai12345"})
    assert r.status_code == 401
    assert r.json()["code"] == "INVALID_CREDENTIALS"
    assert r.json()["message"] == "Sai tài khoản hoặc mật khẩu"


def test_google_only_account_cannot_password_login(api, db):
    make_user(db, username="gg", phone=None, password=None, google_sub="g-1")
    r = api.post(LOGIN, json={"identifier": "gg", "password": "matkhau123"})
    assert r.status_code == 401


def test_lock_after_5_failures_then_unlock(api, db):
    u = make_user(db)
    for _ in range(5):
        api.post(LOGIN, json={"identifier": "an", "password": "sai12345"})
    r = api.post(LOGIN, json={"identifier": "an", "password": "matkhau123"})
    assert r.status_code == 423 and r.json()["code"] == "ACCOUNT_LOCKED"
    db.refresh(u)
    u.locked_until = datetime.now() - timedelta(seconds=1)
    db.commit()
    assert api.post(LOGIN, json={"identifier": "an", "password": "matkhau123"}).status_code == 200
    db.refresh(u)
    assert u.failed_logins == 0


def test_success_resets_failure_counter(api, db):
    u = make_user(db)
    for _ in range(4):
        api.post(LOGIN, json={"identifier": "an", "password": "sai12345"})
    assert api.post(LOGIN, json={"identifier": "an", "password": "matkhau123"}).status_code == 200
    db.refresh(u)
    assert u.failed_logins == 0


def test_locked_status_account(api, db):
    make_user(db, status="locked")
    r = api.post(LOGIN, json={"identifier": "an", "password": "matkhau123"})
    assert r.status_code == 403 and r.json()["code"] == "ACCOUNT_DISABLED"


def test_rate_limit(api, db):
    make_user(db)
    codes = [api.post(LOGIN, json={"identifier": "an", "password": "matkhau123"}).status_code for _ in range(11)]
    assert codes[:10] == [200] * 10
    assert codes[10] == 429


def test_register_race_returns_409_not_500(api, db, monkeypatch):
    """Hai yêu cầu đăng ký cùng lúc: kiểm tra trùng đều qua, ràng buộc UNIQUE của DB chặn yêu cầu sau → 409."""
    from app.services import auth_service

    make_user(db, username="ann", phone="0912345678")
    monkeypatch.setattr(auth_service, "find_conflicts", lambda *a, **k: {})
    r = api.post(REG, json=BASE | {"username": "ann"})
    assert r.status_code == 409 and r.json()["code"] == "CONFLICT"
