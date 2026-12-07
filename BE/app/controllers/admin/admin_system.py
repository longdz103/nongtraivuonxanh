"""Controller · Admin · Hệ thống. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_system_service

router = APIRouter(tags=["Admin · Hệ thống"])


@router.get("/admin/staff", summary="Nhân viên", description="Quyền: nhân viên: admin")
def list_staff(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_system_service.list_staff(db, dict(request.query_params), staff)


@router.post(
    "/admin/staff", status_code=201, summary="Tạo tài khoản nhân viên (tên TK + SĐT + mật khẩu tạm)", description="Quyền: nhân viên: admin"
)
def create_staff(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_system_service.create_staff(db, payload, staff)


@router.patch("/admin/users/{id}/status", summary="Khóa / mở nhân viên", description="Quyền: nhân viên: admin")
def user_status(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_system_service.user_status(db, id, payload, staff)


@router.patch("/admin/users/{id}/role", summary="Đổi vai trò (admin không tự hạ quyền mình)", description="Quyền: nhân viên: admin")
def user_role(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_system_service.user_role(db, id, payload, staff)


@router.get("/admin/audit-logs", summary="Nhật ký thao tác", description="Quyền: nhân viên: admin")
def audit_logs(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_system_service.audit_logs(db, dict(request.query_params), staff)


@router.get("/admin/settings", summary="Cài đặt cửa hàng", description="Quyền: nhân viên: admin")
def get_settings(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_system_service.get_settings(db, dict(request.query_params), staff)


@router.put("/admin/settings", summary="Lưu cài đặt cửa hàng", description="Quyền: nhân viên: admin")
def put_settings(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_system_service.put_settings(db, payload, staff)


@router.get("/admin/tax-profiles", summary="Hồ sơ thuế (hộ kinh doanh / doanh nghiệp)", description="Quyền: nhân viên: admin")
def tax_profiles(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_system_service.tax_profiles(db, dict(request.query_params), staff)


@router.post("/admin/demo/reset", summary="Nạp lại dữ liệu mẫu (chỉ khi APP_ENV=demo)", description="Quyền: nhân viên: admin")
def demo_reset(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_system_service.demo_reset(db, payload, staff)
