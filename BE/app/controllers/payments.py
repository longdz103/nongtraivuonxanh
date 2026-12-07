"""Controller · Thanh toán (MockPay / VietQR). Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Header, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.schemas.order import PaymentCreateIn
from app.services import payments_service

router = APIRouter(tags=["Thanh toán (MockPay / VietQR)"])


@router.post(
    "/payments", summary="Tạo phiên thanh toán MockPay cho đơn, giữ hàng 15 phút", description="Quyền: khách vãng lai hoặc đã đăng nhập"
)
def create_payment(
    payload: PaymentCreateIn,
    idempotency_key: str = Header(alias="Idempotency-Key"),
    user: CurrentUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return payments_service.create_payment(db, payload, user, idempotency_key)


@router.get("/mockpay/{ref}", summary="Trang cổng MockPay: thông tin phiên", description="Quyền: công khai")
def get_mockpay_session(ref: str, request: Request, db: Session = Depends(get_db)):
    return payments_service.get_mockpay_session(db, ref, dict(request.query_params))


@router.post(
    "/mockpay/{ref}/simulate",
    summary="Giả lập kịch bản: SUCCESS, FAIL, CANCEL, DUPLICATE, WRONG_AMOUNT, BAD_SIGNATURE, LATE, REPLAY_OLD",
    description="Quyền: công khai",
)
def simulate_mockpay(ref: str, payload: dict[str, Any] = Body(default_factory=dict), db: Session = Depends(get_db)):
    return payments_service.simulate_mockpay(db, ref, payload)


@router.post(
    "/payments/mockpay/webhook",
    summary="Webhook MockPay: HMAC-SHA256 raw body, timestamp ±5 phút, nonce, idempotent theo paymentRef",
    description="Quyền: webhook (HMAC)",
)
async def mockpay_webhook(
    request: Request, x_mockpay_signature: str | None = Header(default=None, alias="X-MockPay-Signature"), db: Session = Depends(get_db)
):
    from app.core import webhook

    raw = await request.body()  # HMAC trên RAW body — đọc trước khi parse JSON
    event = webhook.verify(raw, x_mockpay_signature)
    return payments_service.mockpay_webhook(db, event)
