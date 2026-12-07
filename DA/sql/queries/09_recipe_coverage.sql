-- K15 · Độ phủ công thức: sản phẩm tươi có ≥ 2 công thức đang đăng ÷ tổng sản phẩm tươi (mục 25.7)
WITH tuoi AS (
    SELECT p.id, p.name FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE p.status = 'ACTIVE' AND c.track_expiry = TRUE
), phu AS (
    SELECT ri.product_id, COUNT(DISTINCT ri.recipe_id) AS so_cong_thuc
    FROM recipe_ingredients ri JOIN recipes r ON r.id = ri.recipe_id AND r.status = 'PUBLISHED'
    GROUP BY ri.product_id
)
SELECT COUNT(*) AS san_pham_tuoi,
       SUM(COALESCE(phu.so_cong_thuc, 0) >= 2) AS du_2_cong_thuc,
       ROUND(SUM(COALESCE(phu.so_cong_thuc, 0) >= 2) / COUNT(*) * 100, 1) AS do_phu_pct
FROM tuoi LEFT JOIN phu ON phu.product_id = tuoi.id;

-- Danh sách sản phẩm tươi còn thiếu công thức (để BA soạn thêm)
SELECT tuoi.id, tuoi.name, COALESCE(phu.so_cong_thuc, 0) AS so_cong_thuc
FROM (SELECT p.id, p.name FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'ACTIVE' AND c.track_expiry = TRUE) tuoi
LEFT JOIN (SELECT product_id, COUNT(DISTINCT recipe_id) AS so_cong_thuc FROM recipe_ingredients GROUP BY product_id) phu
       ON phu.product_id = tuoi.id
WHERE COALESCE(phu.so_cong_thuc, 0) < 2
ORDER BY so_cong_thuc, tuoi.name;

-- Công thức có nguyên liệu chính chưa có hàng (product_id NULL hoặc ngừng bán)
SELECT r.slug, ri.display_name
FROM recipes r JOIN recipe_ingredients ri ON ri.recipe_id = r.id
LEFT JOIN products p ON p.id = ri.product_id
WHERE ri.role = 'MAIN' AND ri.is_pantry = FALSE AND (p.id IS NULL OR p.status <> 'ACTIVE');
