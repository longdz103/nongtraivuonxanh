"""Flash sale (3 phiên chợ/ngày — không có voucher, DEC-21), công thức nấu ăn, nhật ký AI."""

from datetime import datetime

from sqlalchemy import JSON, BigInteger, Boolean, DateTime, Enum, ForeignKey, Integer, Numeric, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedMixin, IdMixin, TimestampMixin


class FlashSale(IdMixin, TimestampMixin, Base):
    __tablename__ = "flash_sales"
    name: Mapped[str] = mapped_column(String(120))
    slot: Mapped[str] = mapped_column(Enum("MORNING", "AFTERNOON", "LATE", "CUSTOM", name="flash_slot"))
    starts_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    ends_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    status: Mapped[str] = mapped_column(Enum("SCHEDULED", "RUNNING", "ENDED", "STOPPED", name="flash_status"), default="SCHEDULED")
    created_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class FlashSaleItem(IdMixin, Base):
    __tablename__ = "flash_sale_items"
    flash_sale_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("flash_sales.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id"))
    sale_price: Mapped[int] = mapped_column(BigInteger)
    quota: Mapped[int] = mapped_column(Integer)
    sold: Mapped[int] = mapped_column(Integer, default=0, comment="tăng nguyên tử: UPDATE … SET sold = sold + :q WHERE sold + :q <= quota")
    per_customer_limit: Mapped[int] = mapped_column(SmallInteger, default=2)
    below_cost_approved_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class Recipe(IdMixin, TimestampMixin, Base):
    __tablename__ = "recipes"
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    name: Mapped[str] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(Text)
    dish_type: Mapped[str] = mapped_column(String(30))
    is_vegetarian: Mapped[bool] = mapped_column(Boolean, default=False)
    region: Mapped[str | None] = mapped_column(String(20))
    cook_minutes: Mapped[int] = mapped_column(SmallInteger)
    difficulty: Mapped[str] = mapped_column(String(20))
    default_servings: Mapped[int] = mapped_column(SmallInteger, default=2)
    tags: Mapped[list | None] = mapped_column(JSON)
    steps: Mapped[list] = mapped_column(JSON)
    image_url: Mapped[str | None] = mapped_column(String(500))
    tone: Mapped[str | None] = mapped_column(String(9))
    status: Mapped[str] = mapped_column(Enum("DRAFT", "PUBLISHED", "HIDDEN", name="recipe_status"), default="PUBLISHED")


class RecipeIngredient(IdMixin, Base):
    __tablename__ = "recipe_ingredients"
    recipe_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("recipes.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("products.id"), comment="NULL = nguyên liệu chưa có hàng")
    display_name: Mapped[str] = mapped_column(String(120))
    qty_per_serving: Mapped[float] = mapped_column(Numeric(10, 2))
    base_unit: Mapped[str] = mapped_column(String(10))
    display_text: Mapped[str | None] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(Enum("MAIN", "SIDE", "SEASONING", name="ingredient_role"), default="MAIN")
    is_optional: Mapped[bool] = mapped_column(Boolean, default=False)
    is_pantry: Mapped[bool] = mapped_column(Boolean, default=False, comment="gia vị nhà thường có — không trừ điểm")
    substitute_product_ids: Mapped[list | None] = mapped_column(JSON)


class AiLog(IdMixin, CreatedMixin, Base):
    __tablename__ = "ai_logs"
    question: Mapped[str] = mapped_column(String(500), comment="đã lọc SĐT/email")
    answer_source: Mapped[str] = mapped_column(Enum("AI", "RULE_FALLBACK", "BLOCKED", name="ai_source"))
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    ip_hash: Mapped[str] = mapped_column(String(64))
    meta: Mapped[dict | None] = mapped_column(JSON)
