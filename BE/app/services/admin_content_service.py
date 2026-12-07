"""
Service · Admin · Nội dung

Nội dung Markdown; FE render an toàn (không cho HTML thô).

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def list_pages(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/content/pages — Trang nội dung"""
    raise not_implemented("admin_content.list_pages")


def put_page(db: Session, slug: str, payload: Any, staff: Any) -> Any:
    """PUT /admin/content/pages/{slug} — Lưu trang nội dung (Markdown)"""
    raise not_implemented("admin_content.put_page")


def get_faq(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/content/faq — FAQ quản trị"""
    raise not_implemented("admin_content.get_faq")


def put_faq(db: Session, payload: Any, staff: Any) -> Any:
    """PUT /admin/content/faq — Lưu FAQ"""
    raise not_implemented("admin_content.put_faq")
