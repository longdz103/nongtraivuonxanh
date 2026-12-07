-- Kho (mục 19.1) · K07 vòng quay, K08 hao hụt, K09 sắp hết hạn

-- Số dư tồn theo sản phẩm: vật lý, đang giữ, khả dụng, giá trị
SELECT p.id, p.sku, p.name,
       COALESCE(m.on_hand, 0)                           AS ton_vat_ly,
       COALESCE(r.reserved, 0)                          AS dang_giu,
       COALESCE(m.on_hand, 0) - COALESCE(r.reserved, 0) AS kha_dung,
       p.avg_cost,
       COALESCE(m.on_hand, 0) * p.avg_cost              AS gia_tri_ton,
       p.reorder_point,
       COALESCE(m.on_hand, 0) - COALESCE(r.reserved, 0) <= p.reorder_point AS can_nhap_them
FROM products p
LEFT JOIN (SELECT product_id, SUM(qty) AS on_hand FROM stock_movements GROUP BY product_id) m ON m.product_id = p.id
LEFT JOIN (SELECT product_id, SUM(qty) AS reserved FROM stock_reservations
           WHERE status = 'ACTIVE' AND expires_at > UTC_TIMESTAMP() GROUP BY product_id) r ON r.product_id = p.id
WHERE p.status <> 'DISCONTINUED'
ORDER BY kha_dung;

-- K08 · Tỷ lệ hao hụt = (hủy + thiếu kiểm kê) theo giá vốn ÷ giá vốn hàng bán
SELECT
    SUM(CASE WHEN type IN ('HUY_HONG', 'KIEM_KE_THIEU') THEN -qty * unit_cost ELSE 0 END) AS gia_tri_hao_hut,
    SUM(CASE WHEN type = 'XUAT_BAN' THEN -qty * unit_cost ELSE 0 END)                     AS gia_von_hang_ban,
    ROUND(SUM(CASE WHEN type IN ('HUY_HONG', 'KIEM_KE_THIEU') THEN -qty * unit_cost ELSE 0 END)
          / NULLIF(SUM(CASE WHEN type = 'XUAT_BAN' THEN -qty * unit_cost ELSE 0 END), 0) * 100, 2) AS ty_le_hao_hut_pct
FROM stock_movements
WHERE created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00');

-- K09 · Lô còn ≤ 2 ngày và còn hàng (gợi ý đưa vào Chợ tối muộn)
SELECT b.batch_code, p.sku, p.name, b.expiry_date,
       DATEDIFF(b.expiry_date, DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+07:00'))) AS con_ngay,
       SUM(m.qty) AS con_lai, SUM(m.qty) * b.unit_cost AS gia_tri
FROM batches b
JOIN products p        ON p.id = b.product_id
JOIN stock_movements m ON m.batch_id = b.id
WHERE b.expiry_date <= DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+07:00')) + INTERVAL 2 DAY
GROUP BY b.id, b.batch_code, p.sku, p.name, b.expiry_date, b.unit_cost
HAVING con_lai > 0
ORDER BY b.expiry_date;

-- K07 · Vòng quay tồn kho tháng = COGS tháng ÷ giá trị tồn bình quân (đầu + cuối kỳ) / 2
WITH ton AS (
    SELECT
        SUM(CASE WHEN m.created_at <  CONVERT_TZ(:from, '+07:00', '+00:00') THEN m.qty * m.unit_cost ELSE 0 END) AS dau_ky,
        SUM(CASE WHEN m.created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00') THEN m.qty * m.unit_cost ELSE 0 END) AS cuoi_ky,
        SUM(CASE WHEN m.type = 'XUAT_BAN'
                  AND m.created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
                  AND m.created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00') THEN -m.qty * m.unit_cost ELSE 0 END) AS cogs
    FROM stock_movements m
)
SELECT cogs, dau_ky, cuoi_ky, ROUND(cogs / NULLIF((dau_ky + cuoi_ky) / 2, 0), 2) AS vong_quay FROM ton;

-- Bất biến append-only: không có dòng nào bị sửa sau khi tạo (kiểm tra nhanh cho QA)
SELECT COUNT(*) AS dong_dao_khong_hop_le
FROM stock_movements d
JOIN stock_movements g ON g.id = d.reversal_of
WHERE d.qty <> -g.qty;
