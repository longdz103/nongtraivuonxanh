"""Cài đặt, nội dung, liên hệ, SĐT bị chặn, yêu cầu dữ liệu cá nhân, audit, analytics."""

from datetime import datetime

from sqlalchemy import JSON, BigInteger, DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedMixin, IdMixin, TimestampMixin


class Setting(TimestampMixin, Base):
    __tablename__ = "settings"
    key: Mapped[str] = mapped_column(String(60), primary_key=True)
    value: Mapped[dict | list | str | int | None] = mapped_column(JSON)


class ContentPage(TimestampMixin, Base):
    __tablename__ = "content_pages"
    slug: Mapped[str] = mapped_column(String(60), primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    body_md: Mapped[str] = mapped_column(Text)
    updated_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class Faq(IdMixin, TimestampMixin, Base):
    __tablename__ = "faqs"
    question: Mapped[str] = mapped_column(String(255))
    answer_md: Mapped[str] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class ContactMessage(IdMixin, TimestampMixin, Base):
    __tablename__ = "contact_messages"
    tracking_code: Mapped[str | None] = mapped_column(String(30), unique=True, comment="LH-YYYYMMDD-NNNN / KN-…")
    full_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(15))
    email: Mapped[str | None] = mapped_column(String(190))
    topic: Mapped[str] = mapped_column(String(40))
    order_code: Mapped[str | None] = mapped_column(String(20))
    message: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Enum("NEW", "IN_PROGRESS", "RESOLVED", name="contact_status"), default="NEW")
    handled_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    resolution_note: Mapped[str | None] = mapped_column(Text)


class BlockedPhone(CreatedMixin, Base):
    __tablename__ = "blocked_phones"
    phone_hash: Mapped[str] = mapped_column(String(64), primary_key=True, comment="HMAC(pepper, sđt) — không lưu số gốc")
    phone_masked: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str] = mapped_column(String(255))
    created_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class DataRequest(IdMixin, TimestampMixin, Base):
    """Yêu cầu xuất / xóa dữ liệu cá nhân (NĐ 13/2023/NĐ-CP)."""

    __tablename__ = "data_requests"
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"))
    type: Mapped[str] = mapped_column(Enum("EXPORT", "DELETE", name="data_request_type"))
    status: Mapped[str] = mapped_column(Enum("PENDING", "DONE", "REJECTED", name="data_request_status"), default="PENDING")
    resolved_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime)
    note: Mapped[str | None] = mapped_column(String(255))


class AuditLog(IdMixin, CreatedMixin, Base):
    __tablename__ = "audit_logs"
    actor_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"), index=True)
    actor_email: Mapped[str | None] = mapped_column(String(190))
    action: Mapped[str] = mapped_column(String(60), index=True, comment="order.status, phone.reveal, export.csv, …")
    entity: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[str] = mapped_column(String(40))
    before: Mapped[dict | None] = mapped_column(JSON)
    after: Mapped[dict | None] = mapped_column(JSON)
    ip: Mapped[str | None] = mapped_column(String(45))


class AnalyticsEvent(IdMixin, CreatedMixin, Base):
    __tablename__ = "analytics_events"
    name: Mapped[str] = mapped_column(String(40), index=True, comment="view_item, add_to_cart, begin_checkout, purchase, recipe_add")
    session_id: Mapped[str] = mapped_column(String(40))
    user_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    props: Mapped[dict | None] = mapped_column(JSON)
