# Hợp đồng API `/api/v1` — Vườn Xanh

> Sinh tự động từ `BE/app/contract.py` (`python -m scripts.generate_stubs --docs`). Không sửa tay.
> Tổng cộng **172 endpoint**.
> FE gọi đúng các endpoint này qua `FE/src/services/*.service.ts`; khi `VITE_USE_MOCK=true` thì mock trong trình duyệt trả lời thay BE.

## Quy ước chung

| Mục | Quy ước |
|---|---|
| Base URL | `https://<render-app>.onrender.com/api/v1` (local: `http://127.0.0.1:8000/api/v1`) |
| Xác thực | `Authorization: Bearer <access token>` (JWT do `/auth/login` cấp); bản demo chấp nhận `Bearer demo:<email>` |
| Vai trò | đọc từ bảng `users` (MySQL), không tin claim trong JWT |
| JSON | camelCase; tiền là số nguyên VND; thời gian ISO 8601 (UTC, FE hiển thị giờ VN) |
| Phân trang | `?page=1&pageSize=20` → `{ items, total, page, pageSize }` |
| Lỗi | `{ code, message, fieldErrors?, traceId }` — 400/401/403/404/409/422/429/501 |
| Idempotency | `POST /orders`, `POST /payments` bắt buộc header `Idempotency-Key` (UUID) |
| Chưa hiện thực | trả `501 NOT_IMPLEMENTED` kèm `operation` |

## Sức khỏe hệ thống

Controller: `app/controllers/health.py` · Service: `app/services/health_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/health/live` | Liveness — tiến trình còn sống | công khai |
| `GET` | `/api/v1/health/ready` | Readiness — kết nối được MySQL | công khai |

## Xác thực

Controller: `app/controllers/auth.py` · Service: `app/services/auth_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Đăng ký tài khoản khách (tên TK + SĐT + mật khẩu, email tuỳ chọn) | công khai |
| `POST` | `/api/v1/auth/login` | Đăng nhập bằng tên tài khoản hoặc SĐT + mật khẩu | công khai |
| `POST` | `/api/v1/auth/google` | Đăng nhập Google (ID token từ Google Identity Services) | công khai |
| `POST` | `/api/v1/auth/refresh` | Đổi refresh token lấy cặp token mới (xoay vòng) | công khai |
| `POST` | `/api/v1/auth/logout` | Đăng xuất: thu hồi refresh token | công khai |
| `POST` | `/api/v1/auth/change-password` | Đổi mật khẩu (thu hồi các phiên khác) | nhân viên: admin, sales, warehouse, customer |

## Danh mục & sản phẩm (cửa hàng)

Controller: `app/controllers/catalog.py` · Service: `app/services/catalog_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/categories` | Cây danh mục (quầy → nhóm) cho menu | công khai |
| `GET` | `/api/v1/products` | Danh sách sản phẩm: lọc quầy, giá, còn hàng, sắp xếp, phân trang | công khai |
| `GET` | `/api/v1/products/{slug}` | Chi tiết sản phẩm theo slug | công khai |
| `GET` | `/api/v1/products/{slug}/related` | Sản phẩm liên quan / hay mua cùng | công khai |
| `GET` | `/api/v1/products/{slug}/reviews` | Đánh giá đã duyệt của sản phẩm | công khai |
| `GET` | `/api/v1/search/suggest` | Gợi ý tìm kiếm (sản phẩm + công thức), bỏ dấu | công khai |
| `GET` | `/api/v1/storefront/today` | Dữ liệu trang chủ: hàng về sáng nay, phiên chợ, gợi ý | công khai |
| `GET` | `/api/v1/flash-sales/current` | Các phiên flash sale hôm nay (3 phiên chợ) | công khai |

## Giao hàng

Controller: `app/controllers/delivery.py` · Service: `app/services/delivery_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/delivery/areas` | Tỉnh/thành và phường/xã (địa chỉ 2 cấp), cờ phục vụ | công khai |
| `GET` | `/api/v1/delivery/options` | Kiểu giao + khung giờ còn chỗ + giờ nhận tại cửa hàng cho phường/xã | công khai |

## Giỏ hàng

Controller: `app/controllers/cart.py` · Service: `app/services/cart_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `POST` | `/api/v1/cart/quote` | Báo giá giỏ (giá hiện hành, flash sale, tồn khả dụng) — không cần đăng nhập | công khai |
| `GET` | `/api/v1/cart/items` | Giỏ đã lưu của khách đăng nhập | khách đã đăng nhập |
| `POST` | `/api/v1/cart/items` | Thêm món vào giỏ đã lưu | khách đã đăng nhập |
| `PATCH` | `/api/v1/cart/items/{pid}` | Đổi số lượng món | khách đã đăng nhập |
| `DELETE` | `/api/v1/cart/items/{pid}` | Bỏ món khỏi giỏ | khách đã đăng nhập |
| `DELETE` | `/api/v1/cart/items` | Xóa giỏ | khách đã đăng nhập |
| `POST` | `/api/v1/cart/merge` | Gộp giỏ trên máy vào giỏ tài khoản sau đăng nhập | khách đã đăng nhập |

