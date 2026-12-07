# Checklist go-live / ngày demo

## Kỹ thuật
- [ ] CI xanh trên `main` (lint, typecheck, unit FE, pytest BE, E2E mock)
- [ ] `alembic upgrade head` chạy trên Aiven không lỗi; backup trước khi migrate (`DevOps/scripts/backup-mysql.sh`)
- [ ] Biến môi trường production đủ theo `DevOps/env-matrix.md`; `ALLOW_DEMO_TOKENS=false` nếu không demo đăng nhập nhanh
- [ ] CORS chỉ cho domain Vercel
- [ ] `/api/v1/health/ready` trả 200; UptimeRobot đang ping 5 phút/lần (giữ Render không ngủ trước giờ demo)
- [ ] Supabase: Redirect URL đúng domain production; Google OAuth consent ở chế độ Testing có email người chấm
- [ ] Turnstile site key/secret production
- [ ] MockPay secret khác giá trị mẫu

## Dữ liệu
- [ ] Nạp lại seed sạch (`python -m scripts.seed` hoặc nút "Nạp lại dữ liệu mẫu")
- [ ] Có ít nhất 1 phiên flash sale đang chạy vào giờ demo (chỉnh giờ phiên nếu cần)
- [ ] Phiên COD lệch và đơn DH0300 còn nguyên để demo đối chiếu

## Pháp lý & nội dung (mục 22.4)
- [ ] Banner "Website demo — không giao dịch thật" hiện mọi trang
- [ ] 7 trang chính sách có nội dung, ngày cập nhật; footer có thông tin cửa hàng demo
- [ ] Hộp đồng ý cookie hoạt động; analytics không ghi khi từ chối
- [ ] Trang sản phẩm có nguồn gốc, HSD, bảo quản; chứng nhận ghi "(demo)"
- [ ] Không gắn logo Bộ Công Thương

## Kịch bản demo (≤ 10 phút)
- [ ] Trang chủ kính lỏng → bật/tắt hiệu ứng → điện thoại (DevTools 390px)
- [ ] Khách vãng lai đặt COD < 1 phút → tra cứu đơn
- [ ] Công thức → thêm đủ nguyên liệu → MockPay "Gửi webhook 2 lần" (idempotent)
- [ ] Admin: xác nhận → chuẩn bị (FEFO) → giao → in PBH → dashboard → lãi gộp → đối chiếu
- [ ] Đăng nhập `kho@demo` → bị chặn mục Tiền

## Dự phòng
- [ ] Bản FE mock (Vercel preview `VITE_USE_MOCK=true`) chạy không cần BE nếu Render/Aiven lỗi
- [ ] Video quay sẵn luồng chính
