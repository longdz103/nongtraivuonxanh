# Kế hoạch kiểm thử — Vườn Xanh v0.12

## 1. Phạm vi

**Trong phạm vi:** các hạng mục *Must* và *Should* ở `BA/yeu-cau/moscow.md` — cửa hàng (danh mục, tìm kiếm, giỏ, checkout, MockPay/VietQR, tra cứu đơn, công thức, flash sale, nội dung), back-office (đơn, phiếu bán hàng, kho, tiền, báo cáo, phân quyền), giao diện liquid glass + fallback, responsive, a11y.
**Ngoài phạm vi:** hạng mục *Won't*; thanh toán thật; email/SMS thật; tải cao hơn free tier.

## 2. Tầng kiểm thử (mục 12.1)

| Tầng | Công cụ | Vị trí | Chạy |
|---|---|---|---|
| Unit FE / mock API | Vitest + jsdom | `FE/tests` | `cd FE && npm test` |
| Unit/API BE | pytest + TestClient | `BE/tests` | `cd BE && pytest` |
| API (thủ công + tự động) | Bruno | `Test/api` | `cd Test && npm run api` (BE đang chạy) |
| E2E / UI | Playwright (desktop 1280 + mobile 390) + axe | `Test/e2e` | `cd Test && npm run e2e` |
| Hiệu năng | k6 | `Test/load` | `k6 run Test/load/checkout.js` |
| Bảo mật | checklist + ZAP baseline (tùy chọn) | `QA/checklists/security.md` | thủ công |
| UAT | 3–5 người dùng thử + GVHD | kịch bản ở mục 7 | tuần 8 |

E2E chạy được **ngay hôm nay** với mock (không cần BE). Khi BE xong: `FE/.env` → `VITE_USE_MOCK=false`, chạy lại cùng bộ test.

## 3. Môi trường

| Môi trường | FE | BE | DB | Dùng cho |
|---|---|---|---|---|
| local-mock | Vite :5173, `VITE_USE_MOCK=true` | — | localStorage | FE dev, E2E hằng ngày |
| local-full | Vite :5173 | uvicorn :8000 | MySQL 8 docker | tích hợp |
| staging | Vercel preview | Render (free) | Aiven MySQL | demo sprint, UAT |
| production (demo) | Vercel | Render | Aiven | bảo vệ |

Tài khoản demo: `admin@demo`, `banhang@demo`, `banhang2@demo`, `kho@demo`, `khach@demo` (nút đăng nhập nhanh ở `/admin/dang-nhap`).
Trình duyệt mục tiêu: Chrome/Edge 2 bản mới nhất, Firefox mới nhất, Safari iOS 17+; kích thước 360, 390, 768, 1024, 1280, 1440.

## 4. Tiêu chí vào / ra (mục 29.6)

| Tiêu chí ra | Mục tiêu |
|---|---|
| Độ phủ FR Must | 100% có ≥ 1 case dương + 1 case âm |
| Tỷ lệ pass luồng Must | ≥ 95%, **0 fail** ở thanh toán và kho |
| Lỗi mở | 0 P0/P1; P2 có workaround được chấp thuận |
| Reopen | ≤ 10% |
| Coverage logic quan trọng (pricing, inventory, payment, finance) | ≥ 70% |
| Đối chiếu số liệu | SQL `DA/sql/queries/01` = báo cáo UI = tính tay DH0300 |

Tiêu chí vào sprint test: build xanh trên CI; seed nạp được; release note có danh sách thay đổi.

## 5. Đo yêu cầu phi chức năng

| NFR | Cách đo | Ngưỡng |
|---|---|---|
| Hiệu năng trang | Lighthouse mobile (trang chủ, danh mục, sản phẩm) | LCP ≤ 2,5s, CLS ≤ 0,1, INP ≤ 200ms |
| API | k6 `Test/load/checkout.js` 20 VU 5 phút | p95 đọc ≤ 300ms, p95 tạo đơn ≤ 800ms, lỗi < 1% |
| Không bán vượt | k6 kịch bản "SKU cuối" | đơn thành công ≤ tồn |
| Kính lỏng | DevTools Performance 10s cuộn | ≥ 50 fps máy tầm trung; fallback khi không WebGL (TC-UI-01) |
| A11y | axe (E2E) + bàn phím thủ công | 0 lỗi critical; mọi thao tác dùng được bằng bàn phím |
| Responsive | E2E mobile + checklist | không cuộn ngang ở 360px |

## 6. Mức độ lỗi & SLA

| Mức | Định nghĩa | Xử lý |
|---|---|---|
| P0 Blocker | sập luồng đặt hàng / mất tiền / lộ dữ liệu | sửa ngay, chặn release |
| P1 Critical | sai số tiền, bán vượt tồn, sai quyền | trong sprint, chặn release |
| P2 Major | chức năng phụ sai, có workaround | sprint kế |
| P3 Minor | giao diện, chữ | khi rảnh |

## 7. Kịch bản UAT

1. Khách vãng lai đặt 3 món COD giao khung sáng mai, tra cứu đơn bằng điện thoại khác.
2. Khách đăng nhập Google, dùng "Hôm nay ăn gì" → thêm đủ nguyên liệu cho 4 người → MockPay thành công.
3. Nhân viên bán hàng xác nhận đơn → kho chuẩn bị (FEFO) → giao → in phiếu bán hàng.
4. Khách yêu cầu trả hàng có ảnh trong 24h → nhân viên duyệt hoàn tiền.
5. Admin xem dashboard, lãi gộp, đối soát COD có phiên lệch, xuất CSV.
6. Nhân viên kho thử vào mục Tiền → bị chặn.

## 8. Lịch

| Tuần | Việc QA |
|---|---|
| 1–2 | test plan, test case, dữ liệu test, CI chạy E2E mock |
| 3–4 | test sprint 1 (auth, catalog, giỏ), báo cáo sprint |
| 5–6 | test checkout, thanh toán, kho, tiền; k6 lần 1 |
| 7 | regression đầy đủ, bảo mật, a11y, k6 lần 2 trên staging |
| 8 | UAT, go-live checklist, báo cáo kiểm thử cuối |