## Đặt hàng & đơn của khách

Controller: `app/controllers/orders.py` · Service: `app/services/orders_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `POST` | `/api/v1/orders/preview` | Tính thử đơn: tạm tính, phí giao, miễn phí giao, cảnh báo SĐT bị chặn | công khai |
| `POST` | `/api/v1/orders` | Tạo đơn (khách vãng lai hoặc đăng nhập). Bắt buộc Idempotency-Key | khách vãng lai hoặc đã đăng nhập |
| `POST` | `/api/v1/orders/lookup` | Tra cứu đơn bằng mã đơn + SĐT (giới hạn tần suất) | công khai |
| `GET` | `/api/v1/orders/{code}` | Chi tiết đơn (khách vãng lai dùng guest token) | khách vãng lai hoặc đã đăng nhập |
| `POST` | `/api/v1/orders/{code}/cancel` | Khách hủy đơn khi còn Chờ xác nhận / Chờ thanh toán | khách vãng lai hoặc đã đăng nhập |
| `POST` | `/api/v1/orders/{code}/received` | Khách xác nhận đã nhận hàng | khách vãng lai hoặc đã đăng nhập |
| `POST` | `/api/v1/orders/{code}/returns` | Yêu cầu đổi trả trong 24 giờ, có ảnh | khách vãng lai hoặc đã đăng nhập |
| `POST` | `/api/v1/orders/{code}/reviews` | Đánh giá sản phẩm của đơn đã hoàn tất | khách đã đăng nhập |
| `POST` | `/api/v1/orders/{code}/add-items` | Thêm món vào đơn còn Chờ xác nhận | khách vãng lai hoặc đã đăng nhập |
| `POST` | `/api/v1/orders/{code}/reorder` | Đặt lại: trả về giỏ gồm các món còn bán | khách vãng lai hoặc đã đăng nhập |
| `GET` | `/api/v1/orders/{code}/receipt` | Phiếu bán hàng của đơn (PBH-YYYYMMDD-NNNN) | khách vãng lai hoặc đã đăng nhập |
| `GET` | `/api/v1/me/orders` | Lịch sử đơn của khách | khách đã đăng nhập |
| `GET` | `/api/v1/me/orders/{code}` | Chi tiết đơn của khách | khách đã đăng nhập |
| `GET` | `/api/v1/me/returns` | Yêu cầu đổi trả của khách | khách đã đăng nhập |

## Thanh toán (MockPay / VietQR)

Controller: `app/controllers/payments.py` · Service: `app/services/payments_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `POST` | `/api/v1/payments` | Tạo phiên thanh toán MockPay cho đơn, giữ hàng 15 phút | khách vãng lai hoặc đã đăng nhập |
| `GET` | `/api/v1/mockpay/{ref}` | Trang cổng MockPay: thông tin phiên | công khai |
| `POST` | `/api/v1/mockpay/{ref}/simulate` | Giả lập kịch bản: SUCCESS, FAIL, CANCEL, DUPLICATE, WRONG_AMOUNT, BAD_SIGNATURE, LATE, REPLAY_OLD | công khai |
| `POST` | `/api/v1/payments/mockpay/webhook` | Webhook MockPay: HMAC-SHA256 raw body, timestamp ±5 phút, nonce, idempotent theo paymentRef | webhook (HMAC) |

