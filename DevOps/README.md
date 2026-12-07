# DevOps

| File | Nội dung |
|---|---|
| `docker-compose.yml` | MySQL 8.4 + Adminer (+ BE với `--profile full`) cho máy dev |
| `deploy-guide.md` | Triển khai miễn phí: Vercel (FE) · Render (BE) · Aiven (MySQL) · Supabase (Auth) · Cloudflare Turnstile |
| `env-matrix.md` | Biến môi trường theo từng nơi chạy |
| `runbook.md` | Vận hành: kiểm tra sức khỏe, sự cố thường gặp, backup/restore, rollback |
| `scripts/backup-mysql.sh`, `restore-mysql.sh` | Sao lưu / khôi phục |
| `../render.yaml` | Render Blueprint (phải nằm ở gốc repo) |
| `../.github/workflows/ci.yml` | CI: FE (lint, typecheck, unit, build) · BE (ruff, pytest) · migrate + seed trên MySQL · E2E |
| `../.github/workflows/backup.yml` | Sao lưu Aiven hằng ngày 02:00 giờ VN |
| `../.github/workflows/keepalive.yml` | Đánh thức Render free trong giờ làm việc |

## Sơ đồ triển khai

```mermaid
flowchart LR
    U[Trình duyệt] -->|HTTPS| V[Vercel<br/>FE: index.html + admin.html]
    U -->|Google OAuth| S[Supabase Auth]
    V -->|/api/v1 + Bearer JWT| R[Render free<br/>FastAPI Docker]
    R -->|JWKS| S
    R -->|SSL| A[(Aiven MySQL 8 free)]
    U -->|Turnstile| C[Cloudflare]
    R -->|verify| C
    GH[GitHub Actions] -->|CI · backup · keepalive| R
    GH --> A
    UR[UptimeRobot] -->|/health/live 5'| R
```

Chi phí: **0 đồng** (mục 27–28). Giới hạn: Render ngủ sau 15 phút (lần gọi đầu ~30–60s), Aiven 1 GB, Supabase 50k MAU.
