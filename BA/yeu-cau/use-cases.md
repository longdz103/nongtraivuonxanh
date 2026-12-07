# Đặc tả use case

> UC-06 lấy nguyên từ mục 29.3; các UC khác cùng khuôn. Tác nhân: Khách vãng lai, Khách hàng, Nhân viên bán hàng (sales), Nhân viên kho (warehouse), Quản trị viên (admin), MockPay.

```mermaid
flowchart LR
    G([Khách vãng lai]) --- UC01[UC-01 Xem & tìm sản phẩm]
    G --- UC03[UC-03 Gợi ý món / công thức]
    G --- UC06[UC-06 Đặt hàng]
    G --- UC08[UC-08 Tra cứu đơn]
    C([Khách hàng]) --- UC02[UC-02 Đăng nhập Google]
    C --- UC06
    C --- UC09[UC-09 Hủy / trả hàng / đánh giá]
    MP([MockPay]) --- UC07[UC-07 Thanh toán MockPay]
    S([Sales]) --- UC10[UC-10 Xử lý đơn & phiếu bán hàng]
    W([Kho]) --- UC11[UC-11 Nhập / xuất / hủy / kiểm kê]
    A([Admin]) --- UC12[UC-12 Tiền, báo cáo, cấu hình]
    A --- UC10
    A --- UC11
```

| UC | Tên | Tác nhân | FR | API chính |
|---|---|---|---|---|
| UC-01 | Xem, tìm, lọc sản phẩm | Khách | FR-03, FR-04 | `GET /products`, `/search/suggest` |
| UC-02 | Đăng nhập Google | Khách hàng | FR-01 | Supabase → `GET /me` |
| UC-03 | Gợi ý món & thêm đủ nguyên liệu | Khách | FR-21 | `GET /recipes/suggest`, `POST /recipes/suggest-for-cart` |
| UC-04 | Quản lý giỏ | Khách | FR-05 | `POST /cart/quote`, `/cart/items` |
| UC-05 | Flash sale phiên chợ | Khách, Admin | FR-11 | `GET /flash-sales/current` |
| UC-06 | Đặt hàng (checkout) | Khách | FR-06, FR-24 | `POST /orders/preview`, `POST /orders` |
| UC-07 | Thanh toán MockPay | Khách, MockPay | FR-07 | `POST /payments`, `POST /payments/mockpay/webhook` |
| UC-08 | Tra cứu & theo dõi đơn | Khách | FR-25 | `POST /orders/lookup`, `GET /orders/{code}` |
| UC-09 | Hủy, trả hàng, đánh giá | Khách hàng | FR-08, FR-26 | `/orders/{code}/cancel`, `/returns`, `/reviews` |
| UC-10 | Xử lý đơn & phiếu bán hàng | Sales, Kho, Admin | FR-10, FR-27 | `/admin/orders/{code}/status`, `/admin/receipts` |
| UC-11 | Nghiệp vụ kho | Kho, Admin | FR-16 | `/admin/goods-receipts`, `/admin/stock-disposals`, `/admin/stocktakes` |
| UC-12 | Tiền, báo cáo, cấu hình | Admin | FR-13, FR-17–19, FR-28 | `/admin/finance/*`, `/admin/reports/*` |

---

## UC-06 · Đặt hàng (Checkout)

| Mục | Nội dung |
|---|---|
| Tác nhân | Khách hàng / khách vãng lai (chính); MockPay (phụ) |
| Tiền điều kiện | Giỏ có ≥ 1 sản phẩm đang bán; đăng nhập là tùy chọn với COD |
| Hậu điều kiện | Đơn có snapshot giá & thuế; hàng được giữ; lịch sử trạng thái có dòng đầu; khung giờ bị chiếm 1 chỗ |
| Luồng chính | 1. Khách mở `/thanh-toan`. 2. Hệ thống gọi preview: giá hiện hành (kể cả flash sale), phí giao, thuế, tồn, khung giờ còn chỗ. 3. Khách nhập người nhận, SĐT, địa chỉ 2 cấp (khách cũ được điền sẵn). 4. Chọn kiểu nhận + khung giờ / giờ nhận. 5. Chọn tùy chọn khi hết hàng. 6. Chọn thanh toán, tick đồng ý, Turnstile. 7. Bấm đặt → `POST /orders` (Idempotency-Key). 8. COD/VietQR → trang thành công; MockPay → cổng. |
| Luồng thay thế | A1 giá đổi → hiện giá mới, bắt xác nhận. A2 hết suất flash sale / phiên vừa hết → về giá thường, xác nhận lại. A3 phường ngoài vùng → chỉ nhận tại cửa hàng. A4 khung vừa đầy → 409 SLOT_FULL, chọn khung khác. A5 quá 15:00 → khung sớm nhất sáng mai. |
| Ngoại lệ | E1 hết hàng khi giữ → 409 OUT_OF_STOCK chỉ rõ SKU. E2 gửi lặp cùng key → trả lại đơn cũ. E3 lỗi DB giữa chừng → rollback toàn bộ. E4 SĐT bị chặn → 403 PHONE_BLOCKED, gợi ý gọi hotline. E5 > 3 đơn COD chờ cùng SĐT → 429. |
| Quy tắc | BR03–BR08, BR-INV-03/04, BR-FS-01…05, BR-FIN-01, mục 21.2 |
| Test case | TC-CO-01…, TC-ORD-01/02, TC-INV-01/03, TC-PAY-01…07, TC-TAX-01…03 |