## Công thức & gợi ý món

Controller: `app/controllers/recipes.py` · Service: `app/services/recipes_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/recipes` | Danh sách công thức: lọc bữa, thời gian, độ khó | công khai |
| `GET` | `/api/v1/recipes/suggest` | Hôm nay ăn gì: chấm điểm theo nguyên liệu còn hàng (rule-based) | công khai |
| `POST` | `/api/v1/recipes/suggest-for-cart` | Món nấu được từ giỏ hiện tại + món còn thiếu | công khai |
| `GET` | `/api/v1/recipes/{slug}` | Chi tiết công thức + nguyên liệu khớp sản phẩm | công khai |
| `POST` | `/api/v1/recipes/track-add` | Ghi nhận thêm nguyên liệu từ công thức vào giỏ | công khai |
| `POST` | `/api/v1/ai/suggest` | Hỏi tự do (AI có thể tắt, giới hạn tần suất, luôn có fallback rule-based) | công khai |

## Nội dung, liên hệ, analytics

Controller: `app/controllers/content.py` · Service: `app/services/content_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/content/pages/{slug}` | Trang chính sách / giới thiệu (Markdown) | công khai |
| `GET` | `/api/v1/content/faq` | Câu hỏi thường gặp | công khai |
| `GET` | `/api/v1/content/articles` | Bài viết đã xuất bản (lọc ?category=, phân trang) | công khai |
| `GET` | `/api/v1/content/articles/{slug}` | Chi tiết bài viết + sản phẩm, công thức liên quan | công khai |
| `GET` | `/api/v1/content/store` | Thông tin cửa hàng: tên, hotline, địa chỉ, giờ mở cửa | công khai |
| `POST` | `/api/v1/contact-messages` | Gửi lời nhắn liên hệ / khiếu nại | công khai |
| `POST` | `/api/v1/analytics/events` | Sự kiện analytics (chỉ khi khách đồng ý cookie) | khách vãng lai hoặc đã đăng nhập |

## Tài khoản khách hàng

Controller: `app/controllers/account.py` · Service: `app/services/account_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/me` | Hồ sơ người dùng hiện tại (role lấy từ MySQL) | nhân viên: admin, sales, warehouse, customer |
| `PATCH` | `/api/v1/me` | Sửa họ tên, SĐT, đồng ý analytics | khách đã đăng nhập |
| `GET` | `/api/v1/me/addresses` | Sổ địa chỉ | khách đã đăng nhập |
| `POST` | `/api/v1/me/addresses` | Thêm địa chỉ | khách đã đăng nhập |
| `PATCH` | `/api/v1/me/addresses/{id}` | Sửa địa chỉ / đặt mặc định | khách đã đăng nhập |
| `DELETE` | `/api/v1/me/addresses/{id}` | Xóa địa chỉ | khách đã đăng nhập |
| `GET` | `/api/v1/me/checkout-prefill` | Thông tin điền sẵn khi thanh toán | khách đã đăng nhập |
| `GET` | `/api/v1/me/wishlist` | Danh sách yêu thích | khách đã đăng nhập |
| `POST` | `/api/v1/me/wishlist/{pid}` | Thêm vào yêu thích | khách đã đăng nhập |
| `DELETE` | `/api/v1/me/wishlist/{pid}` | Bỏ khỏi yêu thích | khách đã đăng nhập |
| `POST` | `/api/v1/me/data-export` | Yêu cầu xuất dữ liệu cá nhân (NĐ 13/2023) | khách đã đăng nhập |
| `POST` | `/api/v1/me/deletion-request` | Yêu cầu xóa tài khoản | khách đã đăng nhập |

