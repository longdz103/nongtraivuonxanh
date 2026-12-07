"""Controller · Admin · Sản phẩm, danh mục, nhà cung cấp, giao hàng. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import admin_catalog_service

router = APIRouter(tags=["Admin · Sản phẩm, danh mục, nhà cung cấp, giao hàng"])


@router.get("/admin/products", summary="Danh sách sản phẩm quản trị", description="Quyền: nhân viên: admin")
def list_products(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_catalog_service.list_products(db, dict(request.query_params), staff)


@router.get("/admin/products/{id}", summary="Chi tiết sản phẩm quản trị", description="Quyền: nhân viên: admin")
def get_product(id: int, request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_catalog_service.get_product(db, id, dict(request.query_params), staff)


@router.post("/admin/products", summary="Tạo sản phẩm", description="Quyền: nhân viên: admin")
def create_product(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_catalog_service.create_product(db, payload, staff)


@router.patch("/admin/products/{id}", summary="Sửa sản phẩm (đổi giá ghi lịch sử giá)", description="Quyền: nhân viên: admin")
def update_product(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_catalog_service.update_product(db, id, payload, staff)


@router.delete("/admin/products/{id}", summary="Ngừng bán (xóa mềm)", description="Quyền: nhân viên: admin")
def delete_product(id: int, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_catalog_service.delete_product(db, id, staff)


@router.get("/admin/categories", summary="Danh mục quản trị", description="Quyền: nhân viên: admin")
def list_categories(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_catalog_service.list_categories(db, dict(request.query_params), staff)


@router.post("/admin/categories", summary="Tạo quầy / nhóm — menu cửa hàng tự cập nhật", description="Quyền: nhân viên: admin")
def create_category(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_catalog_service.create_category(db, payload, staff)


@router.patch("/admin/categories/{id}", summary="Sửa / ẩn danh mục, thứ tự", description="Quyền: nhân viên: admin")
def update_category(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_catalog_service.update_category(db, id, payload, staff)


@router.get("/admin/suppliers", summary="Nhà cung cấp", description="Quyền: nhân viên: admin, warehouse")
def list_suppliers(request: Request, staff: CurrentUser = Depends(require_roles("admin", "warehouse")), db: Session = Depends(get_db)):
    return admin_catalog_service.list_suppliers(db, dict(request.query_params), staff)


@router.post("/admin/suppliers", summary="Thêm nhà cung cấp", description="Quyền: nhân viên: admin")
def create_supplier(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_catalog_service.create_supplier(db, payload, staff)


@router.patch("/admin/suppliers/{id}", summary="Sửa nhà cung cấp", description="Quyền: nhân viên: admin")
def update_supplier(
    id: int,
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_catalog_service.update_supplier(db, id, payload, staff)


@router.get(
    "/admin/delivery/config", summary="Cấu hình giao: khu vực, khung giờ, sức chứa, cutoff, phí", description="Quyền: nhân viên: admin"
)
def get_delivery_config(request: Request, staff: CurrentUser = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return admin_catalog_service.get_delivery_config(db, dict(request.query_params), staff)


@router.put("/admin/delivery/config", summary="Lưu cấu hình giao", description="Quyền: nhân viên: admin")
def put_delivery_config(
    payload: dict[str, Any] = Body(default_factory=dict),
    staff: CurrentUser = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    return admin_catalog_service.put_delivery_config(db, payload, staff)


@router.get("/admin/delivery/slots", summary="Tình trạng đặt chỗ các khung giờ", description="Quyền: nhân viên: admin, sales, warehouse")
def delivery_slots(
    request: Request, staff: CurrentUser = Depends(require_roles("admin", "sales", "warehouse")), db: Session = Depends(get_db)
):
    return admin_catalog_service.delivery_slots(db, dict(request.query_params), staff)
