"""Đơn hàng, dòng đơn, lịch sử trạng thái, phiếu bán hàng, đổi trả, khóa idempotency."""

from datetime import date, datetime

from sqlalchemy import JSON, BigInteger, Boolean, Date, DateTime, Enum, ForeignKey, Integer, SmallInteger, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import PK, Base, CreatedMixin, IdMixin, TimestampMixin

ORDER_STATUSES = (
    "PENDING_PAYMENT",
    "PENDING_CONFIRMATION",
    "CONFIRMED",
    "PREPARING",
    "SHIPPING",
    "READY_FOR_PICKUP",
    "DELIVERED",
    "DELIVERY_FAILED",
    "COMPLETED",
    "CANCELLED",
    "RETURN_REQUESTED",
    "RETURN_APPROVED",
    "RETURN_REJECTED",
)  # khớp FE src/models/order.ts → ORDER_TRANSITIONS
PAYMENT_STATUSES = ("UNPAID", "PENDING", "PAID", "FAILED", "CANCELLED", "EXPIRED", "NEEDS_REVIEW", "REFUNDED")
PAYMENT_METHODS = ("COD", "MOCKPAY", "VIETQR")
DELIVERY_TYPES = ("SLOT", "EXPRESS", "PICKUP")


class Order(IdMixin, TimestampMixin, Base):
    __tablename__ = "orders"
    code: Mapped[str] = mapped_column(String(20), unique=True, comment="DH0001…")
    customer_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"), index=True, comment="NULL = khách vãng lai")
    guest_token_hash: Mapped[str | None] = mapped_column(String(64), comment="token xem đơn của khách vãng lai (lưu hash)")
    channel: Mapped[str] = mapped_column(Enum("WEB", "GUEST", "PHONE", "COUNTER", name="order_channel"), default="WEB")
    status: Mapped[str] = mapped_column(Enum(*ORDER_STATUSES, name="order_status"), index=True)
    payment_method: Mapped[str] = mapped_column(Enum(*PAYMENT_METHODS, name="payment_method"))
    payment_status: Mapped[str] = mapped_column(Enum(*PAYMENT_STATUSES, name="payment_status"), default="UNPAID")
    receiver_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(15), index=True)
    province_code: Mapped[str] = mapped_column(String(10))
    ward_code: Mapped[str] = mapped_column(String(40))
    street: Mapped[str | None] = mapped_column(String(255))
    delivery_type: Mapped[str] = mapped_column(Enum(*DELIVERY_TYPES, name="delivery_type"))
    slot_code: Mapped[str | None] = mapped_column(String(10))
    delivery_date: Mapped[date | None] = mapped_column(Date, index=True)
    pickup_time: Mapped[str | None] = mapped_column(String(40))
    out_of_stock_option: Mapped[str] = mapped_column(Enum("REPLACE", "CALL", "REMOVE", name="oos_option"), default="REPLACE")
    note: Mapped[str | None] = mapped_column(String(500))
    subtotal: Mapped[int] = mapped_column(BigInteger)
    shipping_fee: Mapped[int] = mapped_column(BigInteger, default=0)
    vat_amount: Mapped[int] = mapped_column(BigInteger, default=0)
    total: Mapped[int] = mapped_column(BigInteger)
    cogs_amount: Mapped[int] = mapped_column(BigInteger, default=0, comment="giá vốn hàng bán, chốt khi xuất kho")
    cancel_reason: Mapped[str | None] = mapped_column(String(255))
    is_fake: Mapped[bool] = mapped_column(Boolean, default=False)
    add_count: Mapped[int] = mapped_column(SmallInteger, default=0, server_default="0", comment="số lần khách thêm món (tối đa 2)")
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime, index=True, comment="doanh thu ghi nhận khi DELIVERED (BR-FIN-06)")
    completed_at: Mapped[datetime | None] = mapped_column(DateTime)


class OrderItem(IdMixin, Base):
    __tablename__ = "order_items"
    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"), index=True)
    name: Mapped[str] = mapped_column(String(160), comment="chụp lại tên lúc đặt")
    pack_label: Mapped[str] = mapped_column(String(60))
    qty: Mapped[int] = mapped_column(Integer)
    regular_price: Mapped[int] = mapped_column(BigInteger)
    unit_price: Mapped[int] = mapped_column(BigInteger)
    is_flash_sale: Mapped[bool] = mapped_column(Boolean, default=False)
    flash_sale_item_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("flash_sale_items.id"))
    line_total: Mapped[int] = mapped_column(BigInteger)
    vat_rate: Mapped[int] = mapped_column(SmallInteger, default=0, comment="phần trăm")
    vat_amount: Mapped[int] = mapped_column(BigInteger, default=0)
    cogs_amount: Mapped[int] = mapped_column(BigInteger, default=0)
    replaced_from_product_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("products.id"))


class OrderStatusHistory(IdMixin, CreatedMixin, Base):
    __tablename__ = "order_status_history"
    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    from_status: Mapped[str | None] = mapped_column(Enum(*ORDER_STATUSES, name="order_status"))
    to_status: Mapped[str] = mapped_column(Enum(*ORDER_STATUSES, name="order_status"))
    note: Mapped[str | None] = mapped_column(String(255))
    actor: Mapped[str] = mapped_column(String(190), comment="email nhân viên / 'customer' / 'system' / 'mockpay'")


class Receipt(IdMixin, TimestampMixin, Base):
    """Phiếu bán hàng PBH-YYYYMMDD-NNNN. Đã phát hành không sửa; hủy cần lý do (void)."""

    __tablename__ = "receipts"
    code: Mapped[str] = mapped_column(String(30), unique=True)
    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id"), index=True)
    issued_at: Mapped[datetime] = mapped_column(DateTime)
    snapshot: Mapped[dict] = mapped_column(JSON, comment="bản chụp nội dung phiếu lúc phát hành")
    print_count: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(Enum("ISSUED", "VOID", name="receipt_status"), default="ISSUED")
    void_reason: Mapped[str | None] = mapped_column(String(255))
    voided_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class ReceiptCounter(Base):
    """Bộ đếm số phiếu theo ngày — SELECT … FOR UPDATE khi cấp số."""

    __tablename__ = "receipt_counters"
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    last_no: Mapped[int] = mapped_column(Integer, default=0)


class ReturnRequest(IdMixin, TimestampMixin, Base):
    __tablename__ = "return_requests"
    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id"), index=True)
    items: Mapped[list] = mapped_column(JSON, comment="[{productId, qty, reason}]")
    reason: Mapped[str] = mapped_column(String(255))
    photo_urls: Mapped[list | None] = mapped_column(JSON)
    resolution: Mapped[str] = mapped_column(Enum("REFUND", "REPLACE", name="return_resolution"), default="REFUND")
    status: Mapped[str] = mapped_column(Enum("REQUESTED", "APPROVED", "REJECTED", name="return_status"), default="REQUESTED")
    refund_amount: Mapped[int] = mapped_column(BigInteger, default=0)
    decided_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    decision_note: Mapped[str | None] = mapped_column(Text)


class IdempotencyKey(CreatedMixin, Base):
    """Header Idempotency-Key của POST /orders, /payments: cùng key → trả lại đúng response cũ."""

    __tablename__ = "idempotency_keys"
    __table_args__ = (UniqueConstraint("key", "endpoint"),)
    id: Mapped[int] = mapped_column(PK, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(80))
    endpoint: Mapped[str] = mapped_column(String(120))
    request_hash: Mapped[str] = mapped_column(String(64))
    response_status: Mapped[int] = mapped_column(SmallInteger)
    response_body: Mapped[dict] = mapped_column(JSON)