## Admin · Dashboard

Controller: `app/controllers/admin/admin_dashboard.py` · Service: `app/services/admin_dashboard_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/dashboard` | KPI: doanh thu, số đơn, AOV, tỷ lệ hủy, biên lãi gộp, hao hụt, cảnh báo | nhân viên: admin, sales, warehouse |

## Admin · Đơn hàng, đổi trả, phiếu bán hàng

Controller: `app/controllers/admin/admin_orders.py` · Service: `app/services/admin_orders_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/orders` | Danh sách đơn: lọc trạng thái, ngày, khung giờ, tìm mã/SĐT | nhân viên: admin, sales, warehouse |
| `GET` | `/api/v1/admin/orders/export` | Xuất CSV đơn hàng (ghi audit) | nhân viên: admin, sales |
| `GET` | `/api/v1/admin/orders/{code}` | Chi tiết đơn + lịch sử trạng thái + thanh toán | nhân viên: admin, sales, warehouse |
| `POST` | `/api/v1/admin/orders/{code}/status` | Đổi trạng thái theo máy trạng thái (ORDER_TRANSITIONS) | nhân viên: admin, sales, warehouse |
| `POST` | `/api/v1/admin/orders/{code}/reveal-phone` | Xem SĐT đầy đủ (ghi audit) | nhân viên: admin, sales |
| `POST` | `/api/v1/admin/orders/{code}/mark-fake` | Đánh dấu đơn ảo → chặn SĐT | nhân viên: admin, sales |
| `POST` | `/api/v1/admin/orders/{code}/replace-item` | Thay món hết hàng khi đóng gói (≤ giá cũ + 10%) | nhân viên: admin, warehouse |
| `POST` | `/api/v1/admin/orders` | Tạo đơn tại quầy / qua điện thoại | nhân viên: admin, sales |
| `GET` | `/api/v1/admin/returns` | Yêu cầu đổi trả | nhân viên: admin, sales |
| `POST` | `/api/v1/admin/returns/{id}/{decision}` | Duyệt / từ chối đổi trả (approve|reject) | nhân viên: admin, sales |
| `GET` | `/api/v1/admin/receipts` | Danh sách phiếu bán hàng | nhân viên: admin, sales |
| `GET` | `/api/v1/admin/orders/{code}/receipt` | Phiếu bán hàng của đơn | nhân viên: admin, sales, warehouse |
| `POST` | `/api/v1/admin/receipts/{id}/print` | Ghi nhận in phiếu (đếm số lần in) | nhân viên: admin, sales, warehouse |
| `POST` | `/api/v1/admin/receipts/{id}/void` | Hủy phiếu (bắt buộc lý do, không xóa) | nhân viên: admin |
| `PATCH` | `/api/v1/admin/receipts/{id}` | Bị chặn: phiếu đã phát hành không sửa (luôn 409) | nhân viên: admin |

## Admin · Sản phẩm, danh mục, nhà cung cấp, giao hàng

Controller: `app/controllers/admin/admin_catalog.py` · Service: `app/services/admin_catalog_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/products` | Danh sách sản phẩm quản trị | nhân viên: admin |
| `GET` | `/api/v1/admin/products/{id}` | Chi tiết sản phẩm quản trị | nhân viên: admin |
| `POST` | `/api/v1/admin/products` | Tạo sản phẩm | nhân viên: admin |
| `PATCH` | `/api/v1/admin/products/{id}` | Sửa sản phẩm (đổi giá ghi lịch sử giá) | nhân viên: admin |
| `DELETE` | `/api/v1/admin/products/{id}` | Ngừng bán (xóa mềm) | nhân viên: admin |
| `GET` | `/api/v1/admin/categories` | Danh mục quản trị | nhân viên: admin |
| `POST` | `/api/v1/admin/categories` | Tạo quầy / nhóm — menu cửa hàng tự cập nhật | nhân viên: admin |
| `PATCH` | `/api/v1/admin/categories/{id}` | Sửa / ẩn danh mục, thứ tự | nhân viên: admin |
| `GET` | `/api/v1/admin/suppliers` | Nhà cung cấp | nhân viên: admin, warehouse |
| `POST` | `/api/v1/admin/suppliers` | Thêm nhà cung cấp | nhân viên: admin |
| `PATCH` | `/api/v1/admin/suppliers/{id}` | Sửa nhà cung cấp | nhân viên: admin |
| `GET` | `/api/v1/admin/delivery/config` | Cấu hình giao: khu vực, khung giờ, sức chứa, cutoff, phí | nhân viên: admin |
| `PUT` | `/api/v1/admin/delivery/config` | Lưu cấu hình giao | nhân viên: admin |
| `GET` | `/api/v1/admin/delivery/slots` | Tình trạng đặt chỗ các khung giờ | nhân viên: admin, sales, warehouse |

