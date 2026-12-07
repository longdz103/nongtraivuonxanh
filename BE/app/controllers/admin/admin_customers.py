"""Controller · Admin · Khách hàng, đánh giá, liên hệ. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_customers_service

router = APIRouter(tags=["Admin · Khách hàng, đánh giá, liên hệ"])


@router.get("/admin/customers", summary="Danh sách khách (SĐT che)", description="Quyền: nhân viên: admin, sales")
def list_customers(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales")), db: Session = Depends(get_db)):
    return admin_customers_service.list_customers(db, dict(request.query_params), staff)


@router.post("/admin/customers/{id}/status", summary="Khóa / mở tài khoản khách", description="Quyền: nhân viên: admin")
def customer_status(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_customers_service.customer_status(db, id, payload, staff)


@router.get("/admin/blocked-phones", summary="SĐT bị chặn (lưu hash)", description="Quyền: nhân viên: admin, sales")
def blocked_phones(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales")), db: Session = Depends(get_db)):
    return admin_customers_service.blocked_phones(db, dict(request.query_params), staff)


@router.post("/admin/blocked-phones", summary="Chặn SĐT", description="Quyền: nhân viên: admin, sales")
def block_phone(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales")),
    db: Session = Depends(get_db),
):
    return admin_customers_service.block_phone(db, payload, staff)


@router.delete("/admin/blocked-phones/{hash}", summary="Bỏ chặn SĐT", description="Quyền: nhân viên: admin")
def unblock_phone(hash: str, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_customers_service.unblock_phone(db, hash, staff)


@router.get("/admin/data-requests", summary="Yêu cầu xuất / xóa dữ liệu cá nhân", description="Quyền: nhân viên: admin")
def data_requests(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_customers_service.data_requests(db, dict(request.query_params), staff)


@router.post("/admin/data-requests/{id}/resolve", summary="Xử lý yêu cầu dữ liệu", description="Quyền: nhân viên: admin")
def resolve_data_request(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_customers_service.resolve_data_request(db, id, payload, staff)


@router.get("/admin/reviews", summary="Đánh giá chờ duyệt", description="Quyền: nhân viên: admin, sales")
def list_reviews(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales")), db: Session = Depends(get_db)):
    return admin_customers_service.list_reviews(db, dict(request.query_params), staff)


@router.post("/admin/reviews/{id}", summary="Duyệt / ẩn / trả lời đánh giá", description="Quyền: nhân viên: admin, sales")
def moderate_review(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales")),
    db: Session = Depends(get_db),
):
    return admin_customers_service.moderate_review(db, id, payload, staff)


@router.get("/admin/contact-messages", summary="Lời nhắn / khiếu nại", description="Quyền: nhân viên: admin, sales")
def contact_messages(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales")), db: Session = Depends(get_db)):
    return admin_customers_service.contact_messages(db, dict(request.query_params), staff)


@router.post("/admin/contact-messages/{id}", summary="Cập nhật xử lý khiếu nại", description="Quyền: nhân viên: admin, sales")
def handle_contact(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales")),
    db: Session = Depends(get_db),
):
    return admin_customers_service.handle_contact(db, id, payload, staff)
