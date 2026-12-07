"""
Sinh khung sườn controller + service từ app/contract.py.

    python -m scripts.generate_stubs            # chỉ tạo file CHƯA có (an toàn, không ghi đè code đã viết)
    python -m scripts.generate_stubs --force    # ghi đè toàn bộ (cẩn thận!)
    python -m scripts.generate_stubs --docs     # chỉ sinh lại docs/API_CONTRACT.md

Luồng MVC của BE:
    controllers/<module>.py  (nhận request, kiểm quyền, validate)  →  services/<module>_service.py (quy tắc nghiệp vụ)
    →  repositories/*.py (SQL)  →  models/*.py (bảng)
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.contract import SPEC  # noqa: E402

TYPED_BODY = {
    ("cart", "quote_cart"): "CartQuoteIn",
    ("orders", "preview_order"): "OrderPreviewIn",
    ("orders", "create_order"): "OrderCreateIn",
    ("orders", "lookup_order"): "OrderLookupIn",
    ("payments", "create_payment"): "PaymentCreateIn",
    ("admin_orders", "change_status"): "StatusChangeIn",
}

# Ghi chú nghiệp vụ đặt ở đầu mỗi service (tham chiếu mục trong tài liệu định hướng v0.12)
NOTES = {
    "catalog": "Chỉ trả sản phẩm ACTIVE. Giá hiển thị = giá flash sale nếu món đang trong phiên còn quota, ngược lại giá thường.\n"
    "Tìm kiếm bỏ dấu tiếng Việt (unaccent/collation utf8mb4_0900_ai_ci). 'Còn hàng' = tồn khả dụng > 0.",
    "delivery": "Địa chỉ 2 cấp (tỉnh/thành → phường/xã). Khung giờ: sức chứa theo ngày (slot_bookings); qua 15:00 (cutoff)\n"
    "thì khung sớm nhất là sáng mai. Phường served=false → chỉ cho nhận tại cửa hàng. EXPRESS chỉ phường express=true.",
    "cart": "Giỏ khách vãng lai nằm ở localStorage FE; BE chỉ báo giá (/cart/quote). Khách đăng nhập: giỏ lưu cart_items,\n"
    "gộp khi đăng nhập (/cart/merge: cộng số lượng, cắt theo tồn khả dụng & giới hạn flash sale).",
    "orders": "Tạo đơn trong MỘT transaction: kiểm tồn khả dụng (SELECT … FOR UPDATE) → giữ hàng (stock_reservations)\n"
    "→ tăng slot_bookings → tăng flash_sale_items.sold có điều kiện quota → ghi order + items + status_history.\n"
    "Bắt buộc header Idempotency-Key (bảng idempotency_keys). SĐT bị chặn → 403 PHONE_BLOCKED.\n"
    "COD → PENDING_CONFIRMATION; MOCKPAY → PENDING_PAYMENT (giữ 15 phút); VIETQR → PENDING_PAYMENT chờ nhân viên xác nhận.\n"
    "Tra cứu đơn: mã + SĐT, giới hạn 10 lần/giờ/IP, SĐT trả về đã che (09xx xxx 678). Đổi trả: trong 24 giờ kể từ DELIVERED.",
    "payments": "Webhook: xem app/core/webhook.py. Xử lý trong một transaction: lưu nonce → khóa payment theo paymentRef\n"
    "→ trạng thái cuối thì trả 200 không làm gì (idempotent) → lệch orderCode/amount → NEEDS_REVIEW\n"
    "→ SUCCEEDED: payment PAID, đơn CONFIRMED, ghi sổ quỹ EWALLET_MOCK (thu bán hàng, thu phí giao, chi phí cổng 1,1%).\n"
    "Đơn đã hủy vì hết hạn mà webhook thành công đến muộn → NEEDS_REVIEW (không tự mở lại đơn).",
    "recipes": "Gợi ý rule-based: điểm = tỉ lệ nguyên liệu MAIN còn hàng (bỏ qua is_pantry), ưu tiên món dùng hàng cận hạn/flash sale.\n"
    "Quy đổi: số gói = ceil(qty_per_serving × khẩu phần / base_per_pack). AI chỉ là tùy chọn; luôn có fallback rule-based.",
    "content": "Trang chính sách lấy từ content_pages (Markdown). Analytics chỉ ghi khi khách đã đồng ý cookie.",
    "account": "Vai trò lấy từ MySQL. Xuất dữ liệu / xóa tài khoản tạo data_requests để admin xử lý (NĐ 13/2023).",
    "admin_dashboard": "Doanh thu thuần ghi nhận khi đơn DELIVERED (BR-FIN-06). Biên lãi gộp = (doanh thu − giá vốn) / doanh thu.\n"
    "Hao hụt = (hủy hàng + thiếu kiểm kê) theo giá vốn / giá vốn hàng bán. Truy vấn mẫu: DA/sql/queries/.",
    "admin_orders": "Đổi trạng thái theo ORDER_TRANSITIONS (FE src/models/order.ts). Xuất kho FEFO khi PREPARING;\n"
    "DELIVERED → phát hành phiếu bán hàng PBH-YYYYMMDD-NNNN (receipt_counters FOR UPDATE), ghi COD_CLEARING nếu COD.\n"
    "Hủy → trả giữ hàng, trả slot, giảm flash sold. Mọi thao tác ghi audit_logs. Xem SĐT đầy đủ phải ghi audit.",
    "admin_catalog": "Đổi giá ghi product_price_history. Xóa sản phẩm = ngừng bán (DISCONTINUED), không xóa cứng.",
    "admin_inventory": "stock_movements chỉ ghi thêm (PATCH/DELETE → 409 APPEND_ONLY). Duyệt phiếu nhập: tạo batch,\n"
    "movement NHAP_MUA, cập nhật avg_cost = (tồn×giá cũ + nhập×giá nhập)/(tồn+nhập), tăng công nợ NCC.",
    "admin_finance": "cash_transactions chỉ ghi thêm; sửa sai bằng bút toán đảo. Phiếu chi ≥ LARGE_EXPENSE_THRESHOLD cần admin duyệt.\n"
    "Kỳ đã khóa: không ghi vào kỳ đó nữa. VietQR: bank_txn_id không được trùng (UNIQUE).",
    "admin_marketing": "Flash sale: 3 phiên chợ/ngày theo flash_sale_template; không có voucher (DEC-21). Bán dưới giá vốn phải\n"
    "được admin duyệt (approve-below-cost). Giới hạn mỗi khách theo per_customer_limit (theo SĐT).",
    "admin_customers": "SĐT hiển thị dạng che. Danh sách chặn lưu HMAC của SĐT (app/core/phone.py).",
    "admin_content": "Nội dung Markdown; FE render an toàn (không cho HTML thô).",
    "admin_reports": "Mọi báo cáo có tham số from/to (giờ VN). Xuất CSV (UTF-8 BOM) phải gọi /admin/exports/log.",
    "admin_system": "Admin không tự hạ quyền / tự khóa mình. demo/reset chỉ chạy khi APP_ENV=demo.",
    "health": "",
}

AUTH_DEP = {
    "public": None,
    "optional": "user: CurrentUser | None = Depends(get_optional_user)",
    "customer": "user: CurrentUser = Depends(require_customer)",
    "webhook": None,
}


def py_type(name: str) -> str:
    return "int" if name in {"id", "pid"} else "str"


def auth_param(auth: str) -> str | None:
    if auth in AUTH_DEP:
        return AUTH_DEP[auth]
    roles = ", ".join(f'"{r}"' for r in auth.split(","))
    return f"staff: CurrentUser = Depends(require_roles({roles}))"


def auth_label(auth: str) -> str:
    return {
        "public": "công khai",
        "optional": "khách vãng lai hoặc đã đăng nhập",
        "customer": "khách đã đăng nhập",
        "webhook": "webhook (HMAC)",
    }.get(auth, "nhân viên: " + auth.replace(",", ", "))


def gen_controller(module: str, title: str, routes: list) -> str:
    is_admin = module.startswith("admin_")
    svc = f"{module}_service"
    typed = sorted({TYPED_BODY[(module, r[2])] for r in routes if (module, r[2]) in TYPED_BODY})
    out = [f'"""Controller · {title}. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""']
    out.append("from typing import Any\n")
    out.append("from fastapi import APIRouter, Body, Depends, Header, Request")
    out.append("from sqlalchemy.orm import Session\n")
    out.append("from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401")
    out.append("from app.db.session import get_db")
    if typed:
        out.append(f"from app.schemas.order import {', '.join(typed)}")
    out.append(f"from app.services import {svc}\n")
    tag = title
    out.append(f'router = APIRouter(tags=["{tag}"])\n')
    for method, path, func, summary, auth in routes:
        params = re.findall(r"\{(\w+)\}", path)
        args = [f"{p}: {py_type(p)}" for p in params]
        if method in ("POST", "PUT", "PATCH") and auth != "webhook":
            t = TYPED_BODY.get((module, func))
            args.append(f"payload: {t}" if t else "payload: dict[str, Any] = Body(default_factory=dict)")
        if method == "GET":
            args.append("request: Request")
        if func in ("create_order", "create_payment"):
            args.append('idempotency_key: str = Header(alias="Idempotency-Key")')
        if auth == "webhook":
            args.append("request: Request")
            args.append('x_mockpay_signature: str | None = Header(default=None, alias="X-MockPay-Signature")')
        dep = auth_param(auth)
        if dep:
            args.append(dep)
        args.append("db: Session = Depends(get_db)")
        call_args = ["db"] + params
        if "payload" in " ".join(args):
            call_args.append("payload")
        if method == "GET":
            call_args.append("dict(request.query_params)")
        if dep:
            call_args.append(dep.split(":")[0])
        if func in ("create_order", "create_payment"):
            call_args.append("idempotency_key")
        is_async = auth == "webhook"
        out.append(f'@router.{method.lower()}("{path}", summary="{summary}", description="Quyền: {auth_label(auth)}")')
        out.append(f"{'async ' if is_async else ''}def {func}({', '.join(args)}):")
        if auth == "webhook":
            out.append("    from app.core import webhook")
            out.append("")
            out.append("    raw = await request.body()  # HMAC trên RAW body — đọc trước khi parse JSON")
            out.append("    event = webhook.verify(raw, x_mockpay_signature)")
            out.append(f"    return {svc}.{func}(db, event)")
        else:
            out.append(f"    return {svc}.{func}({', '.join(call_args)})")
        out.append("\n")
    del is_admin
    return "\n".join(out).rstrip() + "\n"


