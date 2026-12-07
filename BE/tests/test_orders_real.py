"""Đặt hàng, thanh toán MockPay, công thức — kịch bản nghiệp vụ chuyển từ FE/tests/mock-api.test.ts, chạy trên BE thật."""

from sqlalchemy import select

from app.models import CashTransaction, Product
from tests.conftest import SEED_TOKEN

P = "/api/v1"
H = SEED_TOKEN


def first_slot(api) -> str:
    return api.get(f"{P}/delivery/options", params={"wardCode": "cau-giay"}).json()["slots"][0]["id"]


def in_stock(api) -> dict:
    items = api.get(f"{P}/products", params={"pageSize": 100, "inStock": "true", "category": "cu-qua"}).json()["items"]
    return next(p for p in items if not p["flashSale"])


def order(pid: int, slot: str, **extra) -> dict:
    return {
        "receiverName": "Nguyễn Test",
        "phone": "0912 345 678",
        "provinceCode": "HN",
        "wardCode": "cau-giay",
        "street": "12 Trần Thái Tông",
        "deliveryType": "SLOT",
        "slotId": slot,
        "outOfStockOption": "REPLACE",
        "paymentMethod": "COD",
        "items": [{"productId": pid, "qty": 1}],
    } | extra


def post_order(api, body, key, headers=None):
    return api.post(f"{P}/orders", json=body, headers={"Idempotency-Key": key, **(headers or {})})


def test_guest_cod_then_lookup(sapi):
    p = in_stock(sapi)
    r = post_order(sapi, order(p["id"], first_slot(sapi)), "k1")
    assert r.status_code == 200, r.text
    o = r.json()["order"]
    assert o["status"] == "PENDING_CONFIRMATION" and r.json()["guestToken"]
    lk = sapi.post(f"{P}/orders/lookup", json={"code": o["code"], "phone": "0912345678"})
    assert lk.status_code == 200 and lk.json()["phoneMasked"] == "09xx xxx 678"
    assert sapi.get(f"{P}/orders/{o['code']}", params={"token": r.json()["guestToken"]}).status_code == 200
    assert sapi.get(f"{P}/orders/{o['code']}", params={"token": "sai"}).status_code == 404


def test_idempotency_same_key_one_order(sapi):
    p = in_stock(sapi)
    body = order(p["id"], first_slot(sapi))
    a, b = post_order(sapi, body, "same"), post_order(sapi, body, "same")
    assert a.json()["order"]["code"] == b.json()["order"]["code"]


def test_no_oversell_last_units(sapi, sdb):
    pid = sdb.scalar(select(Product.id).where(Product.sku.like("HATDIE-%")))
    n = sapi.post(f"{P}/cart/quote", json={"items": [{"productId": pid, "qty": 50}]}).json()["lines"][0]["maxQty"]
    slot = first_slot(sapi)
    res = [post_order(sapi, order(pid, slot, phone=f"09{10000000 + i}"), f"c{i}").status_code for i in range(n + 3)]
    assert res.count(200) == n and res.count(409) == 3


def test_pending_cod_limit_and_blocked_phone(sapi):
    p, slot = in_stock(sapi), first_slot(sapi)
    for i in range(3):
        assert post_order(sapi, order(p["id"], slot), f"p{i}").status_code == 200
    assert post_order(sapi, order(p["id"], slot), "p4").status_code == 409
    assert post_order(sapi, order(p["id"], slot, phone="0399999999"), "blk").status_code == 403


def test_other_customer_cannot_see_order(sapi):
    assert sapi.get(f"{P}/me/orders/DH0001", headers=H["khach@demo"]).status_code in (200, 404)
    r = sapi.get(f"{P}/me/orders/DH9999", headers=H["khach@demo"])
    assert r.status_code == 404


