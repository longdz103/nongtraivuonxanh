# Phạm vi 8 tuần (MoSCoW) và trạng thái hiện thực

> Nguồn: mục 29.1. Cột **FE** = đã có giao diện + mock API chạy được (`VITE_USE_MOCK=true`); cột **BE** = endpoint thật (hiện là khung sườn trả 501).

| Mức | Hạng mục | FE | BE |
|---|---|---|---|
| Must | Đặt COD không cần tài khoản (Turnstile, giới hạn theo SĐT) | ✅ | ⏳ `POST /orders` |
| Must | Đăng nhập Google qua Supabase, tài khoản nhân viên, 4 vai trò | ✅ (Supabase hoặc tài khoản demo) | 🟡 xác thực JWKS + token demo đã có; tra vai trò MySQL ⏳ |
| Must | Chọn khu vực, địa chỉ 2 cấp | ✅ | ⏳ |
| Must | Danh mục, tìm kiếm, lọc, giỏ | ✅ | ⏳ |
| Must | Checkout 1 trang: khung giờ có sức chứa, cutoff 15:00, nhận tại cửa hàng, tùy chọn khi hết hàng | ✅ | ⏳ |
| Must | Giữ hàng, trạng thái đơn + dòng thời gian, tra cứu đơn | ✅ | ⏳ |
| Must | MockPay + webhook HMAC idempotent | ✅ (8 kịch bản) | 🟡 kiểm chữ ký/timestamp đã có; xử lý ⏳ |
| Must | Nhập kho theo lô, xuất FEFO, hủy hàng, giá vốn bình quân | ✅ | ⏳ |
| Must | Sổ quỹ tự động, báo cáo lãi gộp, đối chiếu | ✅ | ⏳ |
| Must | Phiếu bán hàng + in | ✅ | ⏳ |
| Must | Flash sale 3 phiên chợ | ✅ | ⏳ |
| Must | Công thức + gợi ý theo quy tắc + "thêm đủ nguyên liệu" | ✅ | ⏳ |
| Must | Trang chính sách, liên hệ, FAQ, đồng ý cookie | ✅ | ⏳ |
| Must | Liquid glass + fallback không WebGL, responsive, a11y | ✅ | — |
| Should | Giao nhanh 2 giờ; thêm món vào đơn; mua lại; thường mua cùng | ✅ | ⏳ |
| Should | Đánh giá có ảnh + trả lời; nhân viên tạo đơn hộ; VietQR xác nhận thủ công | ✅ | ⏳ |
| Could | Hỏi tự do bằng AI (có fallback); đối soát COD; kiểm kê; khóa sổ | ✅ (mô phỏng) | ⏳ |
| Won't | Voucher, tích điểm, OTP SMS, thịt cá, theo dõi tài xế, VNPay, nhiều kho, email thật, app | — | — |

Chú thích: ✅ xong · 🟡 một phần · ⏳ chưa làm (BE).
