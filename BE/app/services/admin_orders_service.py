"""
Service · Admin · Đơn hàng, đổi trả, phiếu bán hàng

Đổi trạng thái theo ORDER_TRANSITIONS (FE src/models/order.ts). Xuất kho FEFO khi PREPARING;
DELIVERED → phát hành phiếu bán hàng PBH-YYYYMMDD-NNNN (receipt_counters FOR UPDATE), ghi COD_CLEARING nếu COD.
Hủy → trả giữ hàng, trả slot, giảm flash sold. Mọi thao tác ghi audit_logs. Xem SĐT đầy đủ phải ghi audit.

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def list_orders(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/orders — Danh sách đơn: lọc trạng thái, ngày, khung giờ, tìm mã/SĐT"""
    raise not_implemented("admin_orders.list_orders")


def export_orders(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/orders/export — Xuất CSV đơn hàng (ghi audit)"""
    raise not_implemented("admin_orders.export_orders")


def get_order(db: Session, code: str, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/orders/{code} — Chi tiết đơn + lịch sử trạng thái + thanh toán"""
    raise not_implemented("admin_orders.get_order")


def change_status(db: Session, code: str, payload: Any, staff: Any) -> Any:
    """POST /admin/orders/{code}/status — Đổi trạng thái theo máy trạng thái (ORDER_TRANSITIONS)"""
    raise not_implemented("admin_orders.change_status")


def reveal_phone(db: Session, code: str, payload: Any, staff: Any) -> Any:
    """POST /admin/orders/{code}/reveal-phone — Xem SĐT đầy đủ (ghi audit)"""
    raise not_implemented("admin_orders.reveal_phone")


def mark_fake(db: Session, code: str, payload: Any, staff: Any) -> Any:
    """POST /admin/orders/{code}/mark-fake — Đánh dấu đơn ảo → chặn SĐT"""
    raise not_implemented("admin_orders.mark_fake")


def replace_item(db: Session, code: str, payload: Any, staff: Any) -> Any:
    """POST /admin/orders/{code}/replace-item — Thay món hết hàng khi đóng gói (≤ giá cũ + 10%)"""
    raise not_implemented("admin_orders.replace_item")


def create_counter_order(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/orders — Tạo đơn tại quầy / qua điện thoại"""
    raise not_implemented("admin_orders.create_counter_order")


def list_returns(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/returns — Yêu cầu đổi trả"""
    raise not_implemented("admin_orders.list_returns")


def decide_return(db: Session, id: int, decision: str, payload: Any, staff: Any) -> Any:
    """POST /admin/returns/{id}/{decision} — Duyệt / từ chối đổi trả (approve|reject)"""
    raise not_implemented("admin_orders.decide_return")


def list_receipts(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/receipts — Danh sách phiếu bán hàng"""
    raise not_implemented("admin_orders.list_receipts")


def order_receipt(db: Session, code: str, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/orders/{code}/receipt — Phiếu bán hàng của đơn"""
    raise not_implemented("admin_orders.order_receipt")


def print_receipt(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/receipts/{id}/print — Ghi nhận in phiếu (đếm số lần in)"""
    raise not_implemented("admin_orders.print_receipt")


def void_receipt(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/receipts/{id}/void — Hủy phiếu (bắt buộc lý do, không xóa)"""
    raise not_implemented("admin_orders.void_receipt")


def update_receipt(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/receipts/{id} — Bị chặn: phiếu đã phát hành không sửa (luôn 409)"""
    raise not_implemented("admin_orders.update_receipt")
