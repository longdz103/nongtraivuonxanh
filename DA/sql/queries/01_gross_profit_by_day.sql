-- K01, K05 · Doanh thu thuần, giá vốn, lãi gộp theo ngày giao (mục 30.4, 20.4)
-- Tham số: :from (bao gồm), :to (không bao gồm) — ngày giờ VN, ví dụ '2026-10-01', '2026-10-19'
-- Doanh thu ghi nhận khi DELIVERED (BR-FIN-06). Giá bán đã gồm thuế → thuần = line_total − vat_amount.
SELECT
    DATE(CONVERT_TZ(o.delivered_at, '+00:00', '+07:00'))        AS ngay,
    COUNT(DISTINCT o.id)                                         AS so_don,
    SUM(oi.line_total - oi.vat_amount)                           AS doanh_thu_thuan,
    SUM(oi.cogs_amount)                                          AS gia_von,
    SUM(oi.line_total - oi.vat_amount - oi.cogs_amount)          AS lai_gop,
    ROUND(SUM(oi.line_total - oi.vat_amount - oi.cogs_amount)
          / NULLIF(SUM(oi.line_total - oi.vat_amount), 0) * 100, 2) AS bien_lai_gop_pct
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
WHERE o.status IN ('DELIVERED', 'COMPLETED', 'RETURN_REQUESTED', 'RETURN_REJECTED')
  AND o.delivered_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND o.delivered_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY ngay
ORDER BY ngay;

-- Hoàn tiền trong kỳ (trừ vào doanh thu thuần của kỳ phát sinh hoàn tiền)
SELECT DATE(CONVERT_TZ(r.updated_at, '+00:00', '+07:00')) AS ngay, SUM(r.refund_amount) AS hoan_tien
FROM return_requests r
WHERE r.status = 'APPROVED'
  AND r.updated_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND r.updated_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY ngay;

-- Lãi gộp theo quầy (danh mục cấp 1)
SELECT COALESCE(parent.name, c.name)                    AS quay,
       SUM(oi.line_total - oi.vat_amount)               AS doanh_thu_thuan,
       SUM(oi.line_total - oi.vat_amount - oi.cogs_amount) AS lai_gop
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN products p     ON p.id = oi.product_id
JOIN categories c   ON c.id = p.category_id
LEFT JOIN categories parent ON parent.id = c.parent_id
WHERE o.status IN ('DELIVERED', 'COMPLETED', 'RETURN_REQUESTED', 'RETURN_REJECTED')
  AND o.delivered_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND o.delivered_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY quay
ORDER BY lai_gop DESC;
