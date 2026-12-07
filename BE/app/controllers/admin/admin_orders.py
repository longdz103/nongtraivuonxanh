"""Controller · Admin · Đơn hàng, đổi trả, phiếu bán hàng. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.schemas.order import StatusChangeIn
from app.services import admin_orders_service

router = APIRouter(tags=["Admin · Đơn hàng, đổi trả, phiếu bán hàng"])


@router.get(
    "/admin/orders",
    summary="Danh sách đơn: lọc trạng thái, ngày, khung giờ, tìm mã/SĐT",
    description="Quyền: nhân viên: admin, sales, warehouse",
)
def list_orders(
    request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales", "warehouse")), db: Session = Depends(get_db)
):
    return admin_orders_service.list_orders(db, dict(request.query_params), staff)


@router.get("/admin/orders/export", summary="Xuất CSV đơn hàng (ghi audit)", description="Quyền: nhân viên: admin, sales")
def export_orders(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales")), db: Session = Depends(get_db)):
    return admin_orders_service.export_orders(db, dict(request.query_params), staff)


@router.get(
    "/admin/orders/{code}",
    summary="Chi tiết đơn + lịch sử trạng thái + thanh toán",
    description="Quyền: nhân viên: admin, sales, warehouse",
)
def get_order(
    code: str, request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales", "warehouse")), db: Session = Depends(get_db)
):
    return admin_orders_service.get_order(db, code, dict(request.query_params), staff)


@router.post(
    "/admin/orders/{code}/status",
    summary="Đổi trạng thái theo máy trạng thái (ORDER_TRANSITIONS)",
    description="Quyền: nhân viên: admin, sales, warehouse",
)
def change_status(
    code: str,
    payload: StatusChangeIn,
    staff: CurrentUser = Depends(require_roles("admin", "sales", "warehouse")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.change_status(db, code, payload, staff)


@router.post("/admin/orders/{code}/reveal-phone", summary="Xem SĐT đầy đủ (ghi audit)", description="Quyền: nhân viên: admin, sales")
def reveal_phone(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.reveal_phone(db, code, payload, staff)


@router.post("/admin/orders/{code}/mark-fake", summary="Đánh dấu đơn ảo → chặn SĐT", description="Quyền: nhân viên: admin, sales")
def mark_fake(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.mark_fake(db, code, payload, staff)


@router.post(
    "/admin/orders/{code}/replace-item",
    summary="Thay món hết hàng khi đóng gói (≤ giá cũ + 10%)",
    description="Quyền: nhân viên: admin, warehouse",
)
def replace_item(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "warehouse")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.replace_item(db, code, payload, staff)


@router.post("/admin/orders", summary="Tạo đơn tại quầy / qua điện thoại", description="Quyền: nhân viên: admin, sales")
def create_counter_order(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.create_counter_order(db, payload, staff)


@router.get("/admin/returns", summary="Yêu cầu đổi trả", description="Quyền: nhân viên: admin, sales")
def list_returns(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales")), db: Session = Depends(get_db)):
    return admin_orders_service.list_returns(db, dict(request.query_params), staff)


@router.post(
    "/admin/returns/{id}/{decision}", summary="Duyệt / từ chối đổi trả (approve|reject)", description="Quyền: nhân viên: admin, sales"
)
def decide_return(
    id: int,
    decision: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.decide_return(db, id, decision, payload, staff)


@router.get("/admin/receipts", summary="Danh sách phiếu bán hàng", description="Quyền: nhân viên: admin, sales")
def list_receipts(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales")), db: Session = Depends(get_db)):
    return admin_orders_service.list_receipts(db, dict(request.query_params), staff)


@router.get("/admin/orders/{code}/receipt", summary="Phiếu bán hàng của đơn", description="Quyền: nhân viên: admin, sales, warehouse")
def order_receipt(
    code: str, request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales", "warehouse")), db: Session = Depends(get_db)
):
    return admin_orders_service.order_receipt(db, code, dict(request.query_params), staff)


@router.post(
    "/admin/receipts/{id}/print", summary="Ghi nhận in phiếu (đếm số lần in)", description="Quyền: nhân viên: admin, sales, warehouse"
)
def print_receipt(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales", "warehouse")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.print_receipt(db, id, payload, staff)


@router.post("/admin/receipts/{id}/void", summary="Hủy phiếu (bắt buộc lý do, không xóa)", description="Quyền: nhân viên: admin")
def void_receipt(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.void_receipt(db, id, payload, staff)


@router.patch("/admin/receipts/{id}", summary="Bị chặn: phiếu đã phát hành không sửa (luôn 409)", description="Quyền: nhân viên: admin")
def update_receipt(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_orders_service.update_receipt(db, id, payload, staff)