## UC-07 · Thanh toán MockPay

| Mục | Nội dung |
|---|---|
| Luồng chính | 1. Sau `POST /orders` (MOCKPAY) FE gọi `POST /payments` → `paymentRef`, hạn 15'. 2. Khách ở `/mockpay/:ref` chọn kịch bản. 3. MockPay gửi webhook ký HMAC raw body. 4. BE kiểm chữ ký → timestamp → nonce → payment → số tiền. 5. SUCCEEDED → payment PAID, đơn CONFIRMED, ghi sổ quỹ. 6. FE thăm dò trạng thái và chuyển trang thành công. |
| Ngoại lệ | Sai chữ ký 401 · Timestamp lệch 401 · Nonce dùng lại 401 · Lặp sau PAID 200 (bỏ qua) · Lệch số tiền NEEDS_REVIEW · Đến sau khi hết hạn NEEDS_REVIEW |
| Test case | TC-PAY-01…07 (tự động: `Test/e2e/checkout.spec.ts`, `BE/tests/test_webhook.py`, `FE/tests/mock-api.test.ts`) |

## UC-08 · Tra cứu & theo dõi đơn

Luồng: nhập mã đơn + SĐT → `POST /orders/lookup` → nhận guest token → `GET /orders/{code}`. Giới hạn 10 lần/giờ/IP; SĐT che. Khách đăng nhập xem ở `/tai-khoan/don-hang`. Hotline/Zalo hiện ở trang đơn. Đơn *Đã giao* có nút "Đã nhận hàng"; tự hoàn tất sau 72 giờ.

## UC-10 · Xử lý đơn & phiếu bán hàng

Luồng: danh sách đơn lọc theo trạng thái/khung giờ → mở đơn → nút chỉ hiện chuyển trạng thái hợp lệ cho vai trò → khi *Đã giao* hệ thống phát hành PBH → in (đếm số lần in) → hủy phiếu cần lý do. Xem SĐT đầy đủ và xuất CSV đều ghi audit. Ngoại lệ: chuyển sai 409; món hết khi đóng gói → theo tùy chọn của khách (thay ≤ giá + 10% / gọi / bỏ món).

## UC-11 · Nghiệp vụ kho

Nhập: tạo phiếu nhập (lô, SL, giá, HSD) → admin duyệt → tạo lô, `NHAP_MUA`, cập nhật giá vốn bình quân, công nợ NCC. Xuất: tự động FEFO khi đơn sang *Đang chuẩn bị*. Hủy: đề nghị kèm ảnh/lý do → admin duyệt → `HUY_HONG`. Kiểm kê: nhập số đếm → duyệt → `KIEM_KE_THUA/THIEU`. Sổ kho không sửa/xóa (409).

## UC-12 · Tiền, báo cáo, cấu hình

Quỹ CASH/BANK/EWALLET_MOCK/COD_CLEARING; phiếu thu/chi (chi lớn cần duyệt); bút toán đảo thay cho sửa; đối soát COD; xác nhận VietQR (mã giao dịch không trùng); khóa sổ kỳ. Báo cáo lãi gộp/dòng tiền/thuế/KPI/nhập-xuất-tồn/đối chiếu Đơn↔Phiếu↔Tiền↔Kho; xuất CSV ghi log. Cấu hình cửa hàng, giao hàng, nhân viên, vai trò, hồ sơ thuế.
