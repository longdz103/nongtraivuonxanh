"""Controller · Admin · Kho. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_inventory_service

router = APIRouter(tags=["Admin · Kho"])


@router.get(
    "/admin/inventory/balances",
    summary="Tồn: thực tế, giữ chỗ, khả dụng, giá vốn bình quân",
    description="Quyền: nhân viên: admin, warehouse",
)
def balances(request: Request, staff: CurrentUser = Depends(require_roles("admin", "warehouse")), db: Session = Depends(get_db)):
    return admin_inventory_service.balances(db, dict(request.query_params), staff)


@router.get("/admin/inventory/batches", summary="Lô hàng + hạn dùng (FEFO)", description="Quyền: nhân viên: admin, warehouse")
def batches(request: Request, staff: CurrentUser = Depends(require_roles("admin", "warehouse")), db: Session = Depends(get_db)):
    return admin_inventory_service.batches(db, dict(request.query_params), staff)


@router.get("/admin/inventory/{pid}/ledger", summary="Sổ kho append-only của sản phẩm", description="Quyền: nhân viên: admin, warehouse")
def ledger(pid: int, request: Request, staff: CurrentUser = Depends(require_roles("admin", "warehouse")), db: Session = Depends(get_db)):
    return admin_inventory_service.ledger(db, pid, dict(request.query_params), staff)


@router.patch("/admin/stock-movements/{id}", summary="Bị chặn: sổ kho chỉ ghi thêm (luôn 409)", description="Quyền: nhân viên: admin")
def patch_movement(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_inventory_service.patch_movement(db, id, payload, staff)


@router.delete("/admin/stock-movements/{id}", summary="Bị chặn: sổ kho chỉ ghi thêm (luôn 409)", description="Quyền: nhân viên: admin")
def delete_movement(id: int, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_inventory_service.delete_movement(db, id, staff)


@router.get("/admin/goods-receipts", summary="Phiếu nhập", description="Quyền: nhân viên: admin, warehouse")
def list_goods_receipts(request: Request, staff: CurrentUser = Depends(require_roles("admin", "warehouse")), db: Session = Depends(get_db)):
    return admin_inventory_service.list_goods_receipts(db, dict(request.query_params), staff)


@router.post("/admin/goods-receipts", summary="Tạo phiếu nhập (nháp)", description="Quyền: nhân viên: admin, warehouse")
def create_goods_receipt(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "warehouse")),
    db: Session = Depends(get_db),
):
    return admin_inventory_service.create_goods_receipt(db, payload, staff)


@router.post(
    "/admin/goods-receipts/{id}/approve",
    summary="Duyệt phiếu nhập → tạo lô, cập nhật giá vốn, công nợ NCC",
    description="Quyền: nhân viên: admin",
)
def approve_goods_receipt(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_inventory_service.approve_goods_receipt(db, id, payload, staff)


@router.get("/admin/stock-disposals", summary="Phiếu hủy hàng", description="Quyền: nhân viên: admin, warehouse")
def list_disposals(request: Request, staff: CurrentUser = Depends(require_roles("admin", "warehouse")), db: Session = Depends(get_db)):
    return admin_inventory_service.list_disposals(db, dict(request.query_params), staff)


@router.post("/admin/stock-disposals", summary="Đề nghị hủy hàng hỏng / hết hạn", description="Quyền: nhân viên: admin, warehouse")
def create_disposal(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "warehouse")),
    db: Session = Depends(get_db),
):
    return admin_inventory_service.create_disposal(db, payload, staff)


@router.post("/admin/stock-disposals/{id}/{decision}", summary="Duyệt / từ chối hủy hàng", description="Quyền: nhân viên: admin")
def decide_disposal(
    id: int,
    decision: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_inventory_service.decide_disposal(db, id, decision, payload, staff)


@router.get("/admin/stocktakes", summary="Phiếu kiểm kê", description="Quyền: nhân viên: admin, warehouse")
def list_stocktakes(request: Request, staff: CurrentUser = Depends(require_roles("admin", "warehouse")), db: Session = Depends(get_db)):
    return admin_inventory_service.list_stocktakes(db, dict(request.query_params), staff)


@router.post("/admin/stocktakes", summary="Nhập kết quả kiểm kê", description="Quyền: nhân viên: admin, warehouse")
def create_stocktake(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "warehouse")),
    db: Session = Depends(get_db),
):
    return admin_inventory_service.create_stocktake(db, payload, staff)


@router.post("/admin/stocktakes/{id}/approve", summary="Duyệt kiểm kê → bút toán chênh lệch", description="Quyền: nhân viên: admin")
def approve_stocktake(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_inventory_service.approve_stocktake(db, id, payload, staff)
