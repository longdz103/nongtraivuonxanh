# Hướng dẫn triển khai miễn phí

> Mục 27.4 tài liệu định hướng. Làm theo thứ tự; mỗi bước có cách kiểm tra.

## 0. Chế độ "chỉ FE" (dùng ngay, không cần BE)

Vercel → New Project → import repo → **Root Directory `FE`** → biến `VITE_USE_MOCK=true` → Deploy.
Toàn bộ cửa hàng + back-office chạy bằng mock trong trình duyệt; dữ liệu mỗi người lưu ở localStorage. Phù hợp demo sprint khi BE chưa xong.

## 1. MySQL — Aiven

1. aiven.io → đăng ký → Create service → **MySQL**, plan **Free**.
2. Trang service → **Connection information**: ghép `DATABASE_URL` dạng
   `mysql+pymysql://avnadmin:<password>@<host>:<port>/defaultdb?charset=utf8mb4`
3. Bấm **CA certificate → Show/Download**, giữ nguyên nội dung (dán vào biến `DB_SSL_CA_PEM`, không cần file).

## 2. Đăng nhập Google (tùy chọn)

Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web). Authorized JavaScript origins:
`https://nongtrai-self.vercel.app`, `http://localhost:5173`. Client ID dùng cho `GOOGLE_CLIENT_ID` (BE) và `VITE_GOOGLE_CLIENT_ID` (FE).

## 3. BE — Render

1. render.com → đăng nhập bằng GitHub → **New → Blueprint** → chọn repo `nongtrai` (đọc `render.yaml`).
2. Điền các biến `sync: false`: `DATABASE_URL`, `DB_SSL_CA_PEM`, `GOOGLE_CLIENT_ID` (có thể trống),
   `BOOTSTRAP_ADMIN_*` (tùy chọn: admin riêng của chủ cửa hàng). `DEMO_ACCOUNTS=true` sẵn trong blueprint → admin/banhang/kho/khach mật khẩu `Demo@1234`, có nút đăng nhập nhanh ở /dang-nhap; chạy thật thì đặt `false` và `VITE_QUICK_LOGIN=false`.
3. Deploy. Mỗi lần khởi động container tự chạy `alembic upgrade head` → `scripts.bootstrap`
   (DB trống thì nạp dữ liệu mẫu — ở production tài khoản mẫu không có mật khẩu; tạo admin từ `BOOTSTRAP_ADMIN_*`) → uvicorn.
4. Kiểm tra: `curl https://<tên-service>.onrender.com/api/v1/health/ready` → `{"status":"ok","db":true}`.

## 4. FE — Vercel

Chế độ lai (mọi API cửa hàng gọi BE thật; quản trị chạy mock tới khi BE quản trị xong) — biến môi trường Production:

| Biến | Giá trị |
|---|---|
| `VITE_USE_MOCK` | `true` (đổi `false` khi BE làm xong toàn bộ API) |
| `VITE_REAL_API` | `true` (cửa hàng + tài khoản gọi BE thật, /admin vẫn mock) |
| `VITE_API_BASE_URL` | `https://<tên-service>.onrender.com` |
| `VITE_GOOGLE_CLIENT_ID` | từ bước 2 (tùy chọn) |

Sau khi đổi biến → Redeploy. Domain Vercel phải có trong `CORS_ORIGINS` của Render.
Render free ngủ sau 15 phút: FE tự gọi `/health/live` khi mở trang để đánh thức; lần đầu có thể chờ ~50 giây.

## 5. Giám sát

- UptimeRobot (free): HTTP monitor `…/api/v1/health/live` mỗi 5 phút — vừa cảnh báo vừa giữ Render thức.
- GitHub → Settings → Variables: `API_HEALTH_URL` cho `keepalive.yml`; Secrets `DB_*` cho `backup.yml`.

## 6. Tên miền miễn phí (tùy chọn)

Dùng subdomain có sẵn `*.vercel.app` / `*.onrender.com` là đủ cho đồ án. Muốn đẹp hơn: `is-a.dev` hoặc `eu.org` (mục 27.2) → CNAME về Vercel.

## 7. Bàn giao cuối

Checklist: `QA/checklists/go-live.md`.
