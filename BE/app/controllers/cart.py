"""Controller · Giỏ hàng. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.schemas.order import CartQuoteIn
from app.services import cart_service

router = APIRouter(tags=["Giỏ hàng"])


@router.post(
    "/cart/quote", summary="Báo giá giỏ (giá hiện hành, flash sale, tồn khả dụng) — không cần đăng nhập", description="Quyền: công khai"
)
def quote_cart(payload: CartQuoteIn, db: Session = Depends(get_db)):
    return cart_service.quote_cart(db, payload)


@router.get("/cart/items", summary="Giỏ đã lưu của khách đăng nhập", description="Quyền: khách đã đăng nhập")
def get_cart(request: Request, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return cart_service.get_cart(db, dict(request.query_params), user)


@router.post("/cart/items", summary="Thêm món vào giỏ đã lưu", description="Quyền: khách đã đăng nhập")
def add_cart_item(
    payload: dict[str, Any] = Body(default_factory=dict), user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)
):
    return cart_service.add_cart_item(db, payload, user)


@router.patch("/cart/items/{pid}", summary="Đổi số lượng món", description="Quyền: khách đã đăng nhập")
def update_cart_item(
    pid: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return cart_service.update_cart_item(db, pid, payload, user)


@router.delete("/cart/items/{pid}", summary="Bỏ món khỏi giỏ", description="Quyền: khách đã đăng nhập")
def remove_cart_item(pid: int, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return cart_service.remove_cart_item(db, pid, user)


@router.delete("/cart/items", summary="Xóa giỏ", description="Quyền: khách đã đăng nhập")
def clear_cart(user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return cart_service.clear_cart(db, user)


@router.post("/cart/merge", summary="Gộp giỏ trên máy vào giỏ tài khoản sau đăng nhập", description="Quyền: khách đã đăng nhập")
def merge_cart(
    payload: dict[str, Any] = Body(default_factory=dict), user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)
):
    return cart_service.merge_cart(db, payload, user)
