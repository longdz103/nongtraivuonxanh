"""
Service · Admin · Dashboard

Doanh thu thuần ghi nhận khi đơn DELIVERED (BR-FIN-06). Biên lãi gộp = (doanh thu − giá vốn) / doanh thu.
Hao hụt = (hủy hàng + thiếu kiểm kê) theo giá vốn / giá vốn hàng bán. Truy vấn mẫu: DA/sql/queries/.

Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""

from typing import Any

from sqlalchemy.orm import Session

from app.core.errors import not_implemented


def dashboard(db: Session, query: dict[str, str], staff: Any) -> Any:
    """GET /admin/dashboard — KPI: doanh thu, số đơn, AOV, tỷ lệ hủy, biên lãi gộp, hao hụt, cảnh báo"""
    raise not_implemented("admin_dashboard.dashboard")
