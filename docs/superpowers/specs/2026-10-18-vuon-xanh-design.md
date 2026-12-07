# Vườn Xanh — Đăng nhập tự quản + Giao diện kiểu Shopee

Ngày: 2026-10-18 · Trạng thái: chờ duyệt

## 1. Mục tiêu

Dự án là **web bán hàng nông sản thật, sắp chạy**. Đợt này gồm hai phần làm lần lượt:

- **Đợt A — Xác thực:** BE tự quản đăng ký / đăng nhập (tên tài khoản hoặc SĐT + mật khẩu, hoặc Google). Bỏ Supabase.
- **Đợt B — Giao diện:** đổi thương hiệu thành **Vườn Xanh**, làm lại cửa hàng theo bố cục kiểu Shopee, nền sáng, ảnh thật miễn phí, thêm trang Bài viết.

Tiêu chí xong: đăng ký/đăng nhập chạy thật với BE + MySQL (và chạy được trong mock trên Vercel); cửa hàng mang tên/logo Vườn Xanh, có đủ các trang mục 4; `lint`, `typecheck`, `test`, `build` FE và `pytest`, `ruff` BE đều qua.

## 2. Ngoài phạm vi

- Hiện thực ~180 hàm BE còn `NOT_IMPLEMENTED` (catalog, giỏ, đơn, thanh toán, admin…) và deploy BE/DB lên mạng — đợt riêng sau.
- Quên mật khẩu qua SMS OTP (tốn phí SMS). Có đổi mật khẩu khi đã đăng nhập.
- Màn soạn bài viết trong admin. Bài viết nạp từ dữ liệu mẫu.
- Bố cục back-office `/admin` (chỉ đổi tên + logo).

## 3. Đợt A — Xác thực

### 3.1 Mô hình dữ liệu (migration Alembic `0002`)

Bảng `users` thêm/sửa:

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `username` | `VARCHAR(32)` UNIQUE, NULL | 3–32 ký tự `[a-z0-9._]`, lưu chữ thường. NULL với tài khoản chỉ có Google |
| `password_hash` | `VARCHAR(255)` NULL | bcrypt (cost 12). NULL với tài khoản chỉ có Google |
| `google_sub` | `VARCHAR(64)` UNIQUE, NULL | `sub` trong ID token Google |
| `email` | đổi thành NULL được | vẫn UNIQUE |
| `phone` | thêm UNIQUE | dạng chuẩn hoá `core/phone.py` |
| `failed_logins` | `INT` mặc định 0 | |
| `locked_until` | `DATETIME` NULL | khoá tạm sau 5 lần sai |

Bỏ cột `supabase_uid`.

Bảng mới `refresh_tokens`: `id`, `user_id` (FK, CASCADE), `token_hash` (SHA-256, UNIQUE), `expires_at`, `revoked_at` NULL, `created_at`, `user_agent` VARCHAR(255) NULL.

Lưu ý: migration `0001` dùng `create_all` nên đã tạo bảng theo model hiện tại; `0002` phải là `op.alter_column` / `op.add_column` / `op.create_table` tường minh, chạy được trên MySQL 8 và MariaDB 10.4 (XAMPP).

### 3.2 API (`/api/v1/auth`, công khai trừ khi ghi chú)

| Method | Path | Body | Trả về |
|---|---|---|---|
| POST | `/auth/register` | `fullName`, `username`, `phone`, `password`, `email?` | `201` + `TokenPair` + `user` |
| POST | `/auth/login` | `identifier` (tên TK hoặc SĐT), `password` | `TokenPair` + `user` |
| POST | `/auth/google` | `idToken` | `TokenPair` + `user` |
| POST | `/auth/refresh` | `refreshToken` | `TokenPair` mới (token cũ bị thu hồi) |
| POST | `/auth/logout` | `refreshToken` | `204` |
| POST | `/auth/change-password` | `currentPassword`, `newPassword` | `204` — cần đăng nhập; thu hồi mọi refresh token khác |

