# Ma trận biến môi trường

> Không commit `.env`. Biến `VITE_*` **lộ ra trình duyệt** — tuyệt đối không đặt secret.

## FE (`FE/.env`)

| Biến | local-mock | local-full | staging/prod (Vercel) |
|---|---|---|---|
| `VITE_USE_MOCK` | `true` | `false` | `false` |
| `VITE_API_BASE_URL` | (bỏ qua) | `http://127.0.0.1:8000` | `https://cho-som-api.onrender.com` |
| `VITE_SUPABASE_URL` | trống → đăng nhập demo | URL project | URL project |
| `VITE_SUPABASE_ANON_KEY` | trống | anon key | anon key |
| `VITE_TURNSTILE_SITE_KEY` | trống → ô kiểm tra demo | test key `1x00000000000000000000AA` | site key thật |

## BE (`BE/.env`, Render env)

| Biến | local | Render (demo) | Ghi chú |
|---|---|---|---|
| `APP_ENV` | `local` | `demo` | `production` tắt token demo |
| `DATABASE_URL` | MySQL docker | Aiven (SSL) | **secret** |
| `CORS_ORIGINS` | `["http://localhost:5173","http://127.0.0.1:5173"]` | `["https://<app>.vercel.app"]` | JSON list |
| `SUPABASE_URL` | URL project | URL project | để lấy JWKS |
| `SUPABASE_JWT_AUDIENCE` | `authenticated` | `authenticated` | |
| `SUPABASE_SERVICE_ROLE_KEY` | (tùy) | **secret** | chỉ dùng khi mời nhân viên |
| `ALLOW_DEMO_TOKENS` | `true` | `true` khi demo, `false` khi nộp | token `demo:<email>` |
| `MOCKPAY_WEBHOOK_SECRET` | `change-me-mockpay-secret` | sinh ngẫu nhiên | **secret**, FE mock dùng giá trị mẫu riêng |
| `TURNSTILE_SECRET` | trống (bỏ kiểm tra) | **secret** | |
| `PHONE_HASH_PEPPER` | giá trị mẫu | sinh ngẫu nhiên | đổi pepper = mất khớp danh sách chặn cũ |
| `ORDER_CUTOFF_HOUR` | 15 | 15 | |
| `LARGE_EXPENSE_THRESHOLD` | 5000000 | 5000000 | |
| `AI_ENABLED`, `AI_API_KEY` | `false` | tùy | **secret**; luôn có fallback rule-based |

## GitHub

| Loại | Tên | Dùng cho |
|---|---|---|
| Variable | `API_HEALTH_URL` | keepalive.yml |
| Secret | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL_CA_PEM` | backup.yml |
