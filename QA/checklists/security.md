# Checklist bảo mật (OWASP rút gọn cho dự án)

| # | Kiểm tra | Cách thử | Kỳ vọng | TC |
|---|---|---|---|---|
| 1 | IDOR đơn hàng | khách A gọi `GET /me/orders/{code của B}`; khách vãng lai đổi mã đơn khác | 404, không lộ dữ liệu | TC-SEC-01 |
| 2 | Phân quyền back-office | token `kho@demo` gọi `/admin/finance/*`; không token gọi `/admin/*` | 403 / 401 | TC-NAV-04 |
| 3 | Vai trò từ JWT | sửa claim `role` trong token tự ký | BE bỏ qua, vai trò lấy từ MySQL | TC-AUTH-* |
| 4 | XSS | đánh giá / lời nhắn chứa `<img src=x onerror=alert(1)>` | hiển thị dạng chữ, không chạy | TC-SEC-02 |
| 5 | SQL injection | `?q=' OR 1=1 --` ở tìm kiếm | kết quả rỗng bình thường, không lỗi DB | TC-SEC-03 |
| 6 | Webhook giả | gửi webhook không chữ ký / sai chữ ký / timestamp cũ / nonce cũ | 401, không đổi trạng thái | TC-PAY-01/05 |
| 7 | Gửi trùng | lặp `POST /orders` cùng Idempotency-Key | 1 đơn | TC-ORD-01 |
| 8 | Rate limit | 11 lần tra cứu đơn / giờ; spam liên hệ; AI hỏi tự do | 429 | — |
| 9 | Dữ liệu nhạy cảm | xem log Render, response API, audit log | không có token, mật khẩu; SĐT che | FR-14 |
| 10 | Bí mật | `git grep -i "secret\|service_role"` | không có giá trị thật trong repo | — |
| 11 | CORS | gọi API từ origin lạ | bị chặn | — |
| 12 | Upload ảnh | tải file .html đổi đuôi .jpg, file > 5 MB | từ chối | — |
| 13 | Header | kiểm tra `X-Content-Type-Options`, `Referrer-Policy` trên Vercel | có (xem `FE/vercel.json`) | — |
