"""Khu vực giao (2 cấp), khung giờ & sức chứa theo ngày."""

from datetime import date

from sqlalchemy import BigInteger, Boolean, Date, ForeignKey, Integer, SmallInteger, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, IdMixin, TimestampMixin


class Province(Base):
    __tablename__ = "provinces"
    code: Mapped[str] = mapped_column(String(10), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))


class Ward(Base):
    __tablename__ = "wards"
    code: Mapped[str] = mapped_column(String(40), primary_key=True)
    province_code: Mapped[str] = mapped_column(String(10), ForeignKey("provinces.code"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    served: Mapped[bool] = mapped_column(Boolean, default=False)
    express: Mapped[bool] = mapped_column(Boolean, default=False)


class DeliverySlot(IdMixin, TimestampMixin, Base):
    __tablename__ = "delivery_slots"
    code: Mapped[str] = mapped_column(String(10), unique=True, comment="08-10")
    label: Mapped[str] = mapped_column(String(20))
    start_hour: Mapped[int] = mapped_column(SmallInteger)
    end_hour: Mapped[int] = mapped_column(SmallInteger)
    capacity: Mapped[int] = mapped_column(Integer)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class SlotBooking(IdMixin, Base):
    """Số đơn đã nhận theo (ngày, khung). Tăng nguyên tử khi tạo đơn; đầy → 409 SLOT_FULL."""

    __tablename__ = "slot_bookings"
    __table_args__ = (UniqueConstraint("delivery_date", "slot_id"),)
    delivery_date: Mapped[date] = mapped_column(Date)
    slot_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("delivery_slots.id"))
    booked: Mapped[int] = mapped_column(Integer, default=0)
