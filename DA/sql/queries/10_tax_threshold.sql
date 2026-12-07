-- K17 · Ngưỡng doanh thu năm của hộ kinh doanh (500 triệu, cảnh báo 80%) — chương 21
SELECT YEAR(CONVERT_TZ(o.delivered_at, '+00:00', '+07:00')) AS nam,
       SUM(o.subtotal + o.shipping_fee)                    AS doanh_thu_luy_ke,
       ROUND(SUM(o.subtotal + o.shipping_fee) / 500000000 * 100, 2) AS pct_nguong,
       SUM(o.subtotal + o.shipping_fee) >= 400000000       AS can_canh_bao
FROM orders o
WHERE o.delivered_at IS NOT NULL
GROUP BY nam;

-- Thuế theo nhóm hàng (snapshot vat_rate trên dòng đơn — không tính lại theo profile hiện tại)
SELECT p.tax_category, oi.vat_rate, SUM(oi.line_total - oi.vat_amount) AS doanh_thu_chua_thue, SUM(oi.vat_amount) AS thue
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN products p     ON p.id = oi.product_id
WHERE o.delivered_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND o.delivered_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY p.tax_category, oi.vat_rate;
