-- K02, K04 · Số đơn, AOV, tỷ lệ hủy theo tuần
SELECT
    YEARWEEK(CONVERT_TZ(o.created_at, '+00:00', '+07:00'), 3)                         AS tuan_iso,
    COUNT(*)                                                                           AS don_tao,
    SUM(o.status = 'CANCELLED')                                                        AS don_huy,
    ROUND(SUM(o.status = 'CANCELLED') / COUNT(*) * 100, 2)                             AS ty_le_huy_pct,
    SUM(o.delivered_at IS NOT NULL)                                                    AS don_da_giao,
    ROUND(SUM(CASE WHEN o.delivered_at IS NOT NULL THEN o.subtotal - o.vat_amount END)
          / NULLIF(SUM(o.delivered_at IS NOT NULL), 0))                                AS aov
FROM orders o
WHERE o.created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND o.created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY tuan_iso
ORDER BY tuan_iso;

-- Hủy tách theo lý do
SELECT COALESCE(o.cancel_reason, '(không ghi)') AS ly_do, COUNT(*) AS so_don
FROM orders o
WHERE o.status = 'CANCELLED'
  AND o.created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND o.created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY ly_do
ORDER BY so_don DESC;

-- Cơ cấu thanh toán & kiểu nhận
SELECT o.payment_method, o.delivery_type, COUNT(*) AS so_don, SUM(o.total) AS gia_tri
FROM orders o
WHERE o.created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND o.created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
GROUP BY o.payment_method, o.delivery_type;
