"""
Mọi endpoint trong app/contract.py phải tồn tại và áp đúng quyền.
Khi BE hiện thực một endpoint, nó sẽ không còn trả 501 — test vẫn qua (chỉ cần khác 404/405).
"""

import re

import pytest

from app.contract import iter_routes
from tests.conftest import ADMIN, CUSTOMER, SALES, WAREHOUSE

TOKENS = {"admin": ADMIN, "sales": SALES, "warehouse": WAREHOUSE}
ROUTES = list(iter_routes())


def concrete(path: str) -> str:
    return re.sub(r"\{(\w+)\}", lambda m: "1" if m.group(1) in ("id", "pid") else "x", path)


def headers_for(auth: str) -> dict[str, str]:
    if auth == "customer":
        return dict(CUSTOMER)
    if auth in ("public", "optional", "webhook"):
        return {}
    return dict(TOKENS[auth.split(",")[0]])


@pytest.mark.parametrize(("module", "method", "path", "func", "summary", "auth"), ROUTES, ids=[f"{r[1]} {r[2]}" for r in ROUTES])
def test_route_exists_with_allowed_identity(client, module, method, path, func, summary, auth):
    h = headers_for(auth) | {"Idempotency-Key": "test-key"}
    r = client.request(method, "/api/v1" + concrete(path), headers=h, json={} if method in ("POST", "PUT", "PATCH") else None)
    # 404 của chính endpoint (vd. bài viết không tồn tại) là hợp lệ; 404 "Not Found" mặc định của FastAPI = chưa có route
    assert r.status_code != 405 and not (r.status_code == 404 and r.json().get("message") == "Not Found"), (
        f"{method} {path} chưa đăng ký route"
    )
    assert r.status_code not in (401, 403) or auth == "webhook", f"{method} {path} chặn nhầm người được phép"
    if r.status_code == 501:
        assert r.json()["code"] == "NOT_IMPLEMENTED"


ADMIN_ROUTES = [r for r in ROUTES if r[5] not in ("public", "optional", "customer", "webhook")]


@pytest.mark.parametrize("route", ADMIN_ROUTES, ids=[f"{r[1]} {r[2]}" for r in ADMIN_ROUTES])
def test_admin_routes_require_login(client, route):
    _m, method, path, *_ = route
    r = client.request(method, "/api/v1" + concrete(path), json={} if method in ("POST", "PUT", "PATCH") else None)
    assert r.status_code == 401


def test_warehouse_cannot_touch_finance(client):
    """TC-NAV-04 phía BE: nhân viên kho vào Tiền bị chặn."""
    r = client.get("/api/v1/admin/finance/accounts", headers=WAREHOUSE)
    assert r.status_code == 403
    assert r.json()["code"] == "FORBIDDEN"


def test_customer_cannot_use_admin(client):
    assert client.get("/api/v1/admin/orders", headers=CUSTOMER).status_code == 403


def test_create_order_validates_phone(client):
    body = {
        "receiverName": "Nguyễn Kiểm Thử",
        "phone": "12345",
        "provinceCode": "HN",
        "wardCode": "cau-giay",
        "deliveryType": "SLOT",
        "paymentMethod": "COD",
        "items": [{"productId": 1, "qty": 1}],
    }
    r = client.post("/api/v1/orders", json=body, headers={"Idempotency-Key": "k1"})
    assert r.status_code == 422
    assert "phone" in r.json()["fieldErrors"]