`TokenPair = { accessToken, refreshToken, expiresIn }`. JSON camelCase theo `BE/docs/API_CONTRACT.md`.

Quy tắc:
- Mật khẩu ≥ 8 ký tự, có chữ và số.
- `register` luôn tạo `role=customer`. Trùng `username` / `phone` / `email` → `409 CONFLICT` kèm `fieldErrors`.
- `login`: identifier có dạng SĐT → tra theo `phone` đã chuẩn hoá, ngược lại tra `username`. Sai → `401 INVALID_CREDENTIALS` "Sai tài khoản hoặc mật khẩu" (không lộ phần nào sai). Sai 5 lần liên tiếp → `locked_until = now + 15'` → `423 ACCOUNT_LOCKED`. Đúng → reset `failed_logins`, cập nhật `last_login_at`.
- `users.status != 'active'` → `403 ACCOUNT_DISABLED`.
- `google`: xác minh ID token bằng thư viện `google-auth` với `GOOGLE_CLIENT_ID` (kiểm `aud`, `iss`, `exp`, `email_verified`). Tìm theo `google_sub` → không có thì tạo customer mới (`username` NULL). Nếu email Google trùng một tài khoản có sẵn: nhân viên → `403 STAFF_GOOGLE_FORBIDDEN`, khách → `409 EMAIL_IN_USE` (KHÔNG tự gắn, vì email lúc đăng ký chưa được xác minh — tự gắn sẽ cho phép chiếm tài khoản trước). Nhân viên không đăng nhập bằng Google. *(Sửa sau review cuối.)*
- Access token: JWT HS256, ký bằng `JWT_SECRET`, sống 30 phút, claim `sub` (user id), `typ=access`. Refresh token: chuỗi ngẫu nhiên 32 byte, sống 30 ngày, xoay vòng mỗi lần `refresh`; dùng lại token đã thu hồi → thu hồi toàn bộ token của user đó.
- Giới hạn tần suất `login`/`register`/`google`: 10 lần/phút/IP (bộ đếm trong bộ nhớ, đủ cho 1 instance).

### 3.3 Phân quyền

`app/core/security.py` giữ nguyên giao diện `CurrentUser`, `get_optional_user`, `require_user`, `require_customer`, `require_roles`. Thay `_from_supabase_jwt` bằng `_from_access_token`: giải mã JWT, đọc user từ MySQL theo `sub`, từ chối nếu không `active`. Token demo `demo:<email>` giữ nguyên cho môi trường local (đã có cờ `ALLOW_DEMO_TOKENS`). Controller khác không đổi.

Nhân viên: admin tạo tài khoản (đã có `POST /admin/staff` trong hợp đồng — đợt này chỉ đảm bảo nó nhận `username` + mật khẩu tạm), đăng nhập `/admin` bằng cùng `POST /auth/login`; FE admin từ chối nếu `role=customer`.

### 3.4 Cấu hình mới (`BE/.env`)

`JWT_SECRET` (bắt buộc ở production, ≥ 32 ký tự), `ACCESS_TOKEN_MINUTES=30`, `REFRESH_TOKEN_DAYS=30`, `GOOGLE_CLIENT_ID`. Bỏ `SUPABASE_*`. Thư viện mới: `bcrypt`, `google-auth`.

### 3.5 FE

- `services/auth.service.ts` viết lại: gọi `/auth/*`, lưu `TokenPair` trong localStorage (key riêng cho store và admin), `http.ts` tự gọi `/auth/refresh` khi gặp 401 rồi thử lại 1 lần; refresh thất bại → đăng xuất.
- Trang `/dang-nhap` (tab Tên TK/SĐT + mật khẩu, nút Google), `/dang-ky` (họ tên, tên TK, SĐT, mật khẩu, nhập lại mật khẩu, email tuỳ chọn), đổi mật khẩu trong `/tai-khoan/ho-so`. Form dùng react-hook-form + zod, hiển thị `fieldErrors` từ BE.
- Nút Google: Google Identity Services (`accounts.google.com/gsi/client`), `VITE_GOOGLE_CLIENT_ID`. Không có client id → ẩn nút.
- Admin `LoginPage`: tên TK + mật khẩu (giữ nút chọn nhanh tài khoản demo khi mock).
- Gỡ `@supabase/supabase-js`, `VITE_SUPABASE_*`, trang `/dang-nhap/callback`.
- Mock API: handlers `/auth/*` cùng hợp đồng, lưu tài khoản trong mock db (mật khẩu băm SHA-256 — chỉ là mock); Google trong mock = tài khoản mẫu `khach@demo`.

