"""Controller · Tài khoản khách hàng. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles, require_user  # noqa: F401
from app.db.session import get_db
from app.services import account_service

router = APIRouter(tags=["Tài khoản khách hàng"])


@router.get("/me", summary="Hồ sơ người dùng hiện tại (role lấy từ MySQL)", description="Quyền: mọi người đã đăng nhập")
def get_me(request: Request, user: CurrentUser = Depends(require_user), db: Session = Depends(get_db)):
    return account_service.get_me(db, dict(request.query_params), user)


@router.patch("/me", summary="Sửa họ tên, SĐT, đồng ý analytics", description="Quyền: khách đã đăng nhập")
def update_me(
    payload: dict[str, Any] = Body(default_factory=dict), user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)
):
    return account_service.update_me(db, payload, user)


@router.get("/me/addresses", summary="Sổ địa chỉ", description="Quyền: khách đã đăng nhập")
def list_addresses(request: Request, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return account_service.list_addresses(db, dict(request.query_params), user)


@router.post("/me/addresses", summary="Thêm địa chỉ", description="Quyền: khách đã đăng nhập")
def create_address(
    payload: dict[str, Any] = Body(default_factory=dict), user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)
):
    return account_service.create_address(db, payload, user)


@router.patch("/me/addresses/{id}", summary="Sửa địa chỉ / đặt mặc định", description="Quyền: khách đã đăng nhập")
def update_address(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return account_service.update_address(db, id, payload, user)


@router.delete("/me/addresses/{id}", summary="Xóa địa chỉ", description="Quyền: khách đã đăng nhập")
def delete_address(id: int, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return account_service.delete_address(db, id, user)


@router.get("/me/checkout-prefill", summary="Thông tin điền sẵn khi thanh toán", description="Quyền: khách đã đăng nhập")
def checkout_prefill(request: Request, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return account_service.checkout_prefill(db, dict(request.query_params), user)


@router.get("/me/wishlist", summary="Danh sách yêu thích", description="Quyền: khách đã đăng nhập")
def get_wishlist(request: Request, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return account_service.get_wishlist(db, dict(request.query_params), user)


@router.post("/me/wishlist/{pid}", summary="Thêm vào yêu thích", description="Quyền: khách đã đăng nhập")
def add_wishlist(
    pid: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return account_service.add_wishlist(db, pid, payload, user)


@router.delete("/me/wishlist/{pid}", summary="Bỏ khỏi yêu thích", description="Quyền: khách đã đăng nhập")
def remove_wishlist(pid: int, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return account_service.remove_wishlist(db, pid, user)


@router.post("/me/data-export", summary="Yêu cầu xuất dữ liệu cá nhân (NĐ 13/2023)", description="Quyền: khách đã đăng nhập")
def request_data_export(
    payload: dict[str, Any] = Body(default_factory=dict), user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)
):
    return account_service.request_data_export(db, payload, user)


@router.post("/me/deletion-request", summary="Yêu cầu xóa tài khoản", description="Quyền: khách đã đăng nhập")
def request_deletion(
    payload: dict[str, Any] = Body(default_factory=dict), user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)
):
    return account_service.request_deletion(db, payload, user)
