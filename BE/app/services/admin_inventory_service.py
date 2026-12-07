"""
Service · Admin · Kho

stock_movements chỉ ghi thêm (PATCH/DELETE → 409 APPEND_ONLY). Duyệt phiếu nhập: tạo batch,
movement NHAP_MUA, cập nhật avg_cost = (tồn×giá cũ + nhập×giá nhập)/(tồn+nhập), tăng công nợ NCC.

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def balances(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/inventory/balances — Tồn: thực tế, giữ chỗ, khả dụng, giá vốn bình quân"""
    raise not_implemented("admin_inventory.balances")


def batches(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/inventory/batches — Lô hàng + hạn dùng (FEFO)"""
    raise not_implemented("admin_inventory.batches")


def ledger(db: Session, pid: int, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/inventory/{pid}/ledger — Sổ kho append-only của sản phẩm"""
    raise not_implemented("admin_inventory.ledger")


def patch_movement(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/stock-movements/{id} — Bị chặn: sổ kho chỉ ghi thêm (luôn 409)"""
    raise not_implemented("admin_inventory.patch_movement")


def delete_movement(db: Session, id: int, staff: Any) -> Any:
    """DELETE /admin/stock-movements/{id} — Bị chặn: sổ kho chỉ ghi thêm (luôn 409)"""
    raise not_implemented("admin_inventory.delete_movement")


def list_goods_receipts(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/goods-receipts — Phiếu nhập"""
    raise not_implemented("admin_inventory.list_goods_receipts")


def create_goods_receipt(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/goods-receipts — Tạo phiếu nhập (nháp)"""
    raise not_implemented("admin_inventory.create_goods_receipt")


def approve_goods_receipt(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/goods-receipts/{id}/approve — Duyệt phiếu nhập → tạo lô, cập nhật giá vốn, công nợ NCC"""
    raise not_implemented("admin_inventory.approve_goods_receipt")


def list_disposals(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/stock-disposals — Phiếu hủy hàng"""
    raise not_implemented("admin_inventory.list_disposals")


def create_disposal(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/stock-disposals — Đề nghị hủy hàng hỏng / hết hạn"""
    raise not_implemented("admin_inventory.create_disposal")


def decide_disposal(db: Session, id: int, decision: str, payload: Any, staff: Any) -> Any:
    """POST /admin/stock-disposals/{id}/{decision} — Duyệt / từ chối hủy hàng"""
    raise not_implemented("admin_inventory.decide_disposal")


def list_stocktakes(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/stocktakes — Phiếu kiểm kê"""
    raise not_implemented("admin_inventory.list_stocktakes")


def create_stocktake(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/stocktakes — Nhập kết quả kiểm kê"""
    raise not_implemented("admin_inventory.create_stocktake")


def approve_stocktake(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/stocktakes/{id}/approve — Duyệt kiểm kê → bút toán chênh lệch"""
    raise not_implemented("admin_inventory.approve_stocktake")
