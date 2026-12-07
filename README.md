# Vườn Xanh — Website siêu thị nông sản (Nhóm 14 · CNPM · demo học tập)

> Bản demo phục vụ học tập — **không giao dịch thật**. Đặc tả: `BA/tai-lieu/dinh-huong-v0.12.md` (v0.12, 17/10/2026).

| Thư mục | Vai trò | Trạng thái |
|---|---|---|
| [`FE/`](FE/README.md) | React 19 + TS + Vite + Tailwind v4 — cửa hàng kính lỏng + back-office, MVC, mock API | ✅ hoàn thiện, chạy độc lập |
| [`BE/`](BE/README.md) | FastAPI + SQLAlchemy 2 + Alembic + MySQL 8 — MVC | 🟡 khung sườn: 164 endpoint, quyền, model 49 bảng; nghiệp vụ trả 501 |
| [`DA/`](DA/README.md) | dữ liệu mẫu, lược đồ, ERD, truy vấn KPI, từ điển KPI/dữ liệu | ✅ |
| [`BA/`](BA/README.md) | tài liệu định hướng, FR/NFR/BR/DEC, user story, use case, máy trạng thái, sitemap, nội dung chính sách | ✅ |
| [`QA/`](QA/README.md) | test plan, 93 test case, ma trận truy vết, checklist, mẫu báo lỗi/báo cáo | ✅ |
| [`Test/`](Test/README.md) | E2E Playwright (21 test), API Bruno, tải k6 | ✅ E2E chạy trên mock |
| [`DevOps/`](DevOps/README.md) | docker-compose, Render/Vercel/Aiven/Supabase, CI, backup, runbook | ✅ |

## Chạy bằng một cú bấm (Windows)

Bấm đúp **`run.bat`** ở thư mục gốc (hoặc `python run.py`). Script tự bật MySQL của XAMPP (`D:\app\xampp`, đổi bằng biến `XAMPP_DIR`), tạo `BE/.venv`, cài thư viện, chạy migration và seed (chỉ khi DB trống), chạy BE ở :8000 và FE ở :5173, rồi mở trình duyệt. Ctrl+C để dừng.

- Cửa hàng, giỏ, đặt hàng, thanh toán MockPay, tài khoản, đăng nhập chạy BE thật trên MySQL (~1000 sản phẩm + 50 set nấu ăn); trang quản trị tạm dùng mock tới khi BE quản trị xong. `python run.py --real`: cả quản trị gọi BE thật; `python run.py --fe`: chỉ FE + mock.
- Khách và nhân viên đăng nhập cùng trang `/dang-nhap`; tài khoản nhân viên tự được chuyển vào `/admin`.
- Tài khoản mẫu, mật khẩu `Demo@1234`: `khach` (khách); `admin`, `banhang`, `kho` (nhân viên).

Image Docker của BE được đẩy lên `ghcr.io/urishaw/nongtrai-be` mỗi lần push vào `main` ([workflow](.github/workflows/docker.yml)).

## Chạy nhanh (chỉ cần Node 24)

```bash
cd FE && npm ci && npm run dev
# Cửa hàng:    http://localhost:5173
# Back-office: đăng nhập ở /dang-nhap bằng admin / banhang / kho (mật khẩu Demo@1234) → tự vào /admin
```

Chạy thêm BE (Python 3.12+, Docker):

```bash
docker compose -f DevOps/docker-compose.yml up -d mysql adminer
cd BE && python -m venv .venv && .venv\Scripts\activate && pip install -r requirements-dev.txt
copy .env.example .env && alembic upgrade head && python -m scripts.seed && uvicorn app.main:app --reload
# http://127.0.0.1:8000/docs
```

Mở cả dự án trong VS Code: `nongsan.code-workspace` (có sẵn task chạy FE/BE/DB/E2E và extension đề xuất).

## Kiến trúc

```mermaid
flowchart LR
    subgraph FE [FE · React MVC]
      V[views] --> C[controllers<br/>hooks] --> S[services] --> H[http.ts]
      H -- VITE_USE_MOCK=true --> M[mock API<br/>trong trình duyệt]
    end
    H -- /api/v1 --> R[BE controllers] --> SV[services] --> RP[repositories] --> MD[(models · MySQL 8)]
    DA[(DA/data/seed)] --> M
    DA --> MD
```

**Một hợp đồng API, hai hiện thực:** `BE/app/contract.py` ⇄ `FE/src/services/mock/handlers/*`. Mock chính là đặc tả chạy được
cho BE (giữ hàng, FEFO, webhook HMAC idempotent, sổ quỹ, phiếu PBH…) — BE port sang Python theo từng service.

## Quy ước làm việc

- Nhánh: `main` (demo) ← `develop` ← `feat/<module>-<mô-tả>`; PR theo mẫu `.github/pull_request_template.md`, CI phải xanh.
- Đặt mã yêu cầu/test (FR-xx, TC-XXX-nn) vào tên PR, tên test → truy vết tự động.
- Đổi API: sửa `BE/app/contract.py` → `python -m scripts.generate_stubs` → cập nhật service FE + mock.
- Đổi model: `alembic revision --autogenerate` → `python -m scripts.dump_schema` (cập nhật `DA/sql/schema.sql`, `DA/docs/erd.md`).
