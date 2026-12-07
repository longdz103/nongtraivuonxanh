"""Controller · Admin · Nội dung. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_content_service

router = APIRouter(tags=["Admin · Nội dung"])


@router.get("/admin/content/pages", summary="Trang nội dung", description="Quyền: nhân viên: admin")
def list_pages(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_content_service.list_pages(db, dict(request.query_params), staff)


@router.put("/admin/content/pages/{slug}", summary="Lưu trang nội dung (Markdown)", description="Quyền: nhân viên: admin")
def put_page(
    slug: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_content_service.put_page(db, slug, payload, staff)


@router.get("/admin/content/faq", summary="FAQ quản trị", description="Quyền: nhân viên: admin")
def get_faq(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_content_service.get_faq(db, dict(request.query_params), staff)


@router.put("/admin/content/faq", summary="Lưu FAQ", description="Quyền: nhân viên: admin")
def put_faq(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_content_service.put_faq(db, payload, staff)
