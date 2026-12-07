"""Controller · Admin · Dashboard. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_dashboard_service

router = APIRouter(tags=["Admin · Dashboard"])


@router.get(
    "/admin/dashboard",
    summary="KPI: doanh thu, số đơn, AOV, tỷ lệ hủy, biên lãi gộp, hao hụt, cảnh báo",
    description="Quyền: nhân viên: admin, sales, warehouse",
)
def dashboard(request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales", "warehouse")), db: Session = Depends(get_db)):
    return admin_dashboard_service.dashboard(db, dict(request.query_params), staff)
