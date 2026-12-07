"""
Service · Admin · Khách hàng, đánh giá, liên hệ

SĐT hiển thị dạng che. Danh sách chặn lưu HMAC của SĐT (app/core/phone.py).

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def list_customers(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/customers — Danh sách khách (SĐT che)"""
    raise not_implemented("admin_customers.list_customers")


def customer_status(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/customers/{id}/status — Khóa / mở tài khoản khách"""
    raise not_implemented("admin_customers.customer_status")


def blocked_phones(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/blocked-phones — SĐT bị chặn (lưu hash)"""
    raise not_implemented("admin_customers.blocked_phones")


def block_phone(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/blocked-phones — Chặn SĐT"""
    raise not_implemented("admin_customers.block_phone")


def unblock_phone(db: Session, hash: str, staff: Any) -> Any:
    """DELETE /admin/blocked-phones/{hash} — Bỏ chặn SĐT"""
    raise not_implemented("admin_customers.unblock_phone")


def data_requests(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/data-requests — Yêu cầu xuất / xóa dữ liệu cá nhân"""
    raise not_implemented("admin_customers.data_requests")


def resolve_data_request(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/data-requests/{id}/resolve — Xử lý yêu cầu dữ liệu"""
    raise not_implemented("admin_customers.resolve_data_request")


def list_reviews(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/reviews — Đánh giá chờ duyệt"""
    raise not_implemented("admin_customers.list_reviews")


def moderate_review(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/reviews/{id} — Duyệt / ẩn / trả lời đánh giá"""
    raise not_implemented("admin_customers.moderate_review")


def contact_messages(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/contact-messages — Lời nhắn / khiếu nại"""
    raise not_implemented("admin_customers.contact_messages")


def handle_contact(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/contact-messages/{id} — Cập nhật xử lý khiếu nại"""
    raise not_implemented("admin_customers.handle_contact")
