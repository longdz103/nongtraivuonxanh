"""
Service · Admin · Tiền

cash_transactions chỉ ghi thêm; sửa sai bằng bút toán đảo. Phiếu chi ≥ LARGE_EXPENSE_THRESHOLD cần admin duyệt.
Kỳ đã khóa: không ghi vào kỳ đó nữa. VietQR: bank_txn_id không được trùng (UNIQUE).

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def accounts(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/finance/accounts — Số dư các quỹ: CASH, BANK, EWALLET_MOCK, COD_CLEARING"""
    raise not_implemented("admin_finance.accounts")


def transactions(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/finance/transactions — Sổ quỹ thu/chi append-only"""
    raise not_implemented("admin_finance.transactions")


def create_voucher(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/finance/vouchers — Lập phiếu thu / chi (chi lớn cần duyệt)"""
    raise not_implemented("admin_finance.create_voucher")


def decide_voucher(db: Session, id: int, decision: str, payload: Any, staff: Any) -> Any:
    """POST /admin/finance/vouchers/{id}/{decision} — Duyệt / từ chối phiếu chi"""
    raise not_implemented("admin_finance.decide_voucher")


def reverse_transaction(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/finance/transactions/{id}/reverse — Bút toán đảo (không sửa/xóa)"""
    raise not_implemented("admin_finance.reverse_transaction")


def patch_transaction(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/finance/transactions/{id} — Bị chặn: sổ quỹ chỉ ghi thêm (luôn 409)"""
    raise not_implemented("admin_finance.patch_transaction")


def supplier_debts(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/finance/supplier-debts — Công nợ nhà cung cấp"""
    raise not_implemented("admin_finance.supplier_debts")


def pay_supplier(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/finance/supplier-payments — Trả nợ nhà cung cấp"""
    raise not_implemented("admin_finance.pay_supplier")


def list_cod(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/cod-settlements — Phiên đối soát COD của người giao"""
    raise not_implemented("admin_finance.list_cod")


def create_cod(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/cod-settlements — Mở phiên đối soát COD"""
    raise not_implemented("admin_finance.create_cod")


def close_cod(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/cod-settlements/{id}/close — Chốt đối soát: thừa/thiếu ghi chênh lệch"""
    raise not_implemented("admin_finance.close_cod")


def pending_transfers(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/payments/pending-transfers — Đơn VietQR chờ xác nhận chuyển khoản"""
    raise not_implemented("admin_finance.pending_transfers")


def confirm_transfer(db: Session, code: str, payload: Any, staff: Any) -> Any:
    """POST /admin/payments/{code}/confirm-transfer — Xác nhận đã nhận chuyển khoản (mã giao dịch ngân hàng không trùng)"""
    raise not_implemented("admin_finance.confirm_transfer")


def periods(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/finance/periods — Kỳ kế toán"""
    raise not_implemented("admin_finance.periods")


def close_period(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/finance/periods/{id}/close — Khóa sổ kỳ — sau đó chỉ ghi bút toán điều chỉnh"""
    raise not_implemented("admin_finance.close_period")
