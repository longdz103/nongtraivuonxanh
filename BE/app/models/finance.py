"""
Tiền: quỹ, sổ quỹ append-only, phiếu thu/chi, đối soát COD, trả nợ NCC, kỳ kế toán, hồ sơ thuế.
Sổ quỹ không sửa/xóa — sai thì bút toán đảo (reversal_of). Kỳ đã khóa chỉ nhận bút toán điều chỉnh.
"""

from datetime import date, datetime

from sqlalchemy import JSON, BigInteger, Date, DateTime, Enum, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedMixin, IdMixin, TimestampMixin

ACCOUNTS = ("CASH", "BANK", "EWALLET_MOCK", "COD_CLEARING")


class CashTransaction(IdMixin, CreatedMixin, Base):
    __tablename__ = "cash_transactions"
    account: Mapped[str] = mapped_column(Enum(*ACCOUNTS, name="finance_account"), index=True)
    direction: Mapped[str] = mapped_column(Enum("IN", "OUT", name="cash_direction"))
    category: Mapped[str] = mapped_column(String(40), comment="THU_BAN_HANG, THU_PHI_GIAO, CHI_NHAP_HANG, CHI_PHI_CONG_TT, …")
    amount: Mapped[int] = mapped_column(BigInteger)
    ref_type: Mapped[str] = mapped_column(String(30))
    ref_id: Mapped[int] = mapped_column(BigInteger)
    status: Mapped[str] = mapped_column(Enum("POSTED", "PENDING_APPROVAL", "REJECTED", name="cash_status"), default="POSTED")
    reversal_of: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("cash_transactions.id"))
    period_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("accounting_periods.id"))
    created_by: Mapped[str] = mapped_column(String(190))
    approved_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    note: Mapped[str | None] = mapped_column(String(255))


class CodSettlement(IdMixin, TimestampMixin, Base):
    __tablename__ = "cod_settlements"
    code: Mapped[str] = mapped_column(String(20), unique=True)
    carrier: Mapped[str] = mapped_column(String(120))
    period_label: Mapped[str] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(Enum("OPEN", "CLOSED", name="cod_status"), default="OPEN")
    expected_total: Mapped[int] = mapped_column(BigInteger, default=0)
    actual_total: Mapped[int | None] = mapped_column(BigInteger)
    closed_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime)


class CodSettlementLine(IdMixin, Base):
    __tablename__ = "cod_settlement_lines"
    settlement_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("cod_settlements.id", ondelete="CASCADE"), index=True)
    order_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("orders.id"), unique=True)
    cod_amount: Mapped[int] = mapped_column(BigInteger)
    freight: Mapped[int] = mapped_column(BigInteger, default=0)
    cod_fee: Mapped[int] = mapped_column(BigInteger, default=0)
    expected_net: Mapped[int] = mapped_column(BigInteger)
    actual_net: Mapped[int | None] = mapped_column(BigInteger)
    status: Mapped[str] = mapped_column(Enum("PENDING", "MATCHED", "SHORT", "OVER", name="cod_line_status"), default="PENDING")


class SupplierPayment(IdMixin, CreatedMixin, Base):
    __tablename__ = "supplier_payments"
    supplier_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("suppliers.id"), index=True)
    goods_receipt_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("goods_receipts.id"))
    amount: Mapped[int] = mapped_column(BigInteger)
    account: Mapped[str] = mapped_column(Enum(*ACCOUNTS, name="finance_account"))
    cash_transaction_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("cash_transactions.id"))
    created_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))


class AccountingPeriod(IdMixin, TimestampMixin, Base):
    __tablename__ = "accounting_periods"
    code: Mapped[str] = mapped_column(String(10), unique=True, comment="YYYY-MM")
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(Enum("OPEN", "CLOSED", name="period_status"), default="OPEN")
    closed_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime)


class TaxProfile(IdMixin, TimestampMixin, Base):
    __tablename__ = "tax_profiles"
    code: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(160))
    rates: Mapped[dict] = mapped_column(JSON, comment="{tax_category: phần trăm}")
    is_active: Mapped[bool] = mapped_column(default=False)
