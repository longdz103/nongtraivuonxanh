"""
Service · Admin · Hệ thống

Admin không tự hạ quyền / tự khóa mình. demo/reset chỉ chạy khi APP_ENV=demo.

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core import phone as phone_util
from app.core.auth_tokens import hash_password
from app.core.errors import ApiError, not_implemented
from app.models.user import User
from app.services import auth_service


def list_staff(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/staff — Nhân viên"""
    raise not_implemented("admin_system.list_staff")


STAFF_ROLES = ("admin", "sales", "warehouse")


def create_staff(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/staff — Tạo tài khoản nhân viên. Nhân viên đăng nhập bằng tên TK/SĐT + mật khẩu tạm rồi tự đổi."""
    p = payload or {}
    username = str(p.get("username", "")).strip().lower()
    phone_raw = str(p.get("phone", ""))
    email = (str(p.get("email") or "").strip().lower()) or None
    role = str(p.get("role", ""))
    errors = auth_service.validate_identity(str(p.get("fullName", "")), username, phone_raw, str(p.get("tempPassword", "")), email)
    if "password" in errors:
        errors["tempPassword"] = errors.pop("password")
    if role not in STAFF_ROLES:
        errors["role"] = "Chọn vai trò: quản trị, bán hàng hoặc kho"
    if errors:
        raise ApiError(422, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ", errors)
    phone = phone_util.normalize(phone_raw)
    if errors := auth_service.find_conflicts(db, username=username, phone=phone, email=email):
        raise ApiError(409, "CONFLICT", "Thông tin đã được dùng cho tài khoản khác", errors)
    u = User(
        username=username,
        phone=phone,
        email=email,
        full_name=str(p["fullName"]).strip(),
        password_hash=hash_password(str(p["tempPassword"])),
        role=role,
        status="active",
        failed_logins=0,
        analytics_consent=False,
    )
    db.add(u)
    auth_service.commit_or_conflict(db, username=username, phone=phone, email=email)
    return auth_service.to_auth_user(u).model_dump(by_alias=True)


def user_status(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/users/{id}/status — Khóa / mở nhân viên"""
    raise not_implemented("admin_system.user_status")


def user_role(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/users/{id}/role — Đổi vai trò (admin không tự hạ quyền mình)"""
    raise not_implemented("admin_system.user_role")


def audit_logs(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/audit-logs — Nhật ký thao tác"""
    raise not_implemented("admin_system.audit_logs")


def get_settings(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/settings — Cài đặt cửa hàng"""
    raise not_implemented("admin_system.get_settings")


def put_settings(db: Session, payload: Any, staff: Any) -> Any:
    """PUT /admin/settings — Lưu cài đặt cửa hàng"""
    raise not_implemented("admin_system.put_settings")


def tax_profiles(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/tax-profiles — Hồ sơ thuế (hộ kinh doanh / doanh nghiệp)"""
    raise not_implemented("admin_system.tax_profiles")


def demo_reset(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/demo/reset — Nạp lại dữ liệu mẫu (chỉ khi APP_ENV=demo)"""
    raise not_implemented("admin_system.demo_reset")
