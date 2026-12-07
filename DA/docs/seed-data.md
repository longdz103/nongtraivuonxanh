# Bộ dữ liệu mẫu

Sinh bởi `DA/scripts/build_seed.py` (`random.seed(14)`, mốc **18/10/2026 07:00 giờ VN**). Hồ sơ mặc định `nong-san`; `--profile=sieu-thi` cho phương án đề đổi.

| Bảng / file | Số bản ghi | Ghi chú |
|---|---|---|
| categories | 13 | quầy cấp 1 + nhóm cấp 2; cờ `trackExpiry`, `minDaysLeft`, nhóm thuế |
| suppliers | 5 | có 1 nhà nhập khẩu (`isImporter`) |
| products | 75 | giá theo gói, `basePerPack` để quy đổi công thức, nguồn gốc, chứng nhận *(demo)* |
| batches / goods_receipts | 149 / 149 | HSD trải đều; có lô sắp hết hạn để hiện cảnh báo K09 |
| stock_movements | 970 | NHAP_MUA, XUAT_BAN, HUY_HONG (một số SKU), KIEM_KE_* |
| customers / staff | 30 / 4 | khách `khach@demo`; nhân viên `admin@demo`, `banhang@demo`, `banhang2@demo`, `kho@demo` |
| orders | 300 | 60 ngày; ≈70% đã giao, 10% hủy, 10% đang xử lý, 5% trả hàng, 5% chờ thanh toán |
| cash_transactions | 1160 | số dư đầu kỳ, thu bán hàng, phí giao, chi nhập hàng, phí cổng |
| cod_settlements | 8 | **1 phiên lệch SHORT 50.000đ có chủ đích** |
| reviews | 43 | có đánh giá chờ duyệt |
| recipes | 36 | ≈40% món chay; nguyên liệu khớp `productId`, có `isPantry`, món thay thế |
| delivery | — | 6 khung giờ (sức chứa 20), cutoff 15:00, 3 tỉnh/thành, 21 phường (3 phường ngoài vùng) |
| tax | — | 3 hồ sơ thuế; mặc định hộ KD dưới ngưỡng (0%) |
| flash_sale_template | — | 3 phiên: sáng 06–09 (−15%), chiều 15–18 (−12%), tối muộn 20–22 (−40%), quota 20, 2/khách |
| content | — | 7 trang chính sách + 8 FAQ, đọc từ `BA/noi-dung/*.md` |

## "Bẫy" cố ý để demo ngoại lệ

| Tình huống | Ở đâu | Xem ở |
|---|---|---|
| Đối soát COD thiếu 50.000đ | `cod_settlements` (status SHORT) | `/admin/tien/doi-soat-cod` |
| Webhook sai số tiền | MockPay kịch bản *WRONG_AMOUNT* | `/mockpay/:ref` → đơn NEEDS_REVIEW |
| SĐT bị chặn `0399 999 999` | blockedPhones (mock) | checkout báo chặn |
| Phường ngoài vùng giao (Hoàng Mai, Lĩnh Nam, Gia Lâm) | delivery.areas | checkout chỉ cho nhận tại cửa hàng |
| Lô sắp hết hạn | batches | cảnh báo dashboard, gợi ý Chợ tối muộn |
| Đơn ví dụ đối chiếu tay | `DH0300` (mục 20.5) | so `01_gross_profit_by_day.sql` |

## Đặt lại dữ liệu demo

- FE mock: back-office → Hệ thống → Cấu hình → **Nạp lại dữ liệu mẫu** (`POST /admin/demo/reset`), hoặc xóa localStorage key `cs.mock.db.v4`.
- MySQL: `cd BE && python -m scripts.seed` (xóa & nạp lại bảng danh mục; < 1 phút).
