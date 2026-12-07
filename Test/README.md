# Test — kiểm thử tự động

| Thư mục | Công cụ | Cần BE? | Lệnh |
|---|---|---|---|
| `e2e/` | Playwright + axe (desktop 1280, mobile 390) | **Không** — chạy trên FE mock | `npm run e2e` |
| `api/` | Bruno (collection mở bằng app Bruno hoặc CLI) | Có (`uvicorn` :8000) | `npm run api` |
| `load/` | k6 | Có | `npm run load` hoặc `k6 run -e SCENARIO=lastitem load/checkout.js` |

## Cài đặt

```bash
cd FE && npm ci            # E2E tự bật Vite dev của FE
cd ../Test && npm ci
npx playwright install chromium   # một lần
npm run e2e                # 21 test, ~2–3 phút
npm run e2e:ui             # chế độ xem từng bước
```

Báo cáo HTML: `Test/playwright-report/index.html`. Lỗi có kèm trace: `npx playwright show-trace test-results/<...>/trace.zip`.

## Bộ E2E hiện có

| File | Test case |
|---|---|
| `checkout.spec.ts` | TC-CO-01 khách vãng lai COD → tra cứu; TC-NAV-05; TC-ADDR-02; TC-PAY-02 webhook 2 lần; DEC-21 không ô voucher |
| `ui.spec.ts` | TC-UI-01…04/07 kính lỏng bật/tắt, chỉ 1 canvas, back-office không có canvas; TC-NAV-01/03/04; axe trang chủ + checkout |
| `nowebgl.spec.ts` | TC-UI-01 không WebGL → `lg-no-gl`, không lỗi console |
| `mobile.spec.ts` | TC-RWD-01 không cuộn ngang (5 trang); TC-NAV-02/06; TC-UI-05; TC-RWD-06 |

Mặc định test **tắt hiệu ứng kính** (WebGL chạy phần mềm trên CI rất nặng); test về kính gọi `freshStore(page, { glass: true })`.

## Chuyển sang BE thật

`FE/.env`: `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=http://127.0.0.1:8000` → chạy BE + `npm run e2e`. Cùng bộ test, không sửa gì.
Mã TC trong tên test được `BA/scripts/extract_from_spec.py` quét để điền cột *Tự động hóa* trong `QA/test-cases/test-cases.csv` — đặt mã TC vào tên test mới.
