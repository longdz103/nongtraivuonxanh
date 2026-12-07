"""
HỢP ĐỒNG API /api/v1 — nguồn sự thật duy nhất cho:
  • controllers (scripts/generate_stubs.py sinh khung sườn từ đây),
  • docs/API_CONTRACT.md,
  • tests/test_contract.py (mọi route tồn tại, đúng quyền).
Khớp 1-1 với FE: src/services/*.service.ts và mock src/services/mock/handlers/*.ts.
Mỗi dòng: (method, path, tên hàm, mô tả, quyền)
  quyền: public | optional (khách vãng lai hoặc đã đăng nhập) | customer | webhook | "admin,sales,…" (vai trò nhân viên)
"""

# (method, path, func, summary, auth)  auth: public | optional | customer | webhook | roles "admin,sales"
P, OPT, C, W = "public", "optional", "customer", "webhook"
ALL = "admin,sales,warehouse"
AD = "admin"
SPEC = {
    "health": (
        "Sức khỏe hệ thống",
        [
            ("GET", "/health/live", "live", "Liveness — tiến trình còn sống", P),
            ("GET", "/health/ready", "ready", "Readiness — kết nối được MySQL", P),
        ],
    ),
    "auth": (
        "Xác thực",
        [
            ("POST", "/auth/register", "register", "Đăng ký tài khoản khách (tên TK + SĐT + mật khẩu, email tuỳ chọn)", P),
            ("POST", "/auth/login", "login", "Đăng nhập bằng tên tài khoản hoặc SĐT + mật khẩu", P),
            ("POST", "/auth/google", "google_login", "Đăng nhập Google (ID token từ Google Identity Services)", P),
            ("POST", "/auth/refresh", "refresh", "Đổi refresh token lấy cặp token mới (xoay vòng)", P),
            ("POST", "/auth/logout", "logout", "Đăng xuất: thu hồi refresh token", P),
            ("POST", "/auth/change-password", "change_password", "Đổi mật khẩu (thu hồi các phiên khác)", "admin,sales,warehouse,customer"),
        ],
    ),
    "catalog": (
        "Danh mục & sản phẩm (cửa hàng)",
        [
            ("GET", "/categories", "list_categories", "Cây danh mục (quầy → nhóm) cho menu", P),
            ("GET", "/products", "list_products", "Danh sách sản phẩm: lọc quầy, giá, còn hàng, sắp xếp, phân trang", P),
            ("GET", "/products/{slug}", "get_product", "Chi tiết sản phẩm theo slug", P),
            ("GET", "/products/{slug}/related", "related_products", "Sản phẩm liên quan / hay mua cùng", P),
            ("GET", "/products/{slug}/reviews", "product_reviews", "Đánh giá đã duyệt của sản phẩm", P),
            ("GET", "/search/suggest", "search_suggest", "Gợi ý tìm kiếm (sản phẩm + công thức), bỏ dấu", P),
            ("GET", "/storefront/today", "storefront_today", "Dữ liệu trang chủ: hàng về sáng nay, phiên chợ, gợi ý", P),
            ("GET", "/flash-sales/current", "current_flash_sales", "Các phiên flash sale hôm nay (3 phiên chợ)", P),
        ],
    ),
    "delivery": (
        "Giao hàng",
        [
            ("GET", "/delivery/areas", "list_areas", "Tỉnh/thành và phường/xã (địa chỉ 2 cấp), cờ phục vụ", P),
            ("GET", "/delivery/options", "delivery_options", "Kiểu giao + khung giờ còn chỗ + giờ nhận tại cửa hàng cho phường/xã", P),
        ],
    ),
    "cart": (
        "Giỏ hàng",
        [
            ("POST", "/cart/quote", "quote_cart", "Báo giá giỏ (giá hiện hành, flash sale, tồn khả dụng) — không cần đăng nhập", P),
            ("GET", "/cart/items", "get_cart", "Giỏ đã lưu của khách đăng nhập", C),
            ("POST", "/cart/items", "add_cart_item", "Thêm món vào giỏ đã lưu", C),
            ("PATCH", "/cart/items/{pid}", "update_cart_item", "Đổi số lượng món", C),
            ("DELETE", "/cart/items/{pid}", "remove_cart_item", "Bỏ món khỏi giỏ", C),
            ("DELETE", "/cart/items", "clear_cart", "Xóa giỏ", C),
            ("POST", "/cart/merge", "merge_cart", "Gộp giỏ trên máy vào giỏ tài khoản sau đăng nhập", C),
        ],
    ),
    "orders": (
        "Đặt hàng & đơn của khách",
        [
            ("POST", "/orders/preview", "preview_order", "Tính thử đơn: tạm tính, phí giao, miễn phí giao, cảnh báo SĐT bị chặn", P),
            ("POST", "/orders", "create_order", "Tạo đơn (khách vãng lai hoặc đăng nhập). Bắt buộc Idempotency-Key", OPT),
            ("POST", "/orders/lookup", "lookup_order", "Tra cứu đơn bằng mã đơn + SĐT (giới hạn tần suất)", P),
            ("GET", "/orders/{code}", "get_order", "Chi tiết đơn (khách vãng lai dùng guest token)", OPT),
            ("POST", "/orders/{code}/cancel", "cancel_order", "Khách hủy đơn khi còn Chờ xác nhận / Chờ thanh toán", OPT),
            ("POST", "/orders/{code}/received", "confirm_received", "Khách xác nhận đã nhận hàng", OPT),
            ("POST", "/orders/{code}/returns", "request_return", "Yêu cầu đổi trả trong 24 giờ, có ảnh", OPT),
            ("POST", "/orders/{code}/reviews", "review_order", "Đánh giá sản phẩm của đơn đã hoàn tất", C),
            ("POST", "/orders/{code}/add-items", "add_items_to_order", "Thêm món vào đơn còn Chờ xác nhận", OPT),
            ("POST", "/orders/{code}/reorder", "reorder", "Đặt lại: trả về giỏ gồm các món còn bán", OPT),
            ("GET", "/orders/{code}/receipt", "order_receipt", "Phiếu bán hàng của đơn (PBH-YYYYMMDD-NNNN)", OPT),
            ("GET", "/me/orders", "my_orders", "Lịch sử đơn của khách", C),
            ("GET", "/me/orders/{code}", "my_order", "Chi tiết đơn của khách", C),
            ("GET", "/me/returns", "my_returns", "Yêu cầu đổi trả của khách", C),
        ],
    ),
    "payments": (
        "Thanh toán (MockPay / VietQR)",
        [
            ("POST", "/payments", "create_payment", "Tạo phiên thanh toán MockPay cho đơn, giữ hàng 15 phút", OPT),
            ("GET", "/mockpay/{ref}", "get_mockpay_session", "Trang cổng MockPay: thông tin phiên", P),
            (
                "POST",
                "/mockpay/{ref}/simulate",
                "simulate_mockpay",
                "Giả lập kịch bản: SUCCESS, FAIL, CANCEL, DUPLICATE, WRONG_AMOUNT, BAD_SIGNATURE, LATE, REPLAY_OLD",
                P,
            ),
            (
                "POST",
                "/payments/mockpay/webhook",
                "mockpay_webhook",
                "Webhook MockPay: HMAC-SHA256 raw body, timestamp ±5 phút, nonce, idempotent theo paymentRef",
                W,
            ),
        ],
    ),
    "recipes": (
        "Công thức & gợi ý món",
        [
            ("GET", "/recipes", "list_recipes", "Danh sách công thức: lọc bữa, thời gian, độ khó", P),
            ("GET", "/recipes/suggest", "suggest_recipes", "Hôm nay ăn gì: chấm điểm theo nguyên liệu còn hàng (rule-based)", P),
            ("POST", "/recipes/suggest-for-cart", "suggest_for_cart", "Món nấu được từ giỏ hiện tại + món còn thiếu", P),
            ("GET", "/recipes/{slug}", "get_recipe", "Chi tiết công thức + nguyên liệu khớp sản phẩm", P),
            ("POST", "/recipes/track-add", "track_recipe_add", "Ghi nhận thêm nguyên liệu từ công thức vào giỏ", P),
            ("POST", "/ai/suggest", "ai_suggest", "Hỏi tự do (AI có thể tắt, giới hạn tần suất, luôn có fallback rule-based)", P),
        ],
    ),
    "content": (
        "Nội dung, liên hệ, analytics",
        [
            ("GET", "/content/pages/{slug}", "get_page", "Trang chính sách / giới thiệu (Markdown)", P),
            ("GET", "/content/faq", "get_faq", "Câu hỏi thường gặp", P),
            ("GET", "/content/articles", "list_articles", "Bài viết đã xuất bản (lọc ?category=, phân trang)", P),
            ("GET", "/content/articles/{slug}", "get_article", "Chi tiết bài viết + sản phẩm, công thức liên quan", P),
            ("GET", "/content/store", "store_info", "Thông tin cửa hàng: tên, hotline, địa chỉ, giờ mở cửa", P),
            ("POST", "/contact-messages", "send_contact", "Gửi lời nhắn liên hệ / khiếu nại", P),
            ("POST", "/analytics/events", "track_event", "Sự kiện analytics (chỉ khi khách đồng ý cookie)", OPT),
        ],
    ),
    "account": (
        "Tài khoản khách hàng",
        [
            ("GET", "/me", "get_me", "Hồ sơ người dùng hiện tại (role lấy từ MySQL)", "admin,sales,warehouse,customer"),
            ("PATCH", "/me", "update_me", "Sửa họ tên, SĐT, đồng ý analytics", C),
            ("GET", "/me/addresses", "list_addresses", "Sổ địa chỉ", C),
            ("POST", "/me/addresses", "create_address", "Thêm địa chỉ", C),
            ("PATCH", "/me/addresses/{id}", "update_address", "Sửa địa chỉ / đặt mặc định", C),
            ("DELETE", "/me/addresses/{id}", "delete_address", "Xóa địa chỉ", C),
            ("GET", "/me/checkout-prefill", "checkout_prefill", "Thông tin điền sẵn khi thanh toán", C),
            ("GET", "/me/wishlist", "get_wishlist", "Danh sách yêu thích", C),
            ("POST", "/me/wishlist/{pid}", "add_wishlist", "Thêm vào yêu thích", C),
            ("DELETE", "/me/wishlist/{pid}", "remove_wishlist", "Bỏ khỏi yêu thích", C),
            ("POST", "/me/data-export", "request_data_export", "Yêu cầu xuất dữ liệu cá nhân (NĐ 13/2023)", C),
            ("POST", "/me/deletion-request", "request_deletion", "Yêu cầu xóa tài khoản", C),
        ],
    ),
    "admin_dashboard": (
        "Admin · Dashboard",
        [
            ("GET", "/admin/dashboard", "dashboard", "KPI: doanh thu, số đơn, AOV, tỷ lệ hủy, biên lãi gộp, hao hụt, cảnh báo", ALL),
        ],
    ),
    "admin_orders": (
        "Admin · Đơn hàng, đổi trả, phiếu bán hàng",
        [
            ("GET", "/admin/orders", "list_orders", "Danh sách đơn: lọc trạng thái, ngày, khung giờ, tìm mã/SĐT", ALL),
            ("GET", "/admin/orders/export", "export_orders", "Xuất CSV đơn hàng (ghi audit)", "admin,sales"),
            ("GET", "/admin/orders/{code}", "get_order", "Chi tiết đơn + lịch sử trạng thái + thanh toán", ALL),
            ("POST", "/admin/orders/{code}/status", "change_status", "Đổi trạng thái theo máy trạng thái (ORDER_TRANSITIONS)", ALL),
            ("POST", "/admin/orders/{code}/reveal-phone", "reveal_phone", "Xem SĐT đầy đủ (ghi audit)", "admin,sales"),
            ("POST", "/admin/orders/{code}/mark-fake", "mark_fake", "Đánh dấu đơn ảo → chặn SĐT", "admin,sales"),
            (
                "POST",
                "/admin/orders/{code}/replace-item",
                "replace_item",
                "Thay món hết hàng khi đóng gói (≤ giá cũ + 10%)",
                "admin,warehouse",
            ),
            ("POST", "/admin/orders", "create_counter_order", "Tạo đơn tại quầy / qua điện thoại", "admin,sales"),
            ("GET", "/admin/returns", "list_returns", "Yêu cầu đổi trả", "admin,sales"),
            ("POST", "/admin/returns/{id}/{decision}", "decide_return", "Duyệt / từ chối đổi trả (approve|reject)", "admin,sales"),
            ("GET", "/admin/receipts", "list_receipts", "Danh sách phiếu bán hàng", "admin,sales"),
            ("GET", "/admin/orders/{code}/receipt", "order_receipt", "Phiếu bán hàng của đơn", ALL),
            ("POST", "/admin/receipts/{id}/print", "print_receipt", "Ghi nhận in phiếu (đếm số lần in)", ALL),
            ("POST", "/admin/receipts/{id}/void", "void_receipt", "Hủy phiếu (bắt buộc lý do, không xóa)", AD),
            ("PATCH", "/admin/receipts/{id}", "update_receipt", "Bị chặn: phiếu đã phát hành không sửa (luôn 409)", AD),
        ],
    ),
    "admin_catalog": (
        "Admin · Sản phẩm, danh mục, nhà cung cấp, giao hàng",
        [
            ("GET", "/admin/products", "list_products", "Danh sách sản phẩm quản trị", AD),
            ("GET", "/admin/products/{id}", "get_product", "Chi tiết sản phẩm quản trị", AD),
            ("POST", "/admin/products", "create_product", "Tạo sản phẩm", AD),
            ("PATCH", "/admin/products/{id}", "update_product", "Sửa sản phẩm (đổi giá ghi lịch sử giá)", AD),
            ("DELETE", "/admin/products/{id}", "delete_product", "Ngừng bán (xóa mềm)", AD),
            ("GET", "/admin/categories", "list_categories", "Danh mục quản trị", AD),
            ("POST", "/admin/categories", "create_category", "Tạo quầy / nhóm — menu cửa hàng tự cập nhật", AD),
            ("PATCH", "/admin/categories/{id}", "update_category", "Sửa / ẩn danh mục, thứ tự", AD),
            ("GET", "/admin/suppliers", "list_suppliers", "Nhà cung cấp", "admin,warehouse"),
            ("POST", "/admin/suppliers", "create_supplier", "Thêm nhà cung cấp", AD),
            ("PATCH", "/admin/suppliers/{id}", "update_supplier", "Sửa nhà cung cấp", AD),
            ("GET", "/admin/delivery/config", "get_delivery_config", "Cấu hình giao: khu vực, khung giờ, sức chứa, cutoff, phí", AD),
            ("PUT", "/admin/delivery/config", "put_delivery_config", "Lưu cấu hình giao", AD),
            ("GET", "/admin/delivery/slots", "delivery_slots", "Tình trạng đặt chỗ các khung giờ", ALL),
        ],
    ),
    "admin_inventory": (
        "Admin · Kho",
        [
            ("GET", "/admin/inventory/balances", "balances", "Tồn: thực tế, giữ chỗ, khả dụng, giá vốn bình quân", "admin,warehouse"),
            ("GET", "/admin/inventory/batches", "batches", "Lô hàng + hạn dùng (FEFO)", "admin,warehouse"),
            ("GET", "/admin/inventory/{pid}/ledger", "ledger", "Sổ kho append-only của sản phẩm", "admin,warehouse"),
            ("PATCH", "/admin/stock-movements/{id}", "patch_movement", "Bị chặn: sổ kho chỉ ghi thêm (luôn 409)", AD),
            ("DELETE", "/admin/stock-movements/{id}", "delete_movement", "Bị chặn: sổ kho chỉ ghi thêm (luôn 409)", AD),
            ("GET", "/admin/goods-receipts", "list_goods_receipts", "Phiếu nhập", "admin,warehouse"),
            ("POST", "/admin/goods-receipts", "create_goods_receipt", "Tạo phiếu nhập (nháp)", "admin,warehouse"),
            (
                "POST",
                "/admin/goods-receipts/{id}/approve",
                "approve_goods_receipt",
                "Duyệt phiếu nhập → tạo lô, cập nhật giá vốn, công nợ NCC",
                AD,
            ),
            ("GET", "/admin/stock-disposals", "list_disposals", "Phiếu hủy hàng", "admin,warehouse"),
            ("POST", "/admin/stock-disposals", "create_disposal", "Đề nghị hủy hàng hỏng / hết hạn", "admin,warehouse"),
            ("POST", "/admin/stock-disposals/{id}/{decision}", "decide_disposal", "Duyệt / từ chối hủy hàng", AD),
            ("GET", "/admin/stocktakes", "list_stocktakes", "Phiếu kiểm kê", "admin,warehouse"),
            ("POST", "/admin/stocktakes", "create_stocktake", "Nhập kết quả kiểm kê", "admin,warehouse"),
            ("POST", "/admin/stocktakes/{id}/approve", "approve_stocktake", "Duyệt kiểm kê → bút toán chênh lệch", AD),
        ],
    ),
    "admin_finance": (
        "Admin · Tiền",
        [
            ("GET", "/admin/finance/accounts", "accounts", "Số dư các quỹ: CASH, BANK, EWALLET_MOCK, COD_CLEARING", AD),
            ("GET", "/admin/finance/transactions", "transactions", "Sổ quỹ thu/chi append-only", AD),
            ("POST", "/admin/finance/vouchers", "create_voucher", "Lập phiếu thu / chi (chi lớn cần duyệt)", AD),
            ("POST", "/admin/finance/vouchers/{id}/{decision}", "decide_voucher", "Duyệt / từ chối phiếu chi", AD),
            ("POST", "/admin/finance/transactions/{id}/reverse", "reverse_transaction", "Bút toán đảo (không sửa/xóa)", AD),
            ("PATCH", "/admin/finance/transactions/{id}", "patch_transaction", "Bị chặn: sổ quỹ chỉ ghi thêm (luôn 409)", AD),
            ("GET", "/admin/finance/supplier-debts", "supplier_debts", "Công nợ nhà cung cấp", AD),
            ("POST", "/admin/finance/supplier-payments", "pay_supplier", "Trả nợ nhà cung cấp", AD),
            ("GET", "/admin/cod-settlements", "list_cod", "Phiên đối soát COD của người giao", AD),
            ("POST", "/admin/cod-settlements", "create_cod", "Mở phiên đối soát COD", AD),
            ("POST", "/admin/cod-settlements/{id}/close", "close_cod", "Chốt đối soát: thừa/thiếu ghi chênh lệch", AD),
            ("GET", "/admin/payments/pending-transfers", "pending_transfers", "Đơn VietQR chờ xác nhận chuyển khoản", "admin,sales"),
            (
                "POST",
                "/admin/payments/{code}/confirm-transfer",
                "confirm_transfer",
                "Xác nhận đã nhận chuyển khoản (mã giao dịch ngân hàng không trùng)",
                "admin,sales",
            ),
            ("GET", "/admin/finance/periods", "periods", "Kỳ kế toán", AD),
            ("POST", "/admin/finance/periods/{id}/close", "close_period", "Khóa sổ kỳ — sau đó chỉ ghi bút toán điều chỉnh", AD),
        ],
    ),
    "admin_marketing": (
        "Admin · Flash sale, công thức, AI",
        [
            ("GET", "/admin/flash-sales", "list_flash_sales", "Các phiên flash sale", AD),
            ("POST", "/admin/flash-sales", "create_flash_sale", "Tạo phiên: món, giá sale, quota, giờ", AD),
            ("POST", "/admin/flash-sales/{id}/stop", "stop_flash_sale", "Dừng phiên đang chạy", AD),
            ("POST", "/admin/flash-sales/{id}/approve-below-cost", "approve_below_cost", "Duyệt bán dưới giá vốn (hàng cận hạn)", AD),
            ("GET", "/admin/flash-sales/near-expiry", "near_expiry", "Gợi ý món cận hạn nên đưa vào flash sale", AD),
            ("GET", "/admin/recipes", "list_recipes", "Công thức quản trị", AD),
            ("GET", "/admin/recipes/coverage", "recipe_coverage", "Độ phủ nguyên liệu: công thức nào thiếu sản phẩm", AD),
            ("GET", "/admin/recipes/{id}", "get_recipe", "Chi tiết công thức", AD),
            ("PATCH", "/admin/recipes/{id}", "update_recipe", "Sửa công thức", AD),
            ("POST", "/admin/recipes", "create_recipe", "Tạo công thức", AD),
            ("POST", "/admin/recipes/{id}/status", "recipe_status", "Đăng / ẩn công thức", AD),
            ("GET", "/admin/ai/logs", "ai_logs", "Nhật ký câu hỏi AI (đã ẩn thông tin cá nhân)", AD),
            ("POST", "/admin/ai/toggle", "ai_toggle", "Bật / tắt hỏi tự do bằng AI", AD),
        ],
    ),
    "admin_customers": (
        "Admin · Khách hàng, đánh giá, liên hệ",
        [
            ("GET", "/admin/customers", "list_customers", "Danh sách khách (SĐT che)", "admin,sales"),
            ("POST", "/admin/customers/{id}/status", "customer_status", "Khóa / mở tài khoản khách", AD),
            ("GET", "/admin/blocked-phones", "blocked_phones", "SĐT bị chặn (lưu hash)", "admin,sales"),
            ("POST", "/admin/blocked-phones", "block_phone", "Chặn SĐT", "admin,sales"),
            ("DELETE", "/admin/blocked-phones/{hash}", "unblock_phone", "Bỏ chặn SĐT", AD),
            ("GET", "/admin/data-requests", "data_requests", "Yêu cầu xuất / xóa dữ liệu cá nhân", AD),
            ("POST", "/admin/data-requests/{id}/resolve", "resolve_data_request", "Xử lý yêu cầu dữ liệu", AD),
            ("GET", "/admin/reviews", "list_reviews", "Đánh giá chờ duyệt", "admin,sales"),
            ("POST", "/admin/reviews/{id}", "moderate_review", "Duyệt / ẩn / trả lời đánh giá", "admin,sales"),
            ("GET", "/admin/contact-messages", "contact_messages", "Lời nhắn / khiếu nại", "admin,sales"),
            ("POST", "/admin/contact-messages/{id}", "handle_contact", "Cập nhật xử lý khiếu nại", "admin,sales"),
        ],
    ),
    "admin_content": (
        "Admin · Nội dung",
        [
            ("GET", "/admin/content/pages", "list_pages", "Trang nội dung", AD),
            ("PUT", "/admin/content/pages/{slug}", "put_page", "Lưu trang nội dung (Markdown)", AD),
            ("GET", "/admin/content/faq", "get_faq", "FAQ quản trị", AD),
            ("PUT", "/admin/content/faq", "put_faq", "Lưu FAQ", AD),
        ],
    ),
    "admin_reports": (
        "Admin · Báo cáo",
        [
            ("GET", "/admin/reports/gross-profit", "gross_profit", "Lãi gộp theo ngày / quầy / sản phẩm", AD),
            ("GET", "/admin/reports/cashflow", "cashflow", "Dòng tiền theo quỹ", AD),
            ("GET", "/admin/reports/reconciliation", "reconciliation", "Đối soát đơn ↔ thanh toán ↔ sổ quỹ ↔ phiếu bán hàng", AD),
            ("GET", "/admin/reports/tax", "tax_report", "Doanh thu theo hồ sơ thuế, ngưỡng 500 triệu/năm", AD),
            ("GET", "/admin/reports/kpi", "kpi", "KPI vận hành: tỷ lệ giao đúng khung, đổi trả, hao hụt", AD),
            ("GET", "/admin/reports/stock-summary", "stock_summary", "Nhập – xuất – tồn theo kỳ", AD),
            ("GET", "/admin/reports/flash-sales", "flash_sale_report", "Hiệu quả flash sale", AD),
            ("POST", "/admin/exports/log", "log_export", "Ghi audit khi xuất file", ALL),
        ],
    ),
    "admin_system": (
        "Admin · Hệ thống",
        [
            ("GET", "/admin/staff", "list_staff", "Nhân viên", AD),
            ("POST", "/admin/staff", "create_staff", "Tạo tài khoản nhân viên (tên TK + SĐT + mật khẩu tạm)", AD),
            ("PATCH", "/admin/users/{id}/status", "user_status", "Khóa / mở nhân viên", AD),
            ("PATCH", "/admin/users/{id}/role", "user_role", "Đổi vai trò (admin không tự hạ quyền mình)", AD),
            ("GET", "/admin/audit-logs", "audit_logs", "Nhật ký thao tác", AD),
            ("GET", "/admin/settings", "get_settings", "Cài đặt cửa hàng", AD),
            ("PUT", "/admin/settings", "put_settings", "Lưu cài đặt cửa hàng", AD),
            ("GET", "/admin/tax-profiles", "tax_profiles", "Hồ sơ thuế (hộ kinh doanh / doanh nghiệp)", AD),
            ("POST", "/admin/demo/reset", "demo_reset", "Nạp lại dữ liệu mẫu (chỉ khi APP_ENV=demo)", AD),
        ],
    ),
}


def iter_routes():
    for module, (_title, routes) in SPEC.items():
        for method, path, func, summary, auth in routes:
            yield module, method, path, func, summary, auth
