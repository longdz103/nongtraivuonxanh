"""
Kho: lô hàng (FEFO), sổ kho append-only, giữ hàng, phiếu nhập, phiếu hủy, kiểm kê.

Bất biến:
- stock_movements chỉ INSERT; sửa sai bằng bút toán đảo (reversal_of). PATCH/DELETE → 409 (TC-INV-*)
- tồn thực tế = SUM(qty) theo product; khả dụng = thực tế − giữ chỗ ACTIVE
- giá vốn bình quân di động cập nhật khi duyệt phiếu nhập
"""

from datetime import date, datetime

from sqlalchemy import BigInteger, Date, DateTime, Enum, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedMixin, IdMixin, TimestampMixin

MOVEMENT_TYPES = (
    "NHAP_MUA",  # nhập mua từ NCC
    "XUAT_BAN",  # xuất bán theo đơn
    "TRA_HANG",  # khách trả hàng nhập lại
    "HUY_HONG",  # hủy hàng hỏng / hết hạn
    "KIEM_KE_THUA",
    "KIEM_KE_THIEU",
    "DIEU_CHINH",  # bút toán đảo
)


class Batch(IdMixin, CreatedMixin, Base):
    __tablename__ = "batches"
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"), index=True)
    batch_code: Mapped[str] = mapped_column(String(30))
    goods_receipt_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("goods_receipts.id"))
    received_at: Mapped[datetime] = mapped_column(DateTime)
    expiry_date: Mapped[date | None] = mapped_column(Date, index=True)
    qty_received: Mapped[int] = mapped_column(Integer)
    unit_cost: Mapped[int] = mapped_column(BigInteger)


class StockMovement(IdMixin, CreatedMixin, Base):
    __tablename__ = "stock_movements"
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"), index=True)
    batch_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("batches.id"))
    type: Mapped[str] = mapped_column(Enum(*MOVEMENT_TYPES, name="movement_type"))
    qty: Mapped[int] = mapped_column(Integer, comment="dương = vào kho, âm = ra kho")
    unit_cost: Mapped[int] = mapped_column(BigInteger)
    ref_type: Mapped[str] = mapped_column(String(30))
    ref_id: Mapped[int] = mapped_column(BigInteger)
    reversal_of: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("stock_movements.id"))
    created_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    note: Mapped[str | None] = mapped_column(String(255))


class StockReservation(IdMixin, TimestampMixin, Base):
    """Giữ hàng khi đặt (COD: tới khi xác nhận/hủy; MockPay: 15 phút). Job runJobs giải phóng khi hết hạn."""

    __tablename__ = "stock_reservations"
    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id"), index=True)
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"), index=True)
    qty: Mapped[int] = mapped_column(Integer)
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    status: Mapped[str] = mapped_column(Enum("ACTIVE", "CONSUMED", "RELEASED", "EXPIRED", name="reservation_status"), default="ACTIVE")


class GoodsReceipt(IdMixin, TimestampMixin, Base):
    __tablename__ = "goods_receipts"
    code: Mapped[str] = mapped_column(String(20), unique=True)
    supplier_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("suppliers.id"))
    status: Mapped[str] = mapped_column(Enum("DRAFT", "RECEIVED", "CANCELLED", name="goods_receipt_status"), default="DRAFT")
    total_amount: Mapped[int] = mapped_column(BigInteger, default=0)
    paid_amount: Mapped[int] = mapped_column(BigInteger, default=0)
    created_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    approved_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime)


class GoodsReceiptLine(IdMixin, Base):
    __tablename__ = "goods_receipt_lines"
    goods_receipt_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("goods_receipts.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))
    batch_code: Mapped[str] = mapped_column(String(30))
    qty: Mapped[int] = mapped_column(Integer)
    unit_cost: Mapped[int] = mapped_column(BigInteger)
    expiry_date: Mapped[date | None] = mapped_column(Date)


class StockDisposal(IdMixin, TimestampMixin, Base):
    __tablename__ = "stock_disposals"
    code: Mapped[str] = mapped_column(String(20), unique=True)
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))
    batch_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("batches.id"))
    qty: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str] = mapped_column(String(255))
    value: Mapped[int] = mapped_column(BigInteger, default=0, server_default="0", comment="giá trị hủy = SL × giá vốn lúc đề nghị")
    photo_url: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(Enum("PENDING", "APPROVED", "REJECTED", name="disposal_status"), default="PENDING")
    requested_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    decided_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class Stocktake(IdMixin, TimestampMixin, Base):
    __tablename__ = "stocktakes"
    code: Mapped[str] = mapped_column(String(20), unique=True)
    status: Mapped[str] = mapped_column(Enum("DRAFT", "APPROVED", name="stocktake_status"), default="DRAFT")
    note: Mapped[str | None] = mapped_column(String(255))
    created_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    approved_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class StocktakeLine(IdMixin, Base):
    __tablename__ = "stocktake_lines"
    __table_args__ = (UniqueConstraint("stocktake_id", "product_id"),)
    stocktake_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("stocktakes.id", ondelete="CASCADE"))
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))
    system_qty: Mapped[int] = mapped_column(Integer)
    counted_qty: Mapped[int] = mapped_column(Integer)
    note: Mapped[str | None] = mapped_column(String(255))
