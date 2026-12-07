"""Controller · Admin · Flash sale, công thức, AI. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_marketing_service

router = APIRouter(tags=["Admin · Flash sale, công thức, AI"])


@router.get("/admin/flash-sales", summary="Các phiên flash sale", description="Quyền: nhân viên: admin")
def list_flash_sales(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_marketing_service.list_flash_sales(db, dict(request.query_params), staff)


@router.post("/admin/flash-sales", summary="Tạo phiên: món, giá sale, quota, giờ", description="Quyền: nhân viên: admin")
def create_flash_sale(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_marketing_service.create_flash_sale(db, payload, staff)


@router.post("/admin/flash-sales/{id}/stop", summary="Dừng phiên đang chạy", description="Quyền: nhân viên: admin")
def stop_flash_sale(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_marketing_service.stop_flash_sale(db, id, payload, staff)


@router.post(
    "/admin/flash-sales/{id}/approve-below-cost", summary="Duyệt bán dưới giá vốn (hàng cận hạn)", description="Quyền: nhân viên: admin"
)
def approve_below_cost(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_marketing_service.approve_below_cost(db, id, payload, staff)


@router.get("/admin/flash-sales/near-expiry", summary="Gợi ý món cận hạn nên đưa vào flash sale", description="Quyền: nhân viên: admin")
def near_expiry(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_marketing_service.near_expiry(db, dict(request.query_params), staff)


@router.get("/admin/recipes", summary="Công thức quản trị", description="Quyền: nhân viên: admin")
def list_recipes(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_marketing_service.list_recipes(db, dict(request.query_params), staff)


@router.get("/admin/recipes/coverage", summary="Độ phủ nguyên liệu: công thức nào thiếu sản phẩm", description="Quyền: nhân viên: admin")
def recipe_coverage(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_marketing_service.recipe_coverage(db, dict(request.query_params), staff)


@router.get("/admin/recipes/{id}", summary="Chi tiết công thức", description="Quyền: nhân viên: admin")
def get_recipe(id: int, request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_marketing_service.get_recipe(db, id, dict(request.query_params), staff)


@router.patch("/admin/recipes/{id}", summary="Sửa công thức", description="Quyền: nhân viên: admin")
def update_recipe(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_marketing_service.update_recipe(db, id, payload, staff)


@router.post("/admin/recipes", summary="Tạo công thức", description="Quyền: nhân viên: admin")
def create_recipe(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_marketing_service.create_recipe(db, payload, staff)


@router.post("/admin/recipes/{id}/status", summary="Đăng / ẩn công thức", description="Quyền: nhân viên: admin")
def recipe_status(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_marketing_service.recipe_status(db, id, payload, staff)


@router.get("/admin/ai/logs", summary="Nhật ký câu hỏi AI (đã ẩn thông tin cá nhân)", description="Quyền: nhân viên: admin")
def ai_logs(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_marketing_service.ai_logs(db, dict(request.query_params), staff)


@router.post("/admin/ai/toggle", summary="Bật / tắt hỏi tự do bằng AI", description="Quyền: nhân viên: admin")
def ai_toggle(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_marketing_service.ai_toggle(db, payload, staff)
