"""
Service · Admin · Sản phẩm, danh mục, nhà cung cấp, giao hàng

Đổi giá ghi product_price_history. Xóa sản phẩm = ngừng bán (DISCONTINUED), không xóa cứng.

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def list_products(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/products — Danh sách sản phẩm quản trị"""
    raise not_implemented("admin_catalog.list_products")


def get_product(db: Session, id: int, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/products/{id} — Chi tiết sản phẩm quản trị"""
    raise not_implemented("admin_catalog.get_product")


def create_product(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/products — Tạo sản phẩm"""
    raise not_implemented("admin_catalog.create_product")


def update_product(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/products/{id} — Sửa sản phẩm (đổi giá ghi lịch sử giá)"""
    raise not_implemented("admin_catalog.update_product")


def delete_product(db: Session, id: int, staff: Any) -> Any:
    """DELETE /admin/products/{id} — Ngừng bán (xóa mềm)"""
    raise not_implemented("admin_catalog.delete_product")


def list_categories(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/categories — Danh mục quản trị"""
    raise not_implemented("admin_catalog.list_categories")


def create_category(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/categories — Tạo quầy / nhóm — menu cửa hàng tự cập nhật"""
    raise not_implemented("admin_catalog.create_category")


def update_category(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/categories/{id} — Sửa / ẩn danh mục, thứ tự"""
    raise not_implemented("admin_catalog.update_category")


def list_suppliers(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/suppliers — Nhà cung cấp"""
    raise not_implemented("admin_catalog.list_suppliers")


def create_supplier(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/suppliers — Thêm nhà cung cấp"""
    raise not_implemented("admin_catalog.create_supplier")


def update_supplier(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/suppliers/{id} — Sửa nhà cung cấp"""
    raise not_implemented("admin_catalog.update_supplier")


def get_delivery_config(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/delivery/config — Cấu hình giao: khu vực, khung giờ, sức chứa, cutoff, phí"""
    raise not_implemented("admin_catalog.get_delivery_config")


def put_delivery_config(db: Session, payload: Any, staff: Any) -> Any:
    """PUT /admin/delivery/config — Lưu cấu hình giao"""
    raise not_implemented("admin_catalog.put_delivery_config")


def delivery_slots(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/delivery/slots — Tình trạng đặt chỗ các khung giờ"""
    raise not_implemented("admin_catalog.delivery_slots")
