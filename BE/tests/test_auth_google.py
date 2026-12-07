import pytest
from sqlalchemy import select

from app.core import google
from app.core.errors import ApiError
from app.models.user import User
from tests.conftest import make_user

URL = "/api/v1/auth/google"


@pytest.fixture
def fake_google(monkeypatch):
    claims = {"sub": "g-123", "email": "lan@gmail.com", "name": "Trần Lan", "picture": None}

    def _verify(token: str) -> dict:
        if token != "good":
            raise ApiError(401, "INVALID_GOOGLE_TOKEN", "Token Google không hợp lệ")
        return dict(claims)

    monkeypatch.setattr(google, "verify_id_token", _verify)
    return claims


def test_google_creates_customer(api, db, fake_google):
    r = api.post(URL, json={"idToken": "good"})
    assert r.status_code == 200
    u = r.json()["user"]
    assert u["role"] == "customer" and u["username"] is None and u["email"] == "lan@gmail.com" and u["fullName"] == "Trần Lan"
    assert r.json()["tokens"]["refreshToken"]


def test_google_existing_sub_same_user(api, db, fake_google):
    first = api.post(URL, json={"idToken": "good"}).json()["user"]["id"]
    second = api.post(URL, json={"idToken": "good"}).json()["user"]["id"]
    assert first == second and db.query(User).count() == 1


def test_google_rejects_staff_email(api, db, fake_google):
    staff = make_user(db, username="banhang", phone="0922222222", email="lan@gmail.com", role="sales")
    r = api.post(URL, json={"idToken": "good"})
    assert r.status_code == 403 and r.json()["code"] == "STAFF_GOOGLE_FORBIDDEN"
    db.refresh(staff)
    assert staff.google_sub is None
    assert db.scalar(select(User).where(User.google_sub == "g-123")) is None


def test_google_locked_user(api, db, fake_google):
    make_user(db, username="lan", phone="0911111111", google_sub="g-123", status="locked")
    r = api.post(URL, json={"idToken": "good"})
    assert r.status_code == 403 and r.json()["code"] == "ACCOUNT_DISABLED"


def test_google_bad_token(api, db, fake_google):
    r = api.post(URL, json={"idToken": "bad"})
    assert r.status_code == 401 and r.json()["code"] == "INVALID_GOOGLE_TOKEN"


def test_google_disabled_without_client_id(monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "google_client_id", "")
    with pytest.raises(ApiError) as e:
        google.verify_id_token("anything")
    assert e.value.status == 503 and e.value.code == "GOOGLE_DISABLED"


def test_google_does_not_link_password_account_with_unverified_email(api, db, fake_google):
    """Email lúc đăng ký không được xác minh → không tự gắn Google vào tài khoản có mật khẩu (chống chiếm tài khoản trước)."""
    attacker = make_user(db, username="ke.gian", phone="0933333333", email="lan@gmail.com", password="matkhau123")
    r = api.post(URL, json={"idToken": "good"})
    assert r.status_code == 409 and r.json()["code"] == "EMAIL_IN_USE"
    db.refresh(attacker)
    assert attacker.google_sub is None
