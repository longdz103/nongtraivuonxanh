# Từ điển dữ liệu

> Lược đồ đầy đủ: `DA/sql/schema.sql` (sinh từ `BE/app/models`). ERD: `erd.md`. Bảng dưới mô tả **ý nghĩa nghiệp vụ** và bất biến.

## Quy ước chung

| Quy ước | Chi tiết |
|---|---|
| Khóa | `id BIGINT AUTO_INCREMENT`; mã nghiệp vụ riêng có UNIQUE (`orders.code` DH0001, `receipts.code` PBH-…, `goods_receipts.code` PN0001) |
| Tiền | `BIGINT` VND, không số lẻ |
| Thời gian | `DATETIME` UTC; `created_at`/`updated_at` mặc định `now()` |
| Append-only | `stock_movements`, `cash_transactions`, `order_status_history`, `audit_logs` — chỉ INSERT, sửa sai bằng bút toán đảo `reversal_of` |
| Xóa | không xóa cứng dữ liệu đã được tham chiếu; dùng `status` (HIDDEN/DISCONTINUED/locked) |
| JSON ↔ cột | API camelCase (`deliveredAt`) ↔ cột snake_case (`delivered_at`) |
| Dữ liệu cá nhân | SĐT hiển thị che; `blocked_phones` chỉ lưu HMAC; log không chứa token/mật khẩu |

## Nhóm bảng

| Nhóm | Bảng | Ghi chú nghiệp vụ |
|---|---|---|
| Người dùng | `users`, `addresses`, `wishlist_items`, `cart_items` | vai trò `admin/sales/warehouse/customer` lấy từ đây, không từ JWT; địa chỉ 2 cấp tỉnh → phường |
| Danh mục | `categories`, `suppliers`, `products`, `product_price_history`, `reviews` | `categories.parent_id NULL` = quầy; giá theo gói, `base_per_pack` quy đổi gam/ml; `avg_cost` giá vốn bình quân |
| Kho | `batches`, `stock_movements`, `stock_reservations`, `goods_receipts(_lines)`, `stock_disposals`, `stocktakes(_lines)` | tồn = Σ movements; khả dụng = tồn − giữ ACTIVE; FEFO theo `batches.expiry_date` |
| Đơn hàng | `orders`, `order_items`, `order_status_history`, `receipts`, `receipt_counters`, `return_requests`, `idempotency_keys` | `order_items` chụp tên/giá/thuế/giá vốn lúc bán; `customer_id NULL` = khách vãng lai; 1 phiếu ISSUED / đơn |
| Thanh toán | `payments`, `payment_webhook_events` | `payment_ref` khóa idempotent; `nonce` UNIQUE chống replay; `bank_txn_id` UNIQUE (VietQR) |
| Tiền | `cash_transactions`, `cod_settlements(_lines)`, `supplier_payments`, `accounting_periods`, `tax_profiles` | 4 quỹ CASH/BANK/EWALLET_MOCK/COD_CLEARING; kỳ CLOSED không nhận bút toán mới |
| Marketing | `flash_sales`, `flash_sale_items`, `recipes`, `recipe_ingredients`, `ai_logs` | `sold ≤ quota` cập nhật có điều kiện; `is_pantry` = gia vị nhà có sẵn |
| Giao hàng | `provinces`, `wards`, `delivery_slots`, `slot_bookings` | `wards.served/express`; `slot_bookings` UNIQUE (ngày, khung) |
| Hệ thống | `settings`, `content_pages`, `faqs`, `contact_messages`, `blocked_phones`, `data_requests`, `audit_logs`, `analytics_events` | analytics chỉ ghi khi đồng ý cookie, không PII |

## Danh mục mã (enum)

| Trường | Giá trị |
|---|---|
| `orders.status` | PENDING_PAYMENT, PENDING_CONFIRMATION, CONFIRMED, PREPARING, SHIPPING, READY_FOR_PICKUP, DELIVERED, DELIVERY_FAILED, COMPLETED, CANCELLED, RETURN_REQUESTED, RETURN_APPROVED, RETURN_REJECTED |
| `orders.payment_status` | UNPAID, PENDING, PAID, FAILED, CANCELLED, EXPIRED, NEEDS_REVIEW, REFUNDED |
| `orders.delivery_type` | SLOT (theo khung giờ), EXPRESS (2 giờ), PICKUP (tại cửa hàng) |
| `orders.out_of_stock_option` | REPLACE (≤ giá + 10%), CALL (chờ 30'), REMOVE |
| `stock_movements.type` | NHAP_MUA, XUAT_BAN, TRA_HANG, HUY_HONG, KIEM_KE_THUA, KIEM_KE_THIEU, DIEU_CHINH |
| `cash_transactions.category` | SO_DU_DAU_KY, THU_BAN_HANG, THU_PHI_GIAO, CHI_NHAP_HANG, CHI_PHI_CONG_TT, CHI_PHI_COD, CHI_HOAN_TIEN, CHI_VAN_HANH, … (mục 20.2) |
| `products.tax_category` | NONG_SAN_TUOI, NONG_SAN_SO_CHE, CHE_BIEN, KHAC |