## Admin · Kho

Controller: `app/controllers/admin/admin_inventory.py` · Service: `app/services/admin_inventory_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/inventory/balances` | Tồn: thực tế, giữ chỗ, khả dụng, giá vốn bình quân | nhân viên: admin, warehouse |
| `GET` | `/api/v1/admin/inventory/batches` | Lô hàng + hạn dùng (FEFO) | nhân viên: admin, warehouse |
| `GET` | `/api/v1/admin/inventory/{pid}/ledger` | Sổ kho append-only của sản phẩm | nhân viên: admin, warehouse |
| `PATCH` | `/api/v1/admin/stock-movements/{id}` | Bị chặn: sổ kho chỉ ghi thêm (luôn 409) | nhân viên: admin |
| `DELETE` | `/api/v1/admin/stock-movements/{id}` | Bị chặn: sổ kho chỉ ghi thêm (luôn 409) | nhân viên: admin |
| `GET` | `/api/v1/admin/goods-receipts` | Phiếu nhập | nhân viên: admin, warehouse |
| `POST` | `/api/v1/admin/goods-receipts` | Tạo phiếu nhập (nháp) | nhân viên: admin, warehouse |
| `POST` | `/api/v1/admin/goods-receipts/{id}/approve` | Duyệt phiếu nhập → tạo lô, cập nhật giá vốn, công nợ NCC | nhân viên: admin |
| `GET` | `/api/v1/admin/stock-disposals` | Phiếu hủy hàng | nhân viên: admin, warehouse |
| `POST` | `/api/v1/admin/stock-disposals` | Đề nghị hủy hàng hỏng / hết hạn | nhân viên: admin, warehouse |
| `POST` | `/api/v1/admin/stock-disposals/{id}/{decision}` | Duyệt / từ chối hủy hàng | nhân viên: admin |
| `GET` | `/api/v1/admin/stocktakes` | Phiếu kiểm kê | nhân viên: admin, warehouse |
| `POST` | `/api/v1/admin/stocktakes` | Nhập kết quả kiểm kê | nhân viên: admin, warehouse |
| `POST` | `/api/v1/admin/stocktakes/{id}/approve` | Duyệt kiểm kê → bút toán chênh lệch | nhân viên: admin |

## Admin · Tiền

