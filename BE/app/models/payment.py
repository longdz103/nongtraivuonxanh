"""Thanh toán MockPay / VietQR và nhật ký webhook (chống replay theo nonce)."""

from datetime import datetime

from sqlalchemy import JSON, BigInteger, DateTime, Enum, ForeignKey, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedMixin, IdMixin, TimestampMixin
from app.models.order import PAYMENT_METHODS, PAYMENT_STATUSES


class Payment(IdMixin, TimestampMixin, Base):
    __tablename__ = "payments"
    payment_ref: Mapped[str] = mapped_column(String(40), unique=True, comment="MP-xxxx; khóa idempotent của webhook")
    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id"), index=True)
    method: Mapped[str] = mapped_column(Enum(*PAYMENT_METHODS, name="payment_method"))
    amount: Mapped[int] = mapped_column(BigInteger)
    status: Mapped[str] = mapped_column(Enum(*PAYMENT_STATUSES, name="payment_status"), default="PENDING", index=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime)
    bank_txn_id: Mapped[str | None] = mapped_column(String(60), unique=True, comment="VietQR: mã giao dịch ngân hàng, không trùng")
    confirmed_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime)


class PaymentWebhookEvent(IdMixin, CreatedMixin, Base):
    __tablename__ = "payment_webhook_events"
    nonce: Mapped[str] = mapped_column(String(80), unique=True)
    payment_ref: Mapped[str] = mapped_column(String(40), index=True)
    signature_ok: Mapped[bool] = mapped_column(default=False)
    http_status: Mapped[int] = mapped_column(SmallInteger)
    result: Mapped[str] = mapped_column(String(255))
    payload: Mapped[dict] = mapped_column(JSON)
