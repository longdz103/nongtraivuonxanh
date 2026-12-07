"""Bài viết (dinh dưỡng, mẹo chọn & bảo quản, ăn theo mùa) — gắn sản phẩm và công thức liên quan."""

from datetime import datetime

from sqlalchemy import JSON, DateTime, Enum, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, IdMixin, TimestampMixin

ARTICLE_CATEGORIES = ("dinh-duong", "meo-chon-bao-quan", "an-theo-mua")


class Article(IdMixin, TimestampMixin, Base):
    __tablename__ = "articles"
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    title: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(Enum(*ARTICLE_CATEGORIES, name="article_category"), index=True)
    excerpt: Mapped[str] = mapped_column(String(300))
    body_md: Mapped[str] = mapped_column(Text)
    cover_url: Mapped[str | None] = mapped_column(String(500))
    product_ids: Mapped[list | None] = mapped_column(JSON)
    recipe_ids: Mapped[list | None] = mapped_column(JSON)
    published_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    status: Mapped[str] = mapped_column(Enum("DRAFT", "PUBLISHED", name="article_status"), default="PUBLISHED")