Controller: `app/controllers/admin/admin_finance.py` · Service: `app/services/admin_finance_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/finance/accounts` | Số dư các quỹ: CASH, BANK, EWALLET_MOCK, COD_CLEARING | nhân viên: admin |
| `GET` | `/api/v1/admin/finance/transactions` | Sổ quỹ thu/chi append-only | nhân viên: admin |
| `POST` | `/api/v1/admin/finance/vouchers` | Lập phiếu thu / chi (chi lớn cần duyệt) | nhân viên: admin |
| `POST` | `/api/v1/admin/finance/vouchers/{id}/{decision}` | Duyệt / từ chối phiếu chi | nhân viên: admin |
| `POST` | `/api/v1/admin/finance/transactions/{id}/reverse` | Bút toán đảo (không sửa/xóa) | nhân viên: admin |
| `PATCH` | `/api/v1/admin/finance/transactions/{id}` | Bị chặn: sổ quỹ chỉ ghi thêm (luôn 409) | nhân viên: admin |
| `GET` | `/api/v1/admin/finance/supplier-debts` | Công nợ nhà cung cấp | nhân viên: admin |
| `POST` | `/api/v1/admin/finance/supplier-payments` | Trả nợ nhà cung cấp | nhân viên: admin |
| `GET` | `/api/v1/admin/cod-settlements` | Phiên đối soát COD của người giao | nhân viên: admin |
| `POST` | `/api/v1/admin/cod-settlements` | Mở phiên đối soát COD | nhân viên: admin |
| `POST` | `/api/v1/admin/cod-settlements/{id}/close` | Chốt đối soát: thừa/thiếu ghi chênh lệch | nhân viên: admin |
| `GET` | `/api/v1/admin/payments/pending-transfers` | Đơn VietQR chờ xác nhận chuyển khoản | nhân viên: admin, sales |
| `POST` | `/api/v1/admin/payments/{code}/confirm-transfer` | Xác nhận đã nhận chuyển khoản (mã giao dịch ngân hàng không trùng) | nhân viên: admin, sales |
| `GET` | `/api/v1/admin/finance/periods` | Kỳ kế toán | nhân viên: admin |
| `POST` | `/api/v1/admin/finance/periods/{id}/close` | Khóa sổ kỳ — sau đó chỉ ghi bút toán điều chỉnh | nhân viên: admin |

## Admin · Flash sale, công thức, AI

Controller: `app/controllers/admin/admin_marketing.py` · Service: `app/services/admin_marketing_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/flash-sales` | Các phiên flash sale | nhân viên: admin |
| `POST` | `/api/v1/admin/flash-sales` | Tạo phiên: món, giá sale, quota, giờ | nhân viên: admin |
| `POST` | `/api/v1/admin/flash-sales/{id}/stop` | Dừng phiên đang chạy | nhân viên: admin |
| `POST` | `/api/v1/admin/flash-sales/{id}/approve-below-cost` | Duyệt bán dưới giá vốn (hàng cận hạn) | nhân viên: admin |
| `GET` | `/api/v1/admin/flash-sales/near-expiry` | Gợi ý món cận hạn nên đưa vào flash sale | nhân viên: admin |
| `GET` | `/api/v1/admin/recipes` | Công thức quản trị | nhân viên: admin |
| `GET` | `/api/v1/admin/recipes/coverage` | Độ phủ nguyên liệu: công thức nào thiếu sản phẩm | nhân viên: admin |
| `GET` | `/api/v1/admin/recipes/{id}` | Chi tiết công thức | nhân viên: admin |
| `PATCH` | `/api/v1/admin/recipes/{id}` | Sửa công thức | nhân viên: admin |
| `POST` | `/api/v1/admin/recipes` | Tạo công thức | nhân viên: admin |
| `POST` | `/api/v1/admin/recipes/{id}/status` | Đăng / ẩn công thức | nhân viên: admin |
| `GET` | `/api/v1/admin/ai/logs` | Nhật ký câu hỏi AI (đã ẩn thông tin cá nhân) | nhân viên: admin |
| `POST` | `/api/v1/admin/ai/toggle` | Bật / tắt hỏi tự do bằng AI | nhân viên: admin |

## Admin · Khách hàng, đánh giá, liên hệ

