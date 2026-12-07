# Vườn Xanh chạy thật trên MySQL — kế hoạch

> REQUIRED SUB-SKILL: superpowers:executing-plans. Mỗi đợt: test viết trước, chạy xanh, commit + push.

**Mục tiêu:** toàn bộ dữ liệu và nghiệp vụ chạy từ MySQL qua BE thật; FE bỏ mock (VITE_USE_MOCK=false).
Danh mục nông sản chay, ~1000 sản phẩm có ảnh riêng, 50 set nấu ăn gia đình.

**Quyết định của chủ dự án (2026-10-19):** làm thật toàn bộ BE · ảnh riêng từng sản phẩm · chỉ nông sản chay (có trứng, đậu phụ).

**Bản tham chiếu nghiệp vụ:** FE mock (`FE/src/services/mock/handlers/*`, `logic/*`) — đã chạy đúng hợp đồng `BE/app/contract.py`
và được test (`FE/tests/mock-api.test.ts`). Mỗi service BE viết lại theo đúng hành vi đó bằng SQLAlchemy.

## Ràng buộc chung
- Chạy được trên MySQL 8 (Aiven) và MariaDB 10.4 (XAMPP); test chạy SQLite in-memory (`tests/conftest.py`).
- Không đổi hợp đồng API (đường dẫn, tên trường camelCase) trừ phần thêm mới (set nấu ăn).
- Tiền là số nguyên VND; giờ lưu UTC, hiển thị Asia/Ho_Chi_Minh.
- Quyền: deny-by-default ở mọi endpoint quản trị (`require_roles`).

## Đợt A — Danh mục + dữ liệu
1. Cây danh mục mới (bỏ trùng "Trứng & đậu" → "Trứng, đậu phụ"):
   Rau lá & rau thơm · Củ quả · Nấm · Trái cây · Trứng, đậu phụ & đồ chay · Gạo, ngũ cốc & đồ khô · Gia vị & nước chấm · Set nấu ăn.
2. `DA/scripts/build_catalog.py`: sinh ~1000 SKU từ danh sách mặt hàng gốc × biến thể (quy cách, xuất xứ, hữu cơ/VietGAP, thương hiệu với đồ khô/gia vị).
3. 50 set nấu ăn gia đình (chay, 2–4 người): mỗi set là một sản phẩm trong danh mục "Set nấu ăn" + bảng `product_bundle_items` (set → sản phẩm thành phần, số lượng).
4. Lô hàng (tồn kho) cho mọi SKU để bán được ngay.

## Đợt B — Ảnh riêng từng sản phẩm
- `DA/scripts/fetch_product_images.mjs`: tìm ảnh Wikimedia Commons theo từ khoá tiếng Anh/latin của mặt hàng, mỗi SKU một ảnh khác nhau;
  lưu URL ảnh thu nhỏ 500px + tác giả/giấy phép (`DA/data/product_images.json`), trang ghi nguồn.

## Đợt C — BE thật (theo thứ tự phụ thuộc)
C1 catalog, content, recipes, delivery (công khai) · C2 cart quote, orders, payments (MockPay), account ·
C3 admin catalog + inventory (lô, nhập, xuất, kiểm kê, FEFO) · C4 admin orders + delivery + receipts + returns ·
C5 finance (sổ quỹ, COD, nhà cung cấp, kỳ kế toán) · C6 marketing (flash sale, công thức/AI), customers, content ·
C7 reports + dashboard + system (nhân viên, cài đặt, nhật ký).

## Đợt D — FE dùng BE thật
- run.py và Vercel: VITE_USE_MOCK=false. Chạy E2E Playwright trên BE thật, sửa chỗ lệch hợp đồng.

## Đợt E — Triển khai
- BE + MySQL online (cần chủ dự án đăng nhập Google một lần), seed dữ liệu, nối Vercel.
