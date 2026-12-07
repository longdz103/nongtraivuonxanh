# Runbook vận hành

## 1. Kiểm tra nhanh

| Kiểm tra | Lệnh / nơi xem | Bình thường |
|---|---|---|
| BE sống | `curl $API/api/v1/health/live` | 200 `{"status":"ok"}` |
| BE + DB | `curl $API/api/v1/health/ready` | 200 `"db": true` (503 = mất DB) |
| Log BE | Render → Logs (tìm theo `traceId` khách báo) | không có `Unhandled error` |
| FE | Vercel → Deployments | Ready |
| Uptime | UptimeRobot dashboard | ≥ 99% trong giờ demo |

Mỗi response lỗi có `traceId` và header `X-Trace-Id` → tìm đúng dòng log trên Render.

## 2. Sự cố thường gặp

| Triệu chứng | Nguyên nhân hay gặp | Xử lý |
|---|---|---|
| Lần đầu mở web chờ 30–60s, sau đó bình thường | Render free ngủ | bình thường; trước demo mở `/health/live` 2 phút trước; bật keepalive |
| `/health/ready` 503 | Aiven tạm dừng (free tự dừng khi lâu không dùng) / sai SSL CA | Aiven console → Power on; kiểm tra Secret File `ca.pem` |
| FE báo lỗi CORS | `CORS_ORIGINS` thiếu domain Vercel (kể cả preview) | sửa biến trên Render → Manual Deploy |
| Đăng nhập Google quay về trang lỗi | Redirect URL Supabase thiếu domain | thêm `https://<app>/dang-nhap/callback` |
| 401 với mọi request đã đăng nhập | sai `SUPABASE_URL` → không lấy được JWKS | kiểm tra biến, xem log `PyJWKClient` |
| Webhook MockPay 401 BAD_SIGNATURE | secret giữa cổng giả lập và BE khác nhau | đồng bộ `MOCKPAY_WEBHOOK_SECRET` |
| Migration lỗi khi deploy | model đổi nhưng chưa có revision | `alembic revision --autogenerate`, review, commit; rollback bằng bước 5 |
| FE demo "dữ liệu lạ" | localStorage mock cũ | Admin → Hệ thống → Cấu hình → Nạp lại dữ liệu mẫu |

## 3. Sao lưu

- Tự động: `.github/workflows/backup.yml` 02:00 giờ VN → artifact 14 ngày.
- Tay (trước migration/demo): `DB_HOST=… DB_USER=… DB_PASSWORD=… DB_NAME=… DB_SSL_CA=ca.pem ./DevOps/scripts/backup-mysql.sh`

## 4. Khôi phục (diễn tập mỗi sprint)

1. Tải artifact `mysql-backup` từ GitHub Actions.
2. Khôi phục vào DB **local** trước: `./DevOps/scripts/restore-mysql.sh backups/chosom-….sql.gz`.
3. Chạy `curl http://127.0.0.1:8000/api/v1/health/ready` + mở dashboard, so số đơn với production.
4. Ghi thời gian khôi phục (RTO) vào báo cáo sprint.

## 5. Rollback

- FE: Vercel → Deployments → bản trước → **Promote to Production** (tức thì).
- BE: Render → Deploys → bản trước → **Rollback**. Nếu bản lỗi đã chạy migration: `alembic downgrade -1` qua Render Shell **sau khi đã backup**.

## 6. Ngày demo

`QA/checklists/go-live.md`. Phương án dự phòng: bản Vercel Preview `VITE_USE_MOCK=true` chạy không cần BE/DB.
