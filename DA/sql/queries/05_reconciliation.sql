-- Đối chiếu Đơn ↔ Phiếu ↔ Tiền ↔ Kho (FR-28, mục 18.14, 20.6). Mỗi truy vấn chỉ trả các bản ghi LỆCH.

-- 1. Đơn đã giao nhưng không có phiếu bán hàng hiệu lực
SELECT o.code, o.delivered_at
FROM orders o
LEFT JOIN receipts r ON r.order_id = o.id AND r.status = 'ISSUED'
WHERE o.delivered_at IS NOT NULL AND r.id IS NULL;

-- 2. Đơn có > 1 phiếu hiệu lực (vi phạm "một phiếu mỗi đơn")
SELECT o.code, COUNT(*) AS so_phieu
FROM receipts r JOIN orders o ON o.id = r.order_id
WHERE r.status = 'ISSUED'
GROUP BY o.code HAVING COUNT(*) > 1;

-- 3. Số phiếu nhảy cóc trong ngày (PBH-YYYYMMDD-NNNN phải liên tục)
WITH so AS (
    SELECT SUBSTRING(code, 5, 8) AS ngay, CAST(SUBSTRING(code, 14) AS UNSIGNED) AS stt FROM receipts
)
SELECT ngay, COUNT(*) AS so_phieu, MAX(stt) AS so_lon_nhat
FROM so GROUP BY ngay HAVING COUNT(*) <> MAX(stt);

-- 4. Đơn đã thanh toán online nhưng sổ quỹ không có khoản thu tương ứng
SELECT o.code, o.payment_method, o.total, COALESCE(SUM(ct.amount), 0) AS da_ghi_so
FROM orders o
LEFT JOIN cash_transactions ct
       ON ct.ref_type = 'order' AND ct.ref_id = o.id AND ct.direction = 'IN' AND ct.status = 'POSTED'
WHERE o.payment_status = 'PAID' AND o.payment_method IN ('MOCKPAY', 'VIETQR')
GROUP BY o.code, o.payment_method, o.total
HAVING da_ghi_so <> o.total;

-- 5. Đơn đã giao nhưng tổng xuất kho ≠ số lượng bán
SELECT o.code, oi.product_id, oi.qty AS sl_ban, COALESCE(-SUM(m.qty), 0) AS sl_xuat
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
LEFT JOIN stock_movements m ON m.ref_type = 'order' AND m.ref_id = o.id AND m.product_id = oi.product_id AND m.type = 'XUAT_BAN'
WHERE o.delivered_at IS NOT NULL
GROUP BY o.code, oi.product_id, oi.qty
HAVING sl_ban <> sl_xuat;

-- 6. Payment cần xem xét (lệch số tiền / đến muộn)
SELECT p.payment_ref, o.code, p.amount, o.total, p.status, p.updated_at
FROM payments p JOIN orders o ON o.id = p.order_id
WHERE p.status = 'NEEDS_REVIEW';

-- 7. K10 · COD đã giao quá 7 ngày chưa nằm trong phiên đối soát đã đóng
SELECT o.code, o.delivered_at, o.total
FROM orders o
LEFT JOIN cod_settlement_lines l ON l.order_id = o.id
LEFT JOIN cod_settlements s      ON s.id = l.settlement_id AND s.status = 'CLOSED'
WHERE o.payment_method = 'COD' AND o.delivered_at IS NOT NULL
  AND o.delivered_at < UTC_TIMESTAMP() - INTERVAL 7 DAY
  AND s.id IS NULL;

-- 8. K18 · Số dư từng quỹ
SELECT account,
       SUM(CASE WHEN direction = 'IN' THEN amount ELSE -amount END) AS so_du
FROM cash_transactions
WHERE status = 'POSTED'
GROUP BY account;
