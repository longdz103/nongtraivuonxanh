# Đặc tả dashboard & báo cáo admin

> FE đã dựng đủ màn (dữ liệu từ mock). BE trả đúng shape trong `FE/src/models/admin.ts` là màn hình chạy với dữ liệu thật, không phải sửa FE.

## Dashboard `/admin` — `GET /api/v1/admin/dashboard?days=14`

| Khối | Trường JSON | KPI | Cảnh báo |
|---|---|---|---|
| Doanh thu thuần | `revenue` | K01 | — |
| Đơn đã giao | `orders` | K02 | — |
| AOV | `aov` | K02 | — |
| Tỷ lệ hủy | `cancelRate` (0–1) | K04 | > 0.15 tô đỏ |
| Biên lãi gộp | `grossMargin` | K05 | < 0.15 tô vàng |
| Tỷ lệ hao hụt | `shrinkageRate` | K08 | > 0.05 tô vàng |
| Biểu đồ cột | `revenueByDay[] {date, revenue, grossProfit}` | K01/K05 | — |
| Cảnh báo | `alerts[] {level: danger/warn/info, title, detail, link}` | K09, K10, NEEDS_REVIEW, tồn dưới điểm đặt lại, khung giờ sắp đầy | — |
| Flash sale đang chạy | `runningFlashSale {name, endsAt, items[{name, sold, quota}]}` | K12 | — |
| Ngưỡng thuế | `taxThreshold {cumulative, ratio}` | K17 | ratio ≥ 0.8 |
| Công nợ NCC | `supplierDebt` | — | — |

Làm mới 30 giây (`refetchInterval`). Vai trò: admin, sales, warehouse (sales/kho chỉ xem, không có link sang Tiền).

## Báo cáo `/admin/bao-cao/*`

| Màn | Endpoint | Tham số | Cột chính | SQL đối chiếu |
|---|---|---|---|---|
| Lãi gộp | `/admin/reports/gross-profit` | from, to, groupBy=day/category/product | doanh thu thuần, giá vốn, lãi gộp, biên | `01` |
| Dòng tiền | `/admin/reports/cashflow` | from, to | thu/chi theo quỹ & danh mục, số dư | `05` (#8) |
| Đối chiếu | `/admin/reports/reconciliation` | from, to | chỉ bản ghi lệch Đơn↔Phiếu↔Tiền↔Kho | `05` (#1–#6) |
| Thuế | `/admin/reports/tax` | year | doanh thu theo nhóm thuế, ngưỡng 500tr | `10` |
| KPI | `/admin/reports/kpi` | from, to | K03, K11, K13, K14, K16 | `06`, `08` |
| Nhập–xuất–tồn | `/admin/reports/stock-summary` | from, to | đầu kỳ, nhập, xuất, hủy, cuối kỳ, vòng quay | `04` |
| Flash sale | `/admin/reports/flash-sales` | from, to | suất, đã bán, tỷ lệ, dưới giá vốn | `07` |

Mọi báo cáo có nút **Xuất CSV** (UTF-8 BOM, mở được bằng Excel); bấm xuất gọi `POST /admin/exports/log` để ghi audit (FR-28).

## Nguyên tắc hiển thị

- Tiền: `1.234.000 đ` (dấu chấm ngăn nghìn), số dùng `tabular-nums`; tỷ lệ 1 chữ số thập phân `12,5%`.
- Ngày theo giờ VN, định dạng `dd/mm`; khoảng thời gian luôn hiện ở tiêu đề phụ.
- Màu chỉ để nhấn; mọi cảnh báo có biểu tượng + chữ (không dựa riêng vào màu — WCAG 1.4.1).
- Điện thoại: bảng chuyển thành thẻ (TC-RWD-06).
