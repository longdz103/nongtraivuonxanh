-- K12 · Hiệu quả flash sale phiên chợ
SELECT fs.name AS phien, DATE(CONVERT_TZ(fs.starts_at, '+00:00', '+07:00')) AS ngay,
       COUNT(fi.id)                                  AS so_mon,
       SUM(fi.quota)                                 AS tong_suat,
       SUM(fi.sold)                                  AS da_ban,
       ROUND(SUM(fi.sold) / NULLIF(SUM(fi.quota), 0) * 100, 1) AS ty_le_ban_het_pct,
       SUM(fi.sale_price < p.avg_cost)               AS mon_duoi_gia_von
FROM flash_sales fs
JOIN flash_sale_items fi ON fi.flash_sale_id = fs.id
JOIN products p          ON p.id = fi.product_id
WHERE fs.starts_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND fs.starts_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY fs.id, fs.name, ngay
ORDER BY ngay, fs.starts_at;

-- Doanh thu dòng hàng giá sale vs giá thường
SELECT oi.is_flash_sale, SUM(oi.line_total - oi.vat_amount) AS doanh_thu_thuan,
       SUM(oi.line_total - oi.vat_amount - oi.cogs_amount) AS lai_gop
FROM orders o JOIN order_items oi ON oi.order_id = o.id
WHERE o.delivered_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND o.delivered_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY oi.is_flash_sale;

-- Giá trị cận hạn bán được ở Chợ tối muộn ÷ giá trị phải hủy
SELECT
    (SELECT SUM(oi.qty * p.avg_cost) FROM order_items oi
       JOIN flash_sale_items fi ON fi.id = oi.flash_sale_item_id
       JOIN flash_sales fs ON fs.id = fi.flash_sale_id AND fs.slot = 'LATE'
       JOIN products p ON p.id = oi.product_id
      WHERE fs.starts_at >= CONVERT_TZ(:from, '+07:00', '+00:00') AND fs.starts_at < CONVERT_TZ(:to, '+07:00', '+00:00')) AS cuu_duoc,
    (SELECT SUM(-qty * unit_cost) FROM stock_movements
      WHERE type = 'HUY_HONG' AND created_at >= CONVERT_TZ(:from, '+07:00', '+00:00') AND created_at < CONVERT_TZ(:to, '+07:00', '+00:00')) AS phai_huy;