### 3.6 Kiểm thử

pytest dùng SQLite in-memory (override `get_db`, `Base.metadata.create_all` mỗi phiên test; CI MySQL vẫn chạy `alembic upgrade head` để kiểm migration): đăng ký thành công / trùng từng trường / mật khẩu yếu; đăng nhập bằng tên TK, bằng SĐT nhiều định dạng; sai mật khẩu; khoá sau 5 lần; tài khoản locked; refresh xoay vòng + dùng lại token cũ; logout; đổi mật khẩu; Google (monkeypatch hàm xác minh) — tạo mới, gắn theo email, từ chối nhân viên; `require_customer` / `require_roles` với token thật. Vitest: auth.service refresh-khi-401, form đăng ký hiển thị lỗi.

## 4. Đợt B — Giao diện Vườn Xanh

### 4.1 Thương hiệu

- Logo SVG: mái che sọc sạp chợ phía trên, bó rau phía dưới. Hai bản: `logo.svg` (kèm chữ "Vườn Xanh") và `logo-mark.svg` (icon, dùng làm favicon).
- Màu: chính xanh lá (`#16a34a` họ green), nhấn cam đỏ cho flash sale / giá giảm (`#ee4d2d`), nền `#f5f5f5`, thẻ nền trắng. Font giữ Be Vietnam Pro.
- Thay "Chợ Sớm" → "Vườn Xanh" trong FE (html, layout, admin), dữ liệu mẫu (`settings.json`, `content.json`, `DA/scripts/build_seed.py`), BE (`config.py`, `main.py`), nội dung BA.

### 4.2 Bố cục chung

- Gỡ kính lỏng WebGL khỏi cửa hàng (`GlassProvider` không còn bọc store; giữ file nếu admin còn dùng, ngược lại xoá).
- **Header dính:** logo · ô tìm kiếm lớn có gợi ý · giỏ (badge) · Đăng nhập / avatar.
- **Menu:** `Sản phẩm ▾` · Flash sale · Hôm nay ăn gì · Công thức · Bài viết · Liên hệ. Bỏ "Tra cứu đơn" khỏi `MAIN_NAV`; link còn ở footer và trang "Đơn của tôi".
  - Desktop: hover/focus "Sản phẩm" mở mega menu — mỗi cột 1 danh mục cha, dưới là danh mục con (cây lấy từ API). Bàn phím: Enter/Space mở, Esc đóng.
  - Mobile: ngăn kéo, danh mục dạng accordion.
- **Footer:** giới thiệu ngắn, chính sách, tra cứu đơn, liên hệ, mạng xã hội, ghi nguồn ảnh.

### 4.3 Trang

