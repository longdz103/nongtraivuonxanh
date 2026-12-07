from sqlalchemy import select

from app.models.user import User
from scripts import create_admin
from tests.conftest import make_user


def _token(api, ident="ann", pw="matkhau123"):
    r = api.post("/api/v1/auth/login", json={"identifier": ident, "password": pw})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['tokens']['accessToken']}"}


def test_me_with_real_token(api, db):
    make_user(db, username="ann")
    r = api.get("/api/v1/me", headers=_token(api))
    assert r.status_code == 200
    b = r.json()
    assert b["role"] == "customer" and b["username"] == "ann" and b["hasPassword"] is True and b["phone"] == "0912345678"


def test_staff_me_allowed(api, db):
    make_user(db, username="banhang", role="sales")
    r = api.get("/api/v1/me", headers=_token(api, "banhang"))
    assert r.status_code == 200 and r.json()["role"] == "sales"


def test_customer_blocked_from_admin(api, db):
    make_user(db, username="ann")
    assert api.get("/api/v1/admin/orders", headers=_token(api)).status_code == 403


def test_locked_after_issue_rejected_next_request(api, db):
    u = make_user(db, username="ann")
    h = _token(api)
    u.status = "locked"
    db.commit()
    r = api.get("/api/v1/me", headers=h)
    assert r.status_code == 403 and r.json()["code"] == "ACCOUNT_DISABLED"


def test_garbage_token(api):
    assert api.get("/api/v1/me", headers={"Authorization": "Bearer abc"}).status_code == 401


def test_admin_creates_staff_then_staff_logs_in(api, db):
    make_user(db, username="quantri", role="admin", phone="0900000001")
    h = _token(api, "quantri")
    body = {"fullName": "Kho Một", "username": "kho1", "phone": "0900000002", "role": "warehouse", "tempPassword": "tam12345"}
    r = api.post("/api/v1/admin/staff", json=body, headers=h)
    assert r.status_code == 201 and r.json()["role"] == "warehouse" and r.json()["username"] == "kho1"
    assert api.post("/api/v1/admin/staff", json=body, headers=h).status_code == 409
    assert api.get("/api/v1/me", headers=_token(api, "kho1", "tam12345")).json()["role"] == "warehouse"


def test_admin_cannot_create_customer_via_staff(api, db):
    make_user(db, username="quantri", role="admin", phone="0900000001")
    body = {"fullName": "X Y", "username": "xy1", "phone": "0900000003", "role": "customer", "tempPassword": "tam12345"}
    r = api.post("/api/v1/admin/staff", json=body, headers=_token(api, "quantri"))
    assert r.status_code == 422 and "role" in r.json()["fieldErrors"]


def test_create_admin_cli(db):
    argv = ["--username", "boss", "--phone", "0900000009", "--full-name", "Chủ cửa hàng", "--password", "boss1234"]
    code = create_admin.main(argv, session=db)
    assert code == 0
    u = db.scalar(select(User).where(User.username == "boss"))
    assert u is not None and u.role == "admin"
    assert create_admin.main(["--username", "boss", "--phone", "0900000008", "--full-name", "X", "--password", "boss1234"], session=db) == 1
