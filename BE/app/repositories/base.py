"""
Repository = tầng truy cập dữ liệu (chỉ SQL/ORM, không chứa quy tắc nghiệp vụ).
Service gọi repository; controller không gọi thẳng repository.

Ví dụ hiện thực (BE làm tiếp):

    class ProductRepository(Repository[Product]):
        model = Product

        def by_slug(self, slug: str) -> Product | None:
            return self.db.scalar(select(Product).where(Product.slug == slug, Product.status == "ACTIVE"))
"""

from typing import Any, Generic, TypeVar

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.base import Base

M = TypeVar("M", bound=Base)


class Repository(Generic[M]):
    model: type[M]

    def __init__(self, db: Session):
        self.db = db

    def get(self, id_: Any) -> M | None:
        return self.db.get(self.model, id_)

    def list(self, *, offset: int = 0, limit: int = 20, **filters: Any) -> tuple[list[M], int]:
        stmt = select(self.model).filter_by(**filters)
        total = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        rows = list(self.db.scalars(stmt.offset(offset).limit(limit)))
        return rows, total

    def add(self, obj: M) -> M:
        self.db.add(obj)
        self.db.flush()
        return obj