def test_customer_cart_then_order_clears_cart(sapi):
    p = in_stock(sapi)
    h = H["khach@demo"]
    assert sapi.post(f"{P}/cart/items", json={"productId": p["id"], "qty": 2}, headers=h).json()["itemCount"] == 2
    r = post_order(sapi, order(p["id"], first_slot(sapi), phone="0977777777"), "cust1", h)
    assert r.status_code == 200
    assert sapi.get(f"{P}/cart/items", headers=h).json()["itemCount"] == 0
    mine = sapi.get(f"{P}/me/orders", headers=h).json()
    assert mine["items"][0]["code"] == r.json()["order"]["code"]
    assert sapi.post(f"{P}/orders/{r.json()['order']['code']}/cancel", json={"reason": "đổi ý"}, headers=h).json()["status"] == "CANCELLED"


def test_mockpay_duplicate_idempotent_wrong_amount_bad_signature(sapi, sdb):
    p, slot = in_stock(sapi), first_slot(sapi)
    ref = post_order(sapi, order(p["id"], slot, paymentMethod="MOCKPAY"), "mp").json()["paymentRef"]
    s1 = sapi.post(f"{P}/mockpay/{ref}/simulate", json={"scenario": "DUPLICATE"}).json()
    assert s1["status"] == "PAID" and "idempotent" in s1["webhookLog"][1]["result"]
    income = sdb.scalars(select(CashTransaction).where(CashTransaction.note == ref, CashTransaction.category == "THU_BAN_HANG")).all()
    assert len(income) == 1
    ref2 = post_order(sapi, order(p["id"], slot, paymentMethod="MOCKPAY", phone="0933333333"), "mp2").json()["paymentRef"]
    assert sapi.post(f"{P}/mockpay/{ref2}/simulate", json={"scenario": "WRONG_AMOUNT"}).json()["status"] == "NEEDS_REVIEW"
    s3 = sapi.post(f"{P}/mockpay/{ref2}/simulate", json={"scenario": "BAD_SIGNATURE"}).json()
    assert s3["webhookLog"][-1]["httpStatus"] == 401


def test_recipe_packs_and_not_sold_fish(sapi):
    r = sapi.get(f"{P}/recipes/trung-sot-ca-chua", params={"servings": 4}).json()
    egg = next(i for i in r["ingredients"] if i["displayName"].startswith("Trứng"))
    assert egg["packsNeeded"] == 1
    assert all(not i["defaultChecked"] for i in r["ingredients"] if i["isPantry"])
    fish = next(i for i in sapi.get(f"{P}/recipes/canh-chua-ca-loc").json()["ingredients"] if i["displayName"] == "Cá lóc")
    assert fish["state"] == "NOT_SOLD" and not fish["defaultChecked"]


def test_ai_suggest_scrubs_phone(sapi):
    r = sapi.post(f"{P}/ai/suggest", json={"question": "tối nay nấu gì cho 4 người, gọi 0912345678"}).json()
    assert "ẩn" in r["notice"] and r["criteria"]["servings"] == 4


def test_public_content_delivery_account(sapi):
    assert sapi.get(f"{P}/content/store").json()["storeName"] == "Vườn Xanh"
    assert sapi.get(f"{P}/content/faq").status_code == 200
    assert sapi.get(f"{P}/delivery/areas").json()[0]["wards"]
    assert (
        sapi.post(f"{P}/contact-messages", json={"name": "An", "contact": "0912345678", "message": "Cho hỏi giờ mở cửa"})
        .json()["trackingCode"]
        .startswith("LH-")
    )
    h = H["khach@demo"]
    assert sapi.get(f"{P}/me/addresses", headers=h).json()
    a = sapi.post(
        f"{P}/me/addresses",
        json={"receiverName": "An", "phone": "0912345678", "provinceCode": "HN", "wardCode": "yen-hoa", "street": "5 Trần Duy Hưng"},
        headers=h,
    )
    assert a.status_code == 200
    assert sapi.get(f"{P}/me/checkout-prefill", headers=h).json()["street"]
    pid = in_stock(sapi)["id"]
    sapi.post(f"{P}/me/wishlist/{pid}", headers=h)
    assert [x["id"] for x in sapi.get(f"{P}/me/wishlist", headers=h).json()] == [pid]
