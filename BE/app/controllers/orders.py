"""Controller · Đặt hàng & đơn của khách. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Header, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.schemas.order import OrderCreateIn, OrderLookupIn, OrderPreviewIn
from app.services import orders_service

router = APIRouter(tags=["Đặt hàng & đơn của khách"])


@router.post(
    "/orders/preview", summary="Tính thử đơn: tạm tính, phí giao, miễn phí giao, cảnh báo SĐT bị chặn", description="Quyền: công khai"
)
def preview_order(payload: OrderPreviewIn, db: Session = Depends(get_db)):
    return orders_service.preview_order(db, payload)


@router.post(
    "/orders",
    summary="Tạo đơn (khách vãng lai hoặc đăng nhập). Bắt buộc Idempotency-Key",
    description="Quyền: khách vãng lai hoặc đã đăng nhập",
)
def create_order(
    payload: OrderCreateIn,
    idempotency_key: str = Header(alias="Idempotency-Key"),
    user: CurrentUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return orders_service.create_order(db, payload, user, idempotency_key)


@router.post("/orders/lookup", summary="Tra cứu đơn bằng mã đơn + SĐT (giới hạn tần suất)", description="Quyền: công khai")
def lookup_order(payload: OrderLookupIn, db: Session = Depends(get_db)):
    return orders_service.lookup_order(db, payload)


@router.get(
    "/orders/{code}", summary="Chi tiết đơn (khách vãng lai dùng guest token)", description="Quyền: khách vãng lai hoặc đã đăng nhập"
)
def get_order(code: str, request: Request, user: CurrentUser | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    return orders_service.get_order(db, code, dict(request.query_params), user)


@router.post(
    "/orders/{code}/cancel",
    summary="Khách hủy đơn khi còn Chờ xác nhận / Chờ thanh toán",
    description="Quyền: khách vãng lai hoặc đã đăng nhập",
)
def cancel_order(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return orders_service.cancel_order(db, code, payload, user)


@router.post("/orders/{code}/received", summary="Khách xác nhận đã nhận hàng", description="Quyền: khách vãng lai hoặc đã đăng nhập")
def confirm_received(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return orders_service.confirm_received(db, code, payload, user)


@router.post(
    "/orders/{code}/returns", summary="Yêu cầu đổi trả trong 24 giờ, có ảnh", description="Quyền: khách vãng lai hoặc đã đăng nhập"
)
def request_return(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return orders_service.request_return(db, code, payload, user)


@router.post("/orders/{code}/reviews", summary="Đánh giá sản phẩm của đơn đã hoàn tất", description="Quyền: khách đã đăng nhập")
def review_order(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return orders_service.review_order(db, code, payload, user)


@router.post("/orders/{code}/add-items", summary="Thêm món vào đơn còn Chờ xác nhận", description="Quyền: khách vãng lai hoặc đã đăng nhập")
def add_items_to_order(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return orders_service.add_items_to_order(db, code, payload, user)


@router.post(
    "/orders/{code}/reorder", summary="Đặt lại: trả về giỏ gồm các món còn bán", description="Quyền: khách vãng lai hoặc đã đăng nhập"
)
def reorder(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return orders_service.reorder(db, code, payload, user)


@router.get(
    "/orders/{code}/receipt", summary="Phiếu bán hàng của đơn (PBH-YYYYMMDD-NNNN)", description="Quyền: khách vãng lai hoặc đã đăng nhập"
)
def order_receipt(code: str, request: Request, user: CurrentUser | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    return orders_service.order_receipt(db, code, dict(request.query_params), user)


@router.get("/me/orders", summary="Lịch sử đơn của khách", description="Quyền: khách đã đăng nhập")
def my_orders(request: Request, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return orders_service.my_orders(db, dict(request.query_params), user)


@router.get("/me/orders/{code}", summary="Chi tiết đơn của khách", description="Quyền: khách đã đăng nhập")
def my_order(code: str, request: Request, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return orders_service.my_order(db, code, dict(request.query_params), user)


@router.get("/me/returns", summary="Yêu cầu đổi trả của khách", description="Quyền: khách đã đăng nhập")
def my_returns(request: Request, user: CurrentUser = Depends(require_customer), db: Session = Depends(get_db)):
    return orders_service.my_returns(db, dict(request.query_params), user)