def gen_service(module: str, title: str, routes: list) -> str:
    note = NOTES.get(module, "")
    out = [f'"""\nService · {title}\n']
    if note:
        out.append(note + "\n")
    out.append('Mỗi hàm hiện `raise not_implemented(...)` → API trả 501. BE thay bằng code thật, giữ chữ ký."""')
    out.append("from typing import Any\n")
    out.append("from sqlalchemy.orm import Session\n")
    out.append("from app.core.errors import not_implemented\n")
    for method, path, func, summary, auth in routes:
        params = re.findall(r"\{(\w+)\}", path)
        args = ["db: Session"] + [f"{p}: {py_type(p)}" for p in params]
        if auth == "webhook":
            args.append("event: dict[str, Any]")
        elif method in ("POST", "PUT", "PATCH"):
            args.append("payload: Any")
        if method == "GET":
            args.append("query: dict[str, str]")
        if auth not in ("public", "webhook"):
            args.append("user: Any = None" if auth == "optional" else ("user: Any" if auth == "customer" else "staff: Any"))
        if func in ("create_order", "create_payment"):
            args.append('idempotency_key: str = ""')
        out.append(f"\ndef {func}({', '.join(args)}) -> Any:")
        out.append(f'    """{method} {path} — {summary}"""')
        out.append(f'    raise not_implemented("{module}.{func}")\n')
    return "\n".join(out).rstrip() + "\n"


