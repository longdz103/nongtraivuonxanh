-- K11 · Khách quay lại (≥ 2 đơn trong 30 ngày) ; K13 · đơn khách vãng lai & đơn ảo
SELECT
    COUNT(*)                         AS khach_co_don,
    SUM(so_don >= 2)                 AS khach_quay_lai,
    ROUND(SUM(so_don >= 2) / COUNT(*) * 100, 2) AS ty_le_quay_lai_pct
FROM (
    SELECT COALESCE(CAST(customer_id AS CHAR), phone) AS khach, COUNT(*) AS so_don
    FROM orders
    WHERE status <> 'CANCELLED' AND created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY
    GROUP BY khach
) t;

SELECT
    COUNT(*)                                             AS tong_don,
    SUM(customer_id IS NULL)                             AS don_vang_lai,
    ROUND(SUM(customer_id IS NULL) / COUNT(*) * 100, 2)  AS ty_le_vang_lai_pct,
    SUM(is_fake)                                         AS don_ao,
    ROUND(SUM(is_fake) / COUNT(*) * 100, 2)              AS ty_le_don_ao_pct
FROM orders
WHERE created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00');

-- Phân bố đơn theo phường (định hướng mở rộng vùng giao)
SELECT o.ward_code, w.name, w.served, COUNT(*) AS so_don, SUM(o.total) AS gia_tri
FROM orders o LEFT JOIN wards w ON w.code = o.ward_code
GROUP BY o.ward_code, w.name, w.served
ORDER BY so_don DESC;
