"""Controller · Admin · Tiền. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_finance_service

router = APIRouter(tags=["Admin · Tiền"])


@router.get(
    "/admin/finance/accounts", summary="Số dư các quỹ: CASH, BANK, EWALLET_MOCK, COD_CLEARING", description="Quyền: nhân viên: admin"
)
def accounts(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_finance_service.accounts(db, dict(request.query_params), staff)


@router.get("/admin/finance/transactions", summary="Sổ quỹ thu/chi append-only", description="Quyền: nhân viên: admin")
def transactions(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_finance_service.transactions(db, dict(request.query_params), staff)


@router.post("/admin/finance/vouchers", summary="Lập phiếu thu / chi (chi lớn cần duyệt)", description="Quyền: nhân viên: admin")
def create_voucher(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.create_voucher(db, payload, staff)


@router.post("/admin/finance/vouchers/{id}/{decision}", summary="Duyệt / từ chối phiếu chi", description="Quyền: nhân viên: admin")
def decide_voucher(
    id: int,
    decision: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.decide_voucher(db, id, decision, payload, staff)


@router.post("/admin/finance/transactions/{id}/reverse", summary="Bút toán đảo (không sửa/xóa)", description="Quyền: nhân viên: admin")
def reverse_transaction(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.reverse_transaction(db, id, payload, staff)


@router.patch("/admin/finance/transactions/{id}", summary="Bị chặn: sổ quỹ chỉ ghi thêm (luôn 409)", description="Quyền: nhân viên: admin")
def patch_transaction(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.patch_transaction(db, id, payload, staff)


@router.get("/admin/finance/supplier-debts", summary="Công nợ nhà cung cấp", description="Quyền: nhân viên: admin")
def supplier_debts(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_finance_service.supplier_debts(db, dict(request.query_params), staff)


@router.post("/admin/finance/supplier-payments", summary="Trả nợ nhà cung cấp", description="Quyền: nhân viên: admin")
def pay_supplier(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.pay_supplier(db, payload, staff)


@router.get("/admin/cod-settlements", summary="Phiên đối soát COD của người giao", description="Quyền: nhân viên: admin")
def list_cod(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_finance_service.list_cod(db, dict(request.query_params), staff)


@router.post("/admin/cod-settlements", summary="Mở phiên đối soát COD", description="Quyền: nhân viên: admin")
def create_cod(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.create_cod(db, payload, staff)


@router.post("/admin/cod-settlements/{id}/close", summary="Chốt đối soát: thừa/thiếu ghi chênh lệch", description="Quyền: nhân viên: admin")
def close_cod(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.close_cod(db, id, payload, staff)


@router.get(
    "/admin/payments/pending-transfers", summary="Đơn VietQR chờ xác nhận chuyển khoản", description="Quyền: nhân viên: admin, sales"
)
def pending_transfers(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales")), db: Session = Depends(get_db)):
    return admin_finance_service.pending_transfers(db, dict(request.query_params), staff)


@router.post(
    "/admin/payments/{code}/confirm-transfer",
    summary="Xác nhận đã nhận chuyển khoản (mã giao dịch ngân hàng không trùng)",
    description="Quyền: nhân viên: admin, sales",
)
def confirm_transfer(
    code: str,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.confirm_transfer(db, code, payload, staff)


@router.get("/admin/finance/periods", summary="Kỳ kế toán", description="Quyền: nhân viên: admin")
def periods(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_finance_service.periods(db, dict(request.query_params), staff)


@router.post(
    "/admin/finance/periods/{id}/close", summary="Khóa sổ kỳ — sau đó chỉ ghi bút toán điều chỉnh", description="Quyền: nhân viên: admin"
)
def close_period(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_finance_service.close_period(db, id, payload, staff)
