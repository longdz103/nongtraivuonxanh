"""
Service · Admin · Báo cáo

Mọi báo cáo có tham số from/to (giờ VN). Xuất CSV (UTF-8 BOM) phải gọi /admin/exports/log.

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def gross_profit(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/reports/gross-profit — Lãi gộp theo ngày / quầy / sản phẩm"""
    raise not_implemented("admin_reports.gross_profit")


def cashflow(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/reports/cashflow — Dòng tiền theo quỹ"""
    raise not_implemented("admin_reports.cashflow")


def reconciliation(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/reports/reconciliation — Đối soát đơn ↔ thanh toán ↔ sổ quỹ ↔ phiếu bán hàng"""
    raise not_implemented("admin_reports.reconciliation")


def tax_report(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/reports/tax — Doanh thu theo hồ sơ thuế, ngưỡng 500 triệu/năm"""
    raise not_implemented("admin_reports.tax_report")


def kpi(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/reports/kpi — KPI vận hành: tỷ lệ giao đúng khung, đổi trả, hao hụt"""
    raise not_implemented("admin_reports.kpi")


def stock_summary(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/reports/stock-summary — Nhập – xuất – tồn theo kỳ"""
    raise not_implemented("admin_reports.stock_summary")


def flash_sale_report(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/reports/flash-sales — Hiệu quả flash sale"""
    raise not_implemented("admin_reports.flash_sale_report")


def log_export(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/exports/log — Ghi audit khi xuất file"""
    raise not_implemented("admin_reports.log_export")
