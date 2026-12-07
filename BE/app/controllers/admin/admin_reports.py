"""Controller · Admin · Báo cáo. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_reports_service

router = APIRouter(tags=["Admin · Báo cáo"])


@router.get("/admin/reports/gross-profit", summary="Lãi gộp theo ngày / quầy / sản phẩm", description="Quyền: nhân viên: admin")
def gross_profit(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_reports_service.gross_profit(db, dict(request.query_params), staff)


@router.get("/admin/reports/cashflow", summary="Dòng tiền theo quỹ", description="Quyền: nhân viên: admin")
def cashflow(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_reports_service.cashflow(db, dict(request.query_params), staff)


@router.get(
    "/admin/reports/reconciliation", summary="Đối soát đơn ↔ thanh toán ↔ sổ quỹ ↔ phiếu bán hàng", description="Quyền: nhân viên: admin"
)
def reconciliation(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_reports_service.reconciliation(db, dict(request.query_params), staff)


@router.get("/admin/reports/tax", summary="Doanh thu theo hồ sơ thuế, ngưỡng 500 triệu/năm", description="Quyền: nhân viên: admin")
def tax_report(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_reports_service.tax_report(db, dict(request.query_params), staff)


@router.get("/admin/reports/kpi", summary="KPI vận hành: tỷ lệ giao đúng khung, đổi trả, hao hụt", description="Quyền: nhân viên: admin")
def kpi(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_reports_service.kpi(db, dict(request.query_params), staff)


@router.get("/admin/reports/stock-summary", summary="Nhập – xuất – tồn theo kỳ", description="Quyền: nhân viên: admin")
def stock_summary(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_reports_service.stock_summary(db, dict(request.query_params), staff)


@router.get("/admin/reports/flash-sales", summary="Hiệu quả flash sale", description="Quyền: nhân viên: admin")
def flash_sale_report(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_reports_service.flash_sale_report(db, dict(request.query_params), staff)


@router.post("/admin/exports/log", summary="Ghi audit khi xuất file", description="Quyền: nhân viên: admin, sales, warehouse")
def log_export(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin", "sales", "warehouse")),
    db: Session = Depends(get_db),
):
    return admin_reports_service.log_export(db, payload, staff)
