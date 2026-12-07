from datetime import datetime, timedelta

from sqlalchemy import select

from app.models.user import RefreshToken
from tests.conftest import make_user

LOGIN = "/api/v1/auth/login"
REFRESH = "/api/v1/auth/refresh"
LOGOUT = "/api/v1/auth/logout"
CHANGE = "/api/v1/auth/change-password"


def _login(api, ident="an", pw="matkhau123"):
    r = api.post(LOGIN, json={"identifier": ident, "password": pw})
    assert r.status_code == 200, r.text
    return r.json()["tokens"]


def test_refresh_rotates(api, db):
    make_user(db)
    rt1 = _login(api)["refreshToken"]
    r = api.post(REFRESH, json={"refreshToken": rt1})
    assert r.status_code == 200
    rt2 = r.json()["refreshToken"]
    assert rt2 != rt1 and r.json()["accessToken"] and r.json()["expiresIn"] == 1800
    again = api.post(REFRESH, json={"refreshToken": rt1})
    assert again.status_code == 401 and again.json()["code"] == "TOKEN_REUSED"


def test_reuse_revokes_all_sessions(api, db):
    make_user(db)
    rt1 = _login(api)["refreshToken"]
    rt2 = api.post(REFRESH, json={"refreshToken": rt1}).json()["refreshToken"]
    api.post(REFRESH, json={"refreshToken": rt1})  # kẻ trộm dùng lại token cũ
    assert api.post(REFRESH, json={"refreshToken": rt2}).status_code == 401


def test_refresh_unknown_token(api):
    r = api.post(REFRESH, json={"refreshToken": "khong-ton-tai"})
    assert r.status_code == 401 and r.json()["code"] == "INVALID_REFRESH_TOKEN"


def test_refresh_expired(api, db):
    make_user(db)
    rt = _login(api)["refreshToken"]
    row = db.scalar(select(RefreshToken))
    row.expires_at = datetime.now() - timedelta(seconds=1)
    db.commit()
    assert api.post(REFRESH, json={"refreshToken": rt}).status_code == 401


def test_refresh_locked_user(api, db):
    u = make_user(db)
    rt = _login(api)["refreshToken"]
    u.status = "locked"
    db.commit()
    r = api.post(REFRESH, json={"refreshToken": rt})
    assert r.status_code == 403 and r.json()["code"] == "ACCOUNT_DISABLED"


def test_logout_revokes(api, db):
    make_user(db)
    rt = _login(api)["refreshToken"]
    assert api.post(LOGOUT, json={"refreshToken": rt}).status_code == 204
    assert api.post(REFRESH, json={"refreshToken": rt}).status_code == 401


def test_logout_unknown_token_is_noop(api):
    assert api.post(LOGOUT, json={"refreshToken": "x"}).status_code == 204


def test_change_password_requires_login(api):
    assert api.post(CHANGE, json={"currentPassword": "a", "newPassword": "b"}).status_code == 401


def test_change_password_wrong_current(api, db):
    make_user(db)
    t = _login(api)
    r = api.post(
        CHANGE, json={"currentPassword": "sai12345", "newPassword": "moi12345"}, headers={"Authorization": f"Bearer {t['accessToken']}"}
    )
    assert r.status_code == 400 and r.json()["code"] == "WRONG_PASSWORD"


def test_change_password_weak(api, db):
    make_user(db)
    t = _login(api)
    r = api.post(
        CHANGE, json={"currentPassword": "matkhau123", "newPassword": "ngan"}, headers={"Authorization": f"Bearer {t['accessToken']}"}
    )
    assert r.status_code == 422 and "newPassword" in r.json()["fieldErrors"]


def test_change_password_ok_keeps_current_session_only(api, db):
    make_user(db)
    other = _login(api)  # phiên ở máy khác
    cur = _login(api)
    r = api.post(
        CHANGE,
        json={"currentPassword": "matkhau123", "newPassword": "moi12345", "refreshToken": cur["refreshToken"]},
        headers={"Authorization": f"Bearer {cur['accessToken']}"},
    )
    assert r.status_code == 204
    assert api.post(LOGIN, json={"identifier": "an", "password": "matkhau123"}).status_code == 401
    assert api.post(LOGIN, json={"identifier": "an", "password": "moi12345"}).status_code == 200
    assert api.post(REFRESH, json={"refreshToken": other["refreshToken"]}).status_code == 401
    assert api.post(REFRESH, json={"refreshToken": cur["refreshToken"]}).status_code == 200