| Trang | Route | Nội dung |
|---|---|---|
| Trang chủ | `/` | Banner trượt (2–3 ảnh) + 2 ô ưu đãi · dải 4 cam kết (Hái mỗi sáng · Giao trong 2 giờ · VietGAP · Đổi trả 24h) · lưới icon danh mục · Flash sale (đếm ngược, hàng cuộn ngang, thanh "đã bán") · Hôm nay ăn gì (3–4 món, nút thêm nguyên liệu) · Bán chạy (12 sp + Xem thêm) · Bài viết mới (3) |
| Danh mục / tìm kiếm | `/danh-muc/:slug`, `/tim-kiem` | Desktop: cột trái dính (cây danh mục + bộ lọc giá, đang giảm, còn hàng, chứng nhận, xuất xứ); thanh sắp xếp trên lưới (Phổ biến · Mới · Bán chạy · Giá ↑↓). Mobile: thanh dính dưới header gồm chip danh mục con cuộn ngang + nút "Lọc (n)" mở BottomSheet |
| Chi tiết SP | `/san-pham/:slug` | Ảnh lớn, giá/giảm, đã bán, xuất xứ, bảo quản, công thức dùng sản phẩm này, sản phẩm cùng danh mục |
| Công thức | `/cong-thuc`, `/cong-thuc/:slug` | Lọc loại món, thời gian, món chay; chi tiết có ảnh, nguyên liệu nối sản phẩm, "Thêm tất cả vào giỏ" |
| Hôm nay ăn gì | `/hom-nay-an-gi` | Giữ chức năng hiện có, áp giao diện mới |
| Bài viết | `/bai-viet`, `/bai-viet/:slug` | **Mới.** Lọc theo mục (Dinh dưỡng · Mẹo chọn & bảo quản · Ăn theo mùa); chi tiết có ảnh bìa, nội dung Markdown, sản phẩm + công thức liên quan |
| Liên hệ | `/lien-he` | Hotline, Zalo, địa chỉ, giờ mở cửa, bản đồ Google nhúng, form liên hệ có sẵn |
| Đăng nhập / ký | `/dang-nhap`, `/dang-ky` | Từ đợt A, giao diện mới |
| Giỏ, thanh toán, tài khoản, đơn | giữ route | Áp giao diện mới, không đổi luồng |

Thẻ sản phẩm: ảnh vuông · tên 2 dòng · giá · nhãn % giảm · "Đã bán n" · xuất xứ · nút thêm nhanh.

### 4.4 Bài viết (dữ liệu)

- BE: model `Article` (`slug` UNIQUE, `title`, `category`, `excerpt`, `body_md`, `cover_url`, `product_ids` JSON, `recipe_ids` JSON, `published_at`, `status`) trong migration `0002`; hợp đồng thêm `GET /content/articles?category=&page=` và `GET /content/articles/{slug}` (hiện thực thật — truy vấn đơn giản).
- Seed: `DA/data/seed/articles.json` ~8 bài tiếng Việt do Claude viết (dinh dưỡng phổ thông, không đưa lời khuyên y khoa), đồng bộ sang `FE/src/services/mock/data` bằng `npm run sync-seed`; mock handler tương ứng.

### 4.5 Ảnh

- Nguồn: Pexels / Unsplash (giấy phép cho phép dùng thương mại, không cần ghi công nhưng vẫn ghi).
- `DA/data/images.json`: `{ key, kind: product|recipe|article|banner|category, sourceUrl, author, license }`.
- `FE/scripts/fetch-images.mjs`: tải theo manifest, yêu cầu bản ~600px (sản phẩm/công thức) hoặc ~1600px (banner) định dạng WebP qua tham số CDN của nguồn, lưu `FE/public/images/<kind>/<key>.webp`, sinh `FE/public/images/CREDITS.md`. Chạy một lần, ảnh commit vào repo.
- Seed: sản phẩm dùng `imageUrls`, công thức/danh mục dùng `imageUrl` = `/images/...`. Thiếu ảnh → giữ ô màu `tone` như hiện tại.

### 4.6 Kiểm thử

Vitest: mega menu (mở/đóng bằng chuột và bàn phím), thanh lọc mobile, trang Bài viết, `MAIN_NAV` không còn "Tra cứu đơn"; sửa test cũ bị ảnh hưởng. Chạy dev server, chụp màn hình desktop (1280px) và mobile (390px) các trang chính để soát.

## 5. Thứ tự & bàn giao

1. Đợt A → test xanh → commit → push (Vercel tự deploy, chạy mock).
2. Đợt B → test xanh → commit → push.
3. Người dùng tự làm: tạo Google OAuth Client ID (Claude hướng dẫn), điền `GOOGLE_CLIENT_ID` (BE) và `VITE_GOOGLE_CLIENT_ID` (FE + biến môi trường Vercel).
