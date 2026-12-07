-- K03 phễu checkout · K14 hiệu quả gợi ý món · K16 tỷ lệ AI fallback
-- analytics_events chỉ có khi khách đồng ý cookie phân tích → số liệu là MẪU, không phải toàn bộ khách.
SELECT name, COUNT(DISTINCT session_id) AS phien
FROM analytics_events
WHERE created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
  AND name IN ('view_item', 'add_to_cart', 'begin_checkout', 'purchase')
GROUP BY name
ORDER BY FIELD(name, 'view_item', 'add_to_cart', 'begin_checkout', 'purchase');

-- Tỷ lệ chuyển đổi checkout = purchase ÷ begin_checkout (theo phiên)
SELECT ROUND(COUNT(DISTINCT CASE WHEN name = 'purchase' THEN session_id END)
           / NULLIF(COUNT(DISTINCT CASE WHEN name = 'begin_checkout' THEN session_id END), 0) * 100, 2) AS chuyen_doi_pct
FROM analytics_events
WHERE created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
  AND created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00');

-- K14 · AOV đơn có dùng "Thêm đủ nguyên liệu" so với không
SELECT dung_goi_y, COUNT(*) AS so_don, ROUND(AVG(total)) AS aov
FROM (
    SELECT o.id, o.total,
           EXISTS (SELECT 1 FROM analytics_events e
                    WHERE e.name = 'recipe_add' AND JSON_UNQUOTE(JSON_EXTRACT(e.props, '$.orderCode')) = o.code) AS dung_goi_y
    FROM orders o
    WHERE o.created_at >= CONVERT_TZ(:from, '+07:00', '+00:00')
      AND o.created_at <  CONVERT_TZ(:to,   '+07:00', '+00:00')
) t
GROUP BY dung_goi_y;

-- K16 · Tỷ lệ AI quay về quy tắc
SELECT DATE(CONVERT_TZ(created_at, '+00:00', '+07:00')) AS ngay,
       COUNT(*) AS luot_hoi,
       ROUND(SUM(answer_source = 'RULE_FALLBACK') / COUNT(*) * 100, 1) AS fallback_pct
FROM ai_logs
GROUP BY ngay ORDER BY ngay DESC LIMIT 14;
