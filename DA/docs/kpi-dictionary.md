# Từ điển KPI

> Nguồn: mục 30.1 và 20.4 tài liệu định hướng. Cột **SQL** trỏ tới `DA/sql/queries/`. Cột **Màn hình** là nơi FE hiển thị (`/admin/...`).
> Quy tắc đối chiếu (mục 30.4): **truy vấn SQL = số trên giao diện = ví dụ tay ở mục 20.5**. Lệch → mở bug mức High.

| # | KPI | Định nghĩa / công thức | Nguồn | Tần suất | Cảnh báo | SQL | Màn hình |
|---|---|---|---|---|---|---|---|
| K01 | Doanh thu thuần | Σ(line_total − vat_amount) dòng hàng của đơn DELIVERED/COMPLETED theo `delivered_at` − hoàn tiền trong kỳ | orders, order_items, return_requests | ngày/tuần/tháng | giảm > 30% so với tuần trước | `01_gross_profit_by_day.sql` | `/admin`, `/admin/bao-cao` |
| K02 | Số đơn, AOV | AOV = doanh thu thuần ÷ số đơn đã giao | orders | ngày | — | `02_orders_aov_cancel.sql` | `/admin` |
| K03 | Tỷ lệ chuyển đổi checkout | đơn tạo ÷ sự kiện `begin_checkout` | analytics_events, orders | tuần | < 30% | `08_funnel.sql` | `/admin/bao-cao/kpi` |
| K04 | Tỷ lệ hủy | CANCELLED ÷ đơn tạo, tách theo `cancel_reason` | orders | tuần | > 15% | `02_orders_aov_cancel.sql` | `/admin` |
| K05 | Biên lãi gộp | (doanh thu thuần − COGS) ÷ doanh thu thuần | order_items.cogs_amount | tuần | < 15% | `01_gross_profit_by_day.sql` | `/admin`, `/admin/bao-cao` |
| K06 | Top SKU | 10 SKU theo doanh thu và theo lãi gộp | order_items | tuần | — | `03_top_sku.sql` | `/admin/bao-cao` |
| K07 | Vòng quay tồn kho | COGS trong kỳ ÷ giá trị tồn bình quân | stock_movements, products.avg_cost | tháng | — | `04_inventory.sql` | `/admin/bao-cao/nhap-xuat-ton` |
| K08 | Tỷ lệ hao hụt | (giá trị HUY_HONG + KIEM_KE_THIEU) ÷ COGS | stock_movements | tuần | > 5% | `04_inventory.sql` | `/admin` |
| K09 | Hàng sắp hết hạn | số lô & giá trị còn ≤ 2 ngày, còn tồn | batches, stock_movements | ngày | có bất kỳ lô nào | `04_inventory.sql` | `/admin` (cảnh báo), `/admin/flash-sale` |
| K10 | COD chưa đối soát | Σ đơn COD đã giao chưa nằm trong phiên đối soát CLOSED, quá 7 ngày | orders, cod_settlement_lines | ngày | > 0 | `05_reconciliation.sql` | `/admin/tien/doi-soat-cod` |
| K11 | Khách quay lại | khách có ≥ 2 đơn trong 30 ngày ÷ khách có đơn | orders | tháng | — | `06_customers.sql` | `/admin/bao-cao/kpi` |
| K12 | Flash sale phiên chợ | tỷ lệ bán hết suất; doanh thu trong phiên ÷ ngoài phiên; giá trị lô cận hạn bán ở chợ tối muộn ÷ giá trị phải hủy | flash_sale_items, order_items | ngày | bán hết < 50% suất | `07_flash_sale.sql` | `/admin/bao-cao/flash-sale` |
| K13 | Đơn khách vãng lai | đơn `customer_id IS NULL` ÷ tổng; đơn ảo (`is_fake`) ÷ tổng | orders | tuần | đơn ảo > 5% | `06_customers.sql` | `/admin/bao-cao/kpi` |
| K14 | Hiệu quả gợi ý món | đơn có sự kiện `recipe_add` ÷ tổng đơn; AOV có/không gợi ý | analytics_events, orders | tuần | — | `08_funnel.sql` | `/admin/bao-cao/kpi` |
| K15 | Độ phủ công thức | sản phẩm tươi có ≥ 2 công thức ÷ tổng sản phẩm tươi | recipe_ingredients, products | tuần | < 90% | `09_recipe_coverage.sql` | `/admin/cong-thuc/do-phu` |
| K16 | Tỷ lệ AI quay về quy tắc | lượt `RULE_FALLBACK` ÷ lượt hỏi tự do | ai_logs | ngày | > 20% | `08_funnel.sql` | `/admin/cong-thuc/ai` |
| K17 | Ngưỡng thuế năm | doanh thu lũy kế năm ÷ 500 triệu | orders | ngày | ≥ 80% | `10_tax_threshold.sql` | `/admin`, `/admin/bao-cao/thue` |
| K18 | Số dư quỹ | đầu kỳ + Σ thu − Σ chi, theo từng quỹ | cash_transactions | ngày | — | `05_reconciliation.sql` | `/admin/tien` |

## Chỉ số kho (mục 19.1)

| Chỉ số | Công thức |
|---|---|
| Tồn vật lý (on_hand) | Σ `stock_movements.qty` theo sản phẩm |
| Đang giữ (reserved) | Σ `stock_reservations.qty` với `status='ACTIVE' AND expires_at > now()` |
| Khả dụng (available) | on_hand − reserved − chờ hủy |
| Giá vốn bình quân | `(tồn × avg_cost + SL nhập × giá nhập) ÷ (tồn + SL nhập)` khi duyệt phiếu nhập |
| Giá trị tồn | on_hand × avg_cost |
| Số ngày đủ bán | on_hand ÷ bán TB/ngày 14 ngày gần nhất |
| Điểm đặt lại | bán TB/ngày × lead time NCC + tồn an toàn |

## Ví dụ đối chiếu tay (dùng làm dữ liệu kiểm thử)

Đơn mẫu `DH0300` trong seed (mục 20.5): giá trị dòng hàng, phí giao, giá vốn được tính sẵn trong `DA/data/seed/orders.json`.
QA: chạy `01_gross_profit_by_day.sql` cho đúng ngày giao của đơn → so với báo cáo `/admin/bao-cao` → so với tính tay.
