"""Danh mục (quầy → nhóm), nhà cung cấp, sản phẩm, lịch sử giá, đánh giá."""

from datetime import datetime

from sqlalchemy import JSON, BigInteger, Boolean, DateTime, Enum, ForeignKey, Integer, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedMixin, IdMixin, TimestampMixin

TAX_CATEGORIES = ("NONG_SAN_TUOI", "NONG_SAN_SO_CHE", "CHE_BIEN", "KHAC")


class Category(IdMixin, TimestampMixin, Base):
    """parent_id NULL = quầy (menu cấp 1). Thêm quầy mới → menu cửa hàng tự có (TC-NAV-03)."""

    __tablename__ = "categories"
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    parent_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("categories.id"))
    note: Mapped[str | None] = mapped_column(String(255))
    track_expiry: Mapped[bool] = mapped_column(Boolean, default=True)
    min_days_left: Mapped[int] = mapped_column(SmallInteger, default=1)
    tax_category: Mapped[str] = mapped_column(Enum(*TAX_CATEGORIES, name="tax_category"), default="NONG_SAN_TUOI")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(Enum("ACTIVE", "HIDDEN", name="category_status"), default="ACTIVE")


class Supplier(IdMixin, TimestampMixin, Base):
    __tablename__ = "suppliers"
    code: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(160))
    address: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(15))
    is_importer: Mapped[bool] = mapped_column(Boolean, default=False)
    lead_time_days: Mapped[int] = mapped_column(SmallInteger, default=1)
    status: Mapped[str] = mapped_column(Enum("ACTIVE", "INACTIVE", name="supplier_status"), default="ACTIVE")


class Product(IdMixin, TimestampMixin, Base):
    """Giá bán theo gói (pack); base_per_pack để quy đổi gam/ml khi tính công thức."""

    __tablename__ = "products"
    sku: Mapped[str] = mapped_column(String(40), unique=True)
    barcode: Mapped[str | None] = mapped_column(String(20), unique=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    name: Mapped[str] = mapped_column(String(160), index=True)
    short_description: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    category_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("categories.id"), index=True)
    supplier_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("suppliers.id"))
    pack_size: Mapped[int] = mapped_column(Integer)
    pack_unit: Mapped[str] = mapped_column(String(10))
    sell_unit: Mapped[str] = mapped_column(String(20))
    pack_label: Mapped[str] = mapped_column(String(60))
    base_unit: Mapped[str] = mapped_column(String(10))
    base_per_pack: Mapped[int] = mapped_column(Integer)
    price: Mapped[int] = mapped_column(BigInteger, comment="VND, giá bán hiện hành")
    image_url: Mapped[str | None] = mapped_column(String(500))
    tone: Mapped[str | None] = mapped_column(String(9), comment="màu đại diện khi chưa có ảnh")
    origin: Mapped[str | None] = mapped_column(String(160))
    importer: Mapped[str | None] = mapped_column(String(160))
    shelf_life_text: Mapped[str | None] = mapped_column(String(120))
    storage: Mapped[str | None] = mapped_column(String(160))
    certifications: Mapped[list | None] = mapped_column(JSON)
    attributes: Mapped[dict | None] = mapped_column(JSON)
    tax_category: Mapped[str] = mapped_column(Enum(*TAX_CATEGORIES, name="tax_category"), default="NONG_SAN_TUOI")
    reorder_point: Mapped[int] = mapped_column(Integer, default=0)
    avg_cost: Mapped[int] = mapped_column(BigInteger, default=0, comment="giá vốn bình quân di động (BR-INV)")
    status: Mapped[str] = mapped_column(Enum("ACTIVE", "HIDDEN", "DISCONTINUED", name="product_status"), default="ACTIVE", index=True)


class ProductBundleItem(IdMixin, Base):
    """Thành phần của một set nấu ăn: set (sản phẩm danh mục "Set nấu ăn") gồm các sản phẩm khác × số gói."""

    __tablename__ = "product_bundle_items"
    bundle_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))
    qty: Mapped[int] = mapped_column(Integer, default=1)


class ProductPriceHistory(IdMixin, CreatedMixin, Base):
    __tablename__ = "product_price_history"
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"), index=True)
    old_price: Mapped[int] = mapped_column(BigInteger)
    new_price: Mapped[int] = mapped_column(BigInteger)
    changed_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class Review(IdMixin, TimestampMixin, Base):
    __tablename__ = "reviews"
    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id"))
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"), index=True)
    customer_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"))
    rating: Mapped[int] = mapped_column(SmallInteger)
    content: Mapped[str | None] = mapped_column(Text)
    image_urls: Mapped[list | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(Enum("PENDING", "APPROVED", "HIDDEN", name="review_status"), default="PENDING", index=True)
    reply: Mapped[str | None] = mapped_column(Text)
    replied_at: Mapped[datetime | None] = mapped_column(DateTime)