Controller: `app/controllers/admin/admin_customers.py` · Service: `app/services/admin_customers_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/customers` | Danh sách khách (SĐT che) | nhân viên: admin, sales |
| `POST` | `/api/v1/admin/customers/{id}/status` | Khóa / mở tài khoản khách | nhân viên: admin |
| `GET` | `/api/v1/admin/blocked-phones` | SĐT bị chặn (lưu hash) | nhân viên: admin, sales |
| `POST` | `/api/v1/admin/blocked-phones` | Chặn SĐT | nhân viên: admin, sales |
| `DELETE` | `/api/v1/admin/blocked-phones/{hash}` | Bỏ chặn SĐT | nhân viên: admin |
| `GET` | `/api/v1/admin/data-requests` | Yêu cầu xuất / xóa dữ liệu cá nhân | nhân viên: admin |
| `POST` | `/api/v1/admin/data-requests/{id}/resolve` | Xử lý yêu cầu dữ liệu | nhân viên: admin |
| `GET` | `/api/v1/admin/reviews` | Đánh giá chờ duyệt | nhân viên: admin, sales |
| `POST` | `/api/v1/admin/reviews/{id}` | Duyệt / ẩn / trả lời đánh giá | nhân viên: admin, sales |
| `GET` | `/api/v1/admin/contact-messages` | Lời nhắn / khiếu nại | nhân viên: admin, sales |
| `POST` | `/api/v1/admin/contact-messages/{id}` | Cập nhật xử lý khiếu nại | nhân viên: admin, sales |

## Admin · Nội dung

Controller: `app/controllers/admin/admin_content.py` · Service: `app/services/admin_content_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/content/pages` | Trang nội dung | nhân viên: admin |
| `PUT` | `/api/v1/admin/content/pages/{slug}` | Lưu trang nội dung (Markdown) | nhân viên: admin |
| `GET` | `/api/v1/admin/content/faq` | FAQ quản trị | nhân viên: admin |
| `PUT` | `/api/v1/admin/content/faq` | Lưu FAQ | nhân viên: admin |

## Admin · Báo cáo

Controller: `app/controllers/admin/admin_reports.py` · Service: `app/services/admin_reports_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/reports/gross-profit` | Lãi gộp theo ngày / quầy / sản phẩm | nhân viên: admin |
| `GET` | `/api/v1/admin/reports/cashflow` | Dòng tiền theo quỹ | nhân viên: admin |
| `GET` | `/api/v1/admin/reports/reconciliation` | Đối soát đơn ↔ thanh toán ↔ sổ quỹ ↔ phiếu bán hàng | nhân viên: admin |
| `GET` | `/api/v1/admin/reports/tax` | Doanh thu theo hồ sơ thuế, ngưỡng 500 triệu/năm | nhân viên: admin |
| `GET` | `/api/v1/admin/reports/kpi` | KPI vận hành: tỷ lệ giao đúng khung, đổi trả, hao hụt | nhân viên: admin |
| `GET` | `/api/v1/admin/reports/stock-summary` | Nhập – xuất – tồn theo kỳ | nhân viên: admin |
| `GET` | `/api/v1/admin/reports/flash-sales` | Hiệu quả flash sale | nhân viên: admin |
| `POST` | `/api/v1/admin/exports/log` | Ghi audit khi xuất file | nhân viên: admin, sales, warehouse |

## Admin · Hệ thống

Controller: `app/controllers/admin/admin_system.py` · Service: `app/services/admin_system_service.py`

| Method | Path | Mô tả | Quyền |
|---|---|---|---|
| `GET` | `/api/v1/admin/staff` | Nhân viên | nhân viên: admin |
| `POST` | `/api/v1/admin/staff` | Tạo tài khoản nhân viên (tên TK + SĐT + mật khẩu tạm) | nhân viên: admin |
| `PATCH` | `/api/v1/admin/users/{id}/status` | Khóa / mở nhân viên | nhân viên: admin |
| `PATCH` | `/api/v1/admin/users/{id}/role` | Đổi vai trò (admin không tự hạ quyền mình) | nhân viên: admin |
| `GET` | `/api/v1/admin/audit-logs` | Nhật ký thao tác | nhân viên: admin |
| `GET` | `/api/v1/admin/settings` | Cài đặt cửa hàng | nhân viên: admin |
| `PUT` | `/api/v1/admin/settings` | Lưu cài đặt cửa hàng | nhân viên: admin |
| `GET` | `/api/v1/admin/tax-profiles` | Hồ sơ thuế (hộ kinh doanh / doanh nghiệp) | nhân viên: admin |
| `POST` | `/api/v1/admin/demo/reset` | Nạp lại dữ liệu mẫu (chỉ khi APP_ENV=demo) | nhân viên: admin |
