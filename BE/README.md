# BE — Back-end FastAPI (khung sườn MVC)

> **Trạng thái:** khung sườn. Hợp đồng API đầy đủ **164 endpoint** đã đăng ký, kiểm quyền thật, validate thật;
> phần nghiệp vụ trả `501 NOT_IMPLEMENTED` để bạn BE viết tiếp. FE đang chạy bằng mock trong trình duyệt nên không bị chặn.

Đã chạy thật: `/health/live`, `/health/ready`, xác thực (Supabase JWKS + token demo), phân quyền theo vai trò,
định dạng lỗi thống nhất, kiểm tra chữ ký webhook MockPay, chuẩn hóa/che/băm SĐT, model 49 bảng, Alembic, seed dữ liệu DA.

## Chạy

```bash
cd BE
python -m venv .venv && .venv\Scripts\activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
copy .env.example .env                                 # macOS/Linux: cp
docker compose -f ../DevOps/docker-compose.yml up -d mysql   # MySQL 8 cục bộ
alembic upgrade head
python -m scripts.seed                                 # dữ liệu mẫu; nhân viên demo: admin / banhang / kho, mật khẩu Demo@1234
python -m scripts.create_admin --username admin --phone 09xxxxxxxx --full-name "Chủ cửa hàng"   # production: tạo admin đầu tiên
uvicorn app.main:app --reload                          # http://127.0.0.1:8000/docs
pytest                                                 # 281 test, không cần MySQL
ruff check . && ruff format --check .
```

Đăng nhập tự quản (không dùng Supabase): `POST /api/v1/auth/{register,login,google,refresh,logout,change-password}`.
Access token JWT HS256 (30 phút, ký bằng `JWT_SECRET`), refresh token 30 ngày xoay vòng. Google: đặt `GOOGLE_CLIENT_ID`.

Nối FE vào BE thật: trong `FE/.env` đặt `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=http://127.0.0.1:8000` (FE tự thêm `/api/v1`).

## Cấu trúc (MVC)

```
BE/
├─ app/
│  ├─ main.py               # tạo app, CORS, traceId, gắn router
│  ├─ contract.py           # ★ HỢP ĐỒNG API — nguồn sự thật (method, path, quyền, mô tả)
│  ├─ core/                 # config, errors (ApiError, 501), security (JWT/role), webhook (HMAC), phone, logging
│  ├─ db/                   # Base + mixin, session (get_db, ping)
│  ├─ models/               # M — SQLAlchemy 2.0, 49 bảng (user, catalog, inventory, order, payment, finance, marketing, delivery, system)
│  ├─ schemas/              # Pydantic v2 (camelCase JSON) — request/response
│  ├─ controllers/          # C — router FastAPI: nhận request, kiểm quyền, validate, gọi service
│  │  └─ admin/             #     back-office
│  ├─ services/             # quy tắc nghiệp vụ (đầu mỗi file có ghi chú BR cần làm) — hiện raise not_implemented
│  └─ repositories/         # truy vấn DB (Repository[Model] cơ sở)
├─ alembic/                 # migration (0001 = tạo toàn bộ bảng; thay bằng autogenerate khi model ổn định)
├─ scripts/
│  ├─ generate_stubs.py     # sinh controller/service từ contract.py (không ghi đè file đã có)
│  ├─ dump_schema.py        # xuất DA/sql/schema.sql + DA/docs/erd.md
│  └─ seed.py               # nạp DA/data/seed vào DB
├─ tests/                   # contract (mọi route + quyền), webhook, phone, seed (SQLite), health
└─ docs/API_CONTRACT.md     # bảng endpoint (sinh tự động)
```

V (view) của dự án là FE React. Luồng một request: `controller → service → repository → model`.

## Hiện thực một endpoint — ví dụ `GET /products/{slug}`

1. `app/repositories/catalog.py` (tạo mới): `ProductRepository(Repository[Product])` + `by_slug()`.
2. `app/schemas/catalog.py`: `ProductOut(CamelModel)` đúng shape `FE/src/models/catalog.ts → ProductDetail`.
3. `app/services/catalog_service.py`: thay `raise not_implemented(...)` bằng logic; không tìm thấy → `raise ApiError(404, "NOT_FOUND", "…")`.
4. Thêm test ở `tests/`. Đối chiếu JSON với mock: `FE/src/services/mock/handlers/public.ts` (cùng tên route).

Mẹo: **mock FE là đặc tả chạy được** — mọi quy tắc (giữ hàng, FEFO, webhook, sổ quỹ, phiếu PBH…) đã viết bằng TypeScript ở
`FE/src/services/mock/logic/*.ts`. Port sang Python là nhanh nhất.

## Thứ tự gợi ý (theo sprint, mục 29)

| Sprint | Việc |
|---|---|
| 1 | `security._from_supabase_jwt` tra users; `/me`; catalog; delivery; `cart/quote` |
| 2 | `orders` (preview, create — transaction + idempotency), `payments` + webhook, admin_orders, kho (nhập/FEFO/hủy), sổ quỹ |
| 3 | flash sale, recipes, reports, receipts, phần còn lại |

## Quy ước

- Lỗi: `raise ApiError(status, CODE, message, field_errors)` → `{code, message, fieldErrors, traceId}`.
- Tiền: `int` VND. Thời gian: lưu UTC, trả ISO 8601.
- Sổ kho, sổ quỹ chỉ INSERT. Đổi trạng thái đơn chỉ theo `BA/quy-tac/state-machines.md`.
- Sửa `app/contract.py` khi thêm/đổi endpoint → `python -m scripts.generate_stubs` → `ruff format .`.
