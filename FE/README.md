# FE — Cửa hàng + Back-office (React 19 · TypeScript · Vite · Tailwind v4)

Hoàn thiện toàn bộ giao diện: **cửa hàng** (giao diện kính lỏng WebGL) và **back-office** `/admin` (42 màn).
Chạy độc lập bằng **mock API trong trình duyệt** — cùng hợp đồng `/api/v1` với BE (`BE/docs/API_CONTRACT.md`), dữ liệu từ `DA/data/seed`.

## Chạy

```bash
cd FE
npm ci
npm run dev            # http://localhost:5173  ·  back-office: http://localhost:5173/admin
npm run lint && npm run typecheck && npm test
npm run build          # dist/ (2 entry: index.html + admin.html)
```

Đăng nhập (mock): nhân viên `admin` · `banhang` · `kho`, khách `khach` — mật khẩu `Demo@1234`; hoặc tự đăng ký ở `/dang-ky`.
BE thật: đăng nhập qua `/api/v1/auth/*` (tên tài khoản/SĐT + mật khẩu, Google với `VITE_GOOGLE_CLIENT_ID`).

| `FE/.env` | Ý nghĩa |
|---|---|
| `VITE_USE_MOCK=true` | mock trong trình duyệt (mặc định) |
| `VITE_USE_MOCK=false` + `VITE_API_BASE_URL=http://127.0.0.1:8000` | gọi BE thật, **không sửa code** |

## Cấu trúc MVC

```
src/
├─ models/        M  kiểu dữ liệu + schema zod + hằng nghiệp vụ (ORDER_TRANSITIONS, SECTION_ROLES…) — khớp BE schemas
├─ services/      M  gọi API: http.ts (lỗi chuẩn, Idempotency-Key, retry) + *.service.ts theo module
│  └─ mock/          mock API: db.ts (seed → localStorage), router, handlers/* (route), logic/* (quy tắc nghiệp vụ)
├─ controllers/   C  hook React Query/state: useCart, useCheckout, useOrders, useAuth… ; admin/*
├─ views/         V  giao diện
│  ├─ components/    common (ui, overlay, misc) · store (header, thẻ sản phẩm, phiếu giỏ) · admin (kit bảng/biểu đồ)
│  ├─ layouts/       StoreLayout, CheckoutLayout, AdminLayout (menu theo vai trò)
│  └─ pages/         store/* · account/* · admin/*
├─ glass/            GlassProvider + theme (engine kính lỏng gắn 1 lần, chế độ full/light/off)
├─ lib/              tiện ích thuần: phone, format, csv, vietqr, image, storage…
├─ config/           env, site (menu, chính sách, tài khoản demo)
├─ router.tsx        route cửa hàng · admin/router.tsx route back-office (entry riêng admin.html)
└─ vendor/liquid-glass.js   engine WebGL (không sửa — đổi chủ đề qua glass/theme.ts)
```

Quy tắc: **view không gọi `fetch`** — view → controller (hook) → service → http (mock hoặc BE).

## Ghi chú

- Mock lưu ở localStorage key `cs.mock.db.v4`; cửa hàng và back-office cùng tab trình duyệt thấy chung dữ liệu.
  Đặt lại: back-office → Hệ thống → Cấu hình → *Nạp lại dữ liệu mẫu*.
- Sau khi DA sinh lại seed: `npm run sync-seed`.
- Kính lỏng: tắt bằng nút ở chân trang; tự tắt khi `prefers-reduced-motion` hoặc không có WebGL (`lg-no-gl`).
- Deploy Vercel: Root Directory `FE`, `vercel.json` đã có rewrite `/admin/*` và header bảo mật.
