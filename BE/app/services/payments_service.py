"""
Service · Thanh toán MockPay / VietQR — phiên 15 phút, webhook HMAC + nonce + idempotent theo paymentRef (chương 24).
"""

import json
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models import Order, Payment
from app.services import order_logic as ol
from app.services.common import data


def create_payment(db: Session, payload: Any, user: Any = None, idempotency_key: str = "") -> Any:
    """POST /payments — Tạo phiên thanh toán MockPay mới cho đơn đang chờ thanh toán"""
    ol.run_jobs(db)
    o = db.scalar(select(Order).where(Order.code == str(data(payload).get("orderCode") or "").upper()))
    if o is None:
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy đơn")
    if o.status != "PENDING_PAYMENT":
        raise ApiError(409, "INVALID_STATE", "Đơn không ở trạng thái chờ thanh toán")
    pay = ol.create_payment(db, o)
    o.payment_status = "PENDING"
    db.commit()
    return {"order": ol.to_order(db, o), "paymentRef": pay.payment_ref, "vietQr": None, "guestToken": ol.guest_token(o)}


def _pay(db: Session, ref: str) -> Payment:
    pay = db.scalar(select(Payment).where(Payment.payment_ref == ref))
    if pay is None:
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy phiên thanh toán")
    return pay


def get_mockpay_session(db: Session, ref: str, query: dict[str, str]) -> Any:
    """GET /mockpay/{ref} — Trang cổng MockPay: thông tin phiên"""
    ol.run_jobs(db)
    db.commit()
    return ol.mockpay_view(db, _pay(db, ref))


def simulate_mockpay(db: Session, ref: str, payload: Any) -> Any:
    """POST /mockpay/{ref}/simulate — SUCCESS, FAIL, CANCEL, DUPLICATE, WRONG_AMOUNT, BAD_SIGNATURE, LATE, REPLAY_OLD"""
    pay = ol.simulate_mockpay(db, ref, str(data(payload).get("scenario") or ""))
    db.commit()
    return ol.mockpay_view(db, pay)


def mockpay_webhook(db: Session, event: dict[str, Any]) -> Any:
    """POST /payments/mockpay/webhook — chữ ký + timestamp đã kiểm ở controller (core/webhook.verify); xử lý nonce → đơn"""
    raw = json.dumps(event, ensure_ascii=False)
    status, result = ol.handle_webhook(db, raw, ol.sign(raw), "Webhook ngoài")
    db.commit()
    if status >= 400:
        raise ApiError(status, "WEBHOOK_REJECTED", result)
    return {"ok": True, "result": result}
