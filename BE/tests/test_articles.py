from datetime import datetime

from app.models.catalog import Category, Product, Supplier
from app.models.content import Article
from app.models.marketing import Recipe


def _seed(db):
    cat = Category(slug="rau-la", name="Rau lá", sort_order=1, track_expiry=True, tax_category="NONG_SAN_TUOI", status="ACTIVE")
    sup = Supplier(code="NCC1", name="Nhà vườn A", status="ACTIVE")
    db.add_all([cat, sup])
    db.flush()
    p = Product(
        sku="CAI-1",
        slug="cai-ngot",
        name="Cải ngọt",
        category_id=cat.id,
        supplier_id=sup.id,
        pack_size=500,
        pack_unit="g",
        sell_unit="bó",
        pack_label="bó 500 g",
        base_unit="g",
        base_per_pack=500,
        price=18000,
        tax_category="NONG_SAN_TUOI",
        status="ACTIVE",
        image_url="/images/product/cai-ngot.webp",
    )
    r = Recipe(slug="canh-cai", name="Canh cải", dish_type="canh", cook_minutes=15, difficulty="Dễ", steps=[], status="PUBLISHED")
    db.add_all([p, r])
    db.flush()

    def art(slug, title, category, published, status="PUBLISHED", **kw):
        base = {"excerpt": "Tóm tắt", "body_md": "Nội dung", "cover_url": None, "product_ids": [], "recipe_ids": []}
        return Article(slug=slug, title=title, category=category, published_at=published, status=status, **(base | kw))

    rows = [
        art(
            "rau-xanh-moi-ngay",
            "Rau xanh mỗi ngày",
            "dinh-duong",
            datetime(2026, 10, 1),
            body_md="## A\nNội dung",
            cover_url="/images/article/rau-xanh-moi-ngay.webp",
            product_ids=[p.id],
            recipe_ids=[r.id],
        ),
        art("chon-ca-chua", "Chọn cà chua ngon", "meo-chon-bao-quan", datetime(2026, 10, 5)),
        art("ban-nhap", "Bản nháp", "an-theo-mua", datetime(2026, 10, 9), status="DRAFT"),
    ]
    db.add_all(rows)
    db.commit()
    return p, r


def test_list_only_published_newest_first(api, db):
    _seed(db)
    r = api.get("/api/v1/content/articles")
    assert r.status_code == 200
    b = r.json()
    assert [a["slug"] for a in b["items"]] == ["chon-ca-chua", "rau-xanh-moi-ngay"]
    assert b["total"] == 2 and b["page"] == 1
    assert set(b["items"][0]) >= {"slug", "title", "category", "excerpt", "coverUrl", "publishedAt"}
    assert "bodyMd" not in b["items"][0]


def test_filter_category(api, db):
    _seed(db)
    b = api.get("/api/v1/content/articles", params={"category": "dinh-duong"}).json()
    assert [a["slug"] for a in b["items"]] == ["rau-xanh-moi-ngay"]


def test_pagination(api, db):
    _seed(db)
    b = api.get("/api/v1/content/articles", params={"page": 2, "pageSize": 1}).json()
    assert [a["slug"] for a in b["items"]] == ["rau-xanh-moi-ngay"] and b["pageSize"] == 1


def test_detail_includes_related(api, db):
    p, rc = _seed(db)
    b = api.get("/api/v1/content/articles/rau-xanh-moi-ngay").json()
    assert b["bodyMd"].startswith("## A")
    prod = b["products"][0]  # sản phẩm trả đủ trường như catalog (giá, tồn, flash…)
    assert len(b["products"]) == 1
    assert {k: prod[k] for k in ("id", "slug", "name", "imageUrl")} == {
        "id": p.id,
        "slug": "cai-ngot",
        "name": "Cải ngọt",
        "imageUrl": "/images/product/cai-ngot.webp",
    }
    assert {"price", "stockStatus"} <= set(prod)
    assert b["recipes"] == [{"id": rc.id, "slug": "canh-cai", "name": "Canh cải", "imageUrl": None}]


def test_detail_404_for_draft_and_unknown(api, db):
    _seed(db)
    for slug in ("ban-nhap", "khong-co"):
        r = api.get(f"/api/v1/content/articles/{slug}")
        assert r.status_code == 404 and r.json()["code"] == "NOT_FOUND"
