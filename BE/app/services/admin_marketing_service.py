"""
Service · Admin · Flash sale, công thức, AI

Flash sale: 3 phiên chợ/ngày theo flash_sale_template; không có voucher (DEC-21). Bán dưới giá vốn phải
được admin duyệt (approve-below-cost). Giới hạn mỗi khách theo per_customer_limit (theo SĐT).

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def list_flash_sales(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/flash-sales — Các phiên flash sale"""
    raise not_implemented("admin_marketing.list_flash_sales")


def create_flash_sale(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/flash-sales — Tạo phiên: món, giá sale, quota, giờ"""
    raise not_implemented("admin_marketing.create_flash_sale")


def stop_flash_sale(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/flash-sales/{id}/stop — Dừng phiên đang chạy"""
    raise not_implemented("admin_marketing.stop_flash_sale")


def approve_below_cost(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/flash-sales/{id}/approve-below-cost — Duyệt bán dưới giá vốn (hàng cận hạn)"""
    raise not_implemented("admin_marketing.approve_below_cost")


def near_expiry(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/flash-sales/near-expiry — Gợi ý món cận hạn nên đưa vào flash sale"""
    raise not_implemented("admin_marketing.near_expiry")


def list_recipes(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/recipes — Công thức quản trị"""
    raise not_implemented("admin_marketing.list_recipes")


def recipe_coverage(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/recipes/coverage — Độ phủ nguyên liệu: công thức nào thiếu sản phẩm"""
    raise not_implemented("admin_marketing.recipe_coverage")


def get_recipe(db: Session, id: int, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/recipes/{id} — Chi tiết công thức"""
    raise not_implemented("admin_marketing.get_recipe")


def update_recipe(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """PATCH /admin/recipes/{id} — Sửa công thức"""
    raise not_implemented("admin_marketing.update_recipe")


def create_recipe(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/recipes — Tạo công thức"""
    raise not_implemented("admin_marketing.create_recipe")


def recipe_status(db: Session, id: int, payload: Any, staff: Any) -> Any:
    """POST /admin/recipes/{id}/status — Đăng / ẩn công thức"""
    raise not_implemented("admin_marketing.recipe_status")


def ai_logs(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/ai/logs — Nhật ký câu hỏi AI (đã ẩn thông tin cá nhân)"""
    raise not_implemented("admin_marketing.ai_logs")


def ai_toggle(db: Session, payload: Any, staff: Any) -> Any:
    """POST /admin/ai/toggle — Bật / tắt hỏi tự do bằng AI"""
    raise not_implemented("admin_marketing.ai_toggle")