def gen_docs() -> str:
    lines = [
        "# Hợp đồng API `/api/v1` — Vườn Xanh",
        "",
        "> Sinh tự động từ `BE/app/contract.py` (`python -m scripts.generate_stubs --docs`). Không sửa tay.",
        "> FE gọi đúng các endpoint này qua `FE/src/services/*.service.ts`; khi `VITE_USE_MOCK=true` thì mock trong trình duyệt trả lời thay BE.",
        "",
        "## Quy ước chung",
        "",
        "| Mục | Quy ước |",
        "|---|---|",
        "| Base URL | `https://<render-app>.onrender.com/api/v1` (local: `http://127.0.0.1:8000/api/v1`) |",
        "| Xác thực | `Authorization: Bearer <access token>` (JWT do `/auth/login` cấp); bản demo chấp nhận `Bearer demo:<email>` |",
        "| Vai trò | đọc từ bảng `users` (MySQL), không tin claim trong JWT |",
        "| JSON | camelCase; tiền là số nguyên VND; thời gian ISO 8601 (UTC, FE hiển thị giờ VN) |",
        "| Phân trang | `?page=1&pageSize=20` → `{ items, total, page, pageSize }` |",
        "| Lỗi | `{ code, message, fieldErrors?, traceId }` — 400/401/403/404/409/422/429/501 |",
        "| Idempotency | `POST /orders`, `POST /payments` bắt buộc header `Idempotency-Key` (UUID) |",
        "| Chưa hiện thực | trả `501 NOT_IMPLEMENTED` kèm `operation` |",
        "",
    ]
    total = 0
    for module, (title, routes) in SPEC.items():
        lines += [
            f"## {title}",
            "",
            f"Controller: `app/controllers/{'admin/' if module.startswith('admin_') else ''}{module}.py` · Service: `app/services/{module}_service.py`",
            "",
        ]
        lines += ["| Method | Path | Mô tả | Quyền |", "|---|---|---|---|"]
        for method, path, _func, summary, auth in routes:
            lines.append(f"| `{method}` | `/api/v1{path}` | {summary} | {auth_label(auth)} |")
            total += 1
        lines.append("")
    lines.insert(3, f"> Tổng cộng **{total} endpoint**.")
    return "\n".join(lines)


def main() -> None:
    force = "--force" in sys.argv
    (ROOT / "docs").mkdir(exist_ok=True)
    (ROOT / "docs" / "API_CONTRACT.md").write_text(gen_docs(), encoding="utf-8")
    if "--docs" in sys.argv:
        return
    written = 0
    for module, (title, routes) in SPEC.items():
        if module == "health":
            continue  # health viết tay (đã chạy thật)
        cdir = ROOT / "app" / "controllers" / ("admin" if module.startswith("admin_") else "")
        targets = {
            cdir / f"{module}.py": gen_controller(module, title, routes),
            ROOT / "app" / "services" / f"{module}_service.py": gen_service(module, title, routes),
        }
        for path, src in targets.items():
            if path.exists() and not force:
                continue
            path.write_text(src, encoding="utf-8")
            written += 1
    print(f"Đã ghi {written} file + docs/API_CONTRACT.md — chạy tiếp: ruff check . --fix && ruff format .")


if __name__ == "__main__":
    main()
