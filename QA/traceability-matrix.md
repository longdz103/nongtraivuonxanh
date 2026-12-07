# Ma trận truy vết

> Quy tắc: mọi FR mức Must có ≥ 1 test case dương và 1 âm. Cập nhật mỗi thứ Sáu.
> Trạng thái: ✅ tự động & pass (mock) · 🟡 thủ công / một phần · ⬜ chưa test. "BE" = chờ endpoint thật.

| FR | Yêu cầu | User story | API | Test case | Tự động hóa | Trạng thái |
|---|---|---|---|---|---|---|
| FR-01 | Đăng nhập Google (Supabase) | — | `GET /me` | TC-AUTH-01…05 | `BE/tests/test_contract.py` (token demo, 401/403) | 🟡 BE |
| FR-02 | Tài khoản nhân viên | US-NAV-01 | `POST /admin/staff`, `PATCH /admin/users/{id}/status` | TC-AUTH-*, TC-NAV-04 | `Test/e2e/ui.spec.ts`, `BE/tests/test_contract.py` | ✅ FE · 🟡 BE |
| FR-03/04 | Sản phẩm, tìm kiếm, lọc | US-CAT-01 | `GET /products`, `/search/suggest` | TC-CAT-01, TC-SEC-03 | `FE/tests/mock-api.test.ts` | ✅ FE · ⬜ BE |
| FR-05 | Giỏ hàng | US-CART-01 | `POST /cart/quote`, `PATCH /cart/items/{pid}` | TC-CART-01/02 | `Test/e2e/checkout.spec.ts` | ✅ FE · ⬜ BE |
| FR-06 | Checkout | US-ORD-01 | `POST /orders/preview`, `POST /orders` | TC-ORD-01/02, TC-INV-01, TC-CO-* | `checkout.spec.ts`, `mock-api.test.ts` | ✅ FE · ⬜ BE |
| FR-07 | Thanh toán MockPay | US-PAY-01 | `POST /payments`, `POST /payments/mockpay/webhook` | TC-PAY-01…07 | `checkout.spec.ts`, `BE/tests/test_webhook.py` | ✅ FE · 🟡 BE |
| FR-08 | Theo dõi / hủy đơn | US-ORD-03 | `POST /orders/{code}/cancel` | TC-SEC-01 | `mock-api.test.ts` | ✅ FE · ⬜ BE |
| FR-09 | Quản lý sản phẩm/kho | — | `/admin/products*` | TC-ADMIN-01 | — | 🟡 |
| FR-10 | Đơn back-office | US-ADM-01 | `POST /admin/orders/{code}/status` | TC-ADMIN-*, TC-RWD-06 | `mobile.spec.ts` | ✅ FE · ⬜ BE |
| FR-11 | Flash sale | US-FS-01 | `GET /flash-sales/current`, `/admin/flash-sales` | TC-FS-* | `mock-api.test.ts` | 🟡 |
| FR-12 | Đánh giá / liên hệ / nội dung | — | `/orders/{code}/reviews`, `/contact-messages` | TC-SEC-02 | — | ⬜ |
| FR-13 | Báo cáo | — | `/admin/reports/*` | TC-FIN-* | SQL `DA/sql/queries` | 🟡 |
| FR-14 | Phân quyền / audit | US-NAV-01 | mọi `/admin/*` | TC-NAV-04, TC-ADMIN-01 | `ui.spec.ts`, `test_contract.py` (401 cho 107 route admin) | ✅ |
| FR-16 | Kho theo lô | US-INV-01 | `/admin/goods-receipts`, `/admin/inventory/*` | TC-INV-02…10 | `mock-api.test.ts` (FEFO, append-only) | 🟡 |
| FR-17 | Sổ quỹ, COD | US-FIN-02 | `/admin/finance/*`, `/admin/cod-settlements` | TC-FIN-01…05 | — | 🟡 |
| FR-18 | Báo cáo tài chính & KPI | — | `/admin/reports/gross-profit`, `/kpi` | TC-FIN-*, K01–K18 | SQL 01–10 | 🟡 |
| FR-19 | Thuế & phiếu | US-BILL-01 | `/admin/receipts/*`, `/admin/reports/tax` | TC-TAX-*, TC-BILL-* | `mock-api.test.ts` | 🟡 |
| FR-20 | Dữ liệu cá nhân | — | `/me/data-export`, `/me/deletion-request` | TC-PRIV-* | — | ⬜ |
| FR-21/22 | Gợi ý món, công thức | US-REC-01 | `/recipes/*`, `/admin/recipes/*` | TC-AI-*, TC-REC-* | `mock-api.test.ts` | 🟡 |
| FR-23 | Địa chỉ & SĐT | US-ORD-01 | `/me/addresses` | TC-ADDR-02 | `checkout.spec.ts`, `BE/tests/test_phone.py` | ✅ |
| FR-24 | Checkout tối ưu | US-ORD-01 | `/delivery/options` | TC-CO-*, TC-NAV-05 | `checkout.spec.ts` | ✅ FE |
| FR-25 | Tra cứu đơn | US-ORD-02 | `POST /orders/lookup` | TC-CO-01 | `checkout.spec.ts` | ✅ FE |
| FR-26 | Đổi trả, đánh giá | US-RET-01 | `/orders/{code}/returns` | TC-RET-* | — | ⬜ |
| FR-27 | Phiếu bán hàng | US-BILL-01 | `/admin/receipts/*` | TC-BILL-* | `mock-api.test.ts` | 🟡 |
| FR-28 | Đối chiếu & giám sát | — | `/admin/reports/reconciliation`, `/admin/audit-logs` | TC-ADMIN-* | SQL 05 | 🟡 |
| NFR UI | Liquid glass, responsive, a11y | — | — | TC-UI-01…07, TC-RWD-01/06, TC-NAV-01…06, TC-TYPO-04 | `ui.spec.ts`, `nowebgl.spec.ts`, `mobile.spec.ts` | ✅ |

Danh sách chi tiết từng case + file test: `QA/test-cases/test-cases.csv` (cột *Tự động hóa* được điền tự động khi mã TC xuất hiện trong code test).
