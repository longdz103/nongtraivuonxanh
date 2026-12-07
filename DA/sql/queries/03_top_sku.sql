-- K06 · Top 10 SKU theo doanh thu thuần và theo lãi gộp
WITH ban AS (
    SELECT p.sku, p.name,
           SUM(oi.qty)                                         AS so_luong,
           SUM(oi.line_total - oi.vat_amount)                  AS doanh_thu_thuan,
           SUM(oi.line_total - oi.vat_amount - oi.cogs_amount) AS lai_gop
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    WHERE o.delivered_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
      AND o.delivered_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
    GROUP BY p.sku, p.name
)
SELECT 'doanh_thu' AS xep_theo, b.* FROM (SELECT * FROM ban ORDER BY doanh_thu_thuan DESC LIMIT 10) b
UNION ALL
SELECT 'lai_gop', b.* FROM (SELECT * FROM ban ORDER BY lai_gop DESC LIMIT 10) b;
