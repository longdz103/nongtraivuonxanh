"""Controller · Giao hàng. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import delivery_service

router = APIRouter(tags=["Giao hàng"])


@router.get("/delivery/areas", summary="Tỉnh/thành và phường/xã (địa chỉ 2 cấp), cờ phục vụ", description="Quyền: công khai")
def list_areas(request: Request, db: Session = Depends(get_db)):
    return delivery_service.list_areas(db, dict(request.query_params))


@router.get(
    "/delivery/options", summary="Kiểu giao + khung giờ còn chỗ + giờ nhận tại cửa hàng cho phường/xã", description="Quyền: công khai"
)
def delivery_options(request: Request, db: Session = Depends(get_db)):
    return delivery_service.delivery_options(db, dict(request.query_params))
