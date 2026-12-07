"""Catalog công khai chạy thật trên dữ liệu mẫu (~1000 SKU + 50 set)."""

P = "/api/v1"


def test_categories_tree_vegetarian_no_duplicate(sapi):
    r = sapi.get(f"{P}/categories")
    assert r.status_code == 200
    roots = r.json()
    names = [c["name"] for c in roots]
    assert names == ["Rau", "Củ quả", "Nấm", "Trái cây", "Sản phẩm nông nghiệp", "Đồ ăn chế biến sẵn", "Gạo, ngũ cốc & bún khô",
                     "Set đồ ăn trend", "Set lẩu", "Gia vị & nước chấm chay"]
    assert not any(c["name"] == root["name"] for root in roots for c in root["children"])


def test_products_list_paginated_with_stock(sapi):
    r = sapi.get(f"{P}/products", params={"pageSize": 24})
    assert r.status_code == 200
    b = r.json()
    assert b["total"] >= 1000 and len(b["items"]) == 24
    it = b["items"][0]
    assert {"stockStatus", "imageUrl", "soldCount", "recipeHints"} <= set(it) and "avgCost" not in it


def test_products_filter_category_and_unaccented_search(sapi):
    cats = sapi.get(f"{P}/categories").json()
    rau = next(c for c in cats if c["slug"] == "rau-la")
    child_ids = {c["id"] for c in rau["children"]} | {rau["id"]}
    items = sapi.get(f"{P}/products", params={"category": "rau-la", "pageSize": 100}).json()["items"]
    assert items and all(p["categoryId"] in child_ids for p in items)
    found = sapi.get(f"{P}/products", params={"q": "ca rot"}).json()["items"]
    assert any(p["name"].startswith("Cà rốt") for p in found)


def test_products_sort_price_asc(sapi):
    items = sapi.get(f"{P}/products", params={"sort": "price_asc", "pageSize": 50, "inStock": "true"}).json()["items"]
    prices = [p["price"] for p in items]
    assert prices == sorted(prices)


def test_product_detail_and_set_bundle(sapi):
    p = sapi.get(f"{P}/products/cai-ngot")
    assert p.status_code == 200 and p.json()["name"] == "Cải ngọt"
    trend = sapi.get(f"{P}/products", params={"category": "set-trend", "pageSize": 100}).json()
    lau = sapi.get(f"{P}/products", params={"category": "set-lau", "pageSize": 100}).json()
    assert trend["total"] + lau["total"] == 50
    sets = trend
    d = sapi.get(f"{P}/products/{sets['items'][0]['slug']}").json()
    assert d["isBundle"] and len(d["bundleItems"]) >= 2
    assert sapi.get(f"{P}/products/khong-co").status_code == 404


def test_related_reviews_suggest_storefront_flash(sapi):
    assert isinstance(sapi.get(f"{P}/products/ca-chua-da-lat/related").json(), list)
    rv = sapi.get(f"{P}/products/ca-chua-da-lat/reviews").json()
    assert {"items", "total"} <= set(rv)
    s = sapi.get(f"{P}/search/suggest", params={"q": "nam"}).json()
    assert s["products"] and "recipes" in s
    sf = sapi.get(f"{P}/storefront/today").json()
    assert sf["newArrivals"] > 0 and "headline" in sf
    fl = sapi.get(f"{P}/flash-sales/current")
    assert fl.status_code == 200 and isinstance(fl.json(), list)
