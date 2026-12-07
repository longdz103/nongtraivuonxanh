# Checklist giao diện, co giãn, khả năng tiếp cận

Kích thước kiểm tra: **360 · 390 · 768 · 1024 · 1280 · 1440**. Mỗi ô: ✅ / ❌ (ghi BUG-id).

## Liquid glass (mục 26)
- [ ] Trang chủ có đúng 1 canvas `lg-stage`; back-office không có (TC-UI-02)
- [ ] Nút "Tắt hiệu ứng" → class `lg-effects-off`, canvas gỡ, lưu lựa chọn sau khi tải lại
- [ ] Không WebGL → `lg-no-gl`, kính thay bằng nền mờ CSS, không lỗi console (TC-UI-01)
- [ ] `prefers-reduced-motion` → không vệt/giọt chạy theo chuột
- [ ] Điện thoại: không con trỏ tùy biến; chạm vẫn có phản hồi
- [ ] Chữ trên kính tương phản ≥ 4.5:1 (đo bằng DevTools)
- [ ] Hiệu ứng "bay vào giỏ" kết thúc đúng nút giỏ ở header (desktop) và tab Giỏ (mobile)

## Bố cục & menu (mục 26.10, 26.12)
- [ ] Không cuộn ngang ở 360px (TC-RWD-01)
- [ ] ≥ 1024: menu ngang + mega menu; < 1024: ☰ ngăn kéo, tab bar dưới (TC-NAV-02, TC-NAV-06)
- [ ] Checkout ẩn menu chính, còn hotline (TC-NAV-05)
- [ ] Giỏ: desktop là "phiếu" dính bên phải; mobile là bottom sheet
- [ ] Bảng admin thành thẻ trên điện thoại (TC-RWD-06)

## Chữ (mục 26.9)
- [ ] Tiếng Việt đủ dấu ở mọi font (Phudu tiêu đề, Be Vietnam Pro nội dung)
- [ ] Giá tiền dùng font nội dung, số `tabular-nums`, không bị viết hoa "Đ"
- [ ] Cỡ chữ nội dung ≥ 16px trên điện thoại; ô nhập ≥ 16px (iOS không tự zoom)

## Bàn phím & trình đọc màn hình
- [ ] "Bỏ qua tới nội dung chính" là phần tử focus đầu tiên
- [ ] Mọi nút/link có viền focus nhìn thấy
- [ ] Modal/ngăn kéo giữ focus bên trong, Esc để đóng, trả focus về nút mở
- [ ] Lỗi form đọc được (`role=alert`, `aria-invalid`, label gắn đúng ô)
- [ ] axe: 0 lỗi critical ở trang chủ, danh mục, sản phẩm, checkout, admin đơn hàng
