"""Người dùng (khách + nhân viên), sổ địa chỉ, yêu thích, giỏ đã lưu."""

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, Enum, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedMixin, IdMixin, TimestampMixin

ROLES = ("admin", "sales", "warehouse", "customer")


class User(IdMixin, TimestampMixin, Base):
    """Đăng nhập bằng username/SĐT + mật khẩu (bcrypt) hoặc Google (google_sub). Chỉ có Google → username, password_hash NULL."""

    __tablename__ = "users"
    username: Mapped[str | None] = mapped_column(String(32), unique=True)  # chữ thường
    password_hash: Mapped[str | None] = mapped_column(String(255))
    google_sub: Mapped[str | None] = mapped_column(String(64), unique=True)
    email: Mapped[str | None] = mapped_column(String(190), unique=True)
    full_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(15), unique=True)  # đã chuẩn hoá (core/phone.normalize)
    role: Mapped[str] = mapped_column(Enum(*ROLES, name="user_role"), default="customer", index=True)
    status: Mapped[str] = mapped_column(Enum("active", "locked", "deleted", name="user_status"), default="active")
    analytics_consent: Mapped[bool] = mapped_column(Boolean, default=False)
    failed_logins: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    locked_until: Mapped[datetime | None] = mapped_column(DateTime)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime)


class RefreshToken(IdMixin, CreatedMixin, Base):
    """Refresh token xoay vòng: chỉ lưu SHA-256; revoked_at khác NULL = đã thu hồi."""

    __tablename__ = "refresh_tokens"
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime)
    user_agent: Mapped[str | None] = mapped_column(String(255))


class Address(IdMixin, TimestampMixin, Base):
    """Địa chỉ 2 cấp (tỉnh/thành → phường/xã) từ 01/07/2025 — không có quận/huyện."""

    __tablename__ = "addresses"
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    receiver_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(15))
    province_code: Mapped[str] = mapped_column(String(10))
    ward_code: Mapped[str] = mapped_column(String(40))
    street: Mapped[str] = mapped_column(String(255))
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)


class WishlistItem(IdMixin, TimestampMixin, Base):
    __tablename__ = "wishlist_items"
    __table_args__ = (UniqueConstraint("user_id", "product_id"),)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"))
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))


class CartItem(IdMixin, TimestampMixin, Base):
    __tablename__ = "cart_items"
    __table_args__ = (UniqueConstraint("user_id", "product_id"),)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"))
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))
    qty: Mapped[int] = mapped_column(Integer)
