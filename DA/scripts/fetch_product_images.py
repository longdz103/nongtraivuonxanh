"""
fetch_product_images.py — Tìm ảnh thật cho từng sản phẩm trên Wikimedia Commons (giấy phép tự do).

    python DA/scripts/fetch_product_images.py            # chỉ tìm cho sản phẩm chưa có ảnh
    python DA/scripts/fetch_product_images.py --refresh  # tìm lại tất cả

Đọc DA/data/seed/products.json (trường imageQuery, baseKey), mỗi mặt hàng gốc tìm một lần rồi chia ảnh khác nhau
cho các biến thể. Ghi DA/data/product_images.json: {key: {url, page, artist, license}}. Ảnh dùng bản thu nhỏ 500px
của Commons (CDN upload.wikimedia.org) — không lưu vào repo. Sau đó chạy lại build_seed.py để gắn ảnh.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SEED = ROOT / "DA" / "data" / "seed" / "products.json"
OUT = ROOT / "DA" / "data" / "product_images.json"
API = "https://commons.wikimedia.org/w/api.php"
UA = "VuonXanhCatalog/1.0 (https://nongtrai-self.vercel.app; hotro@vuonxanh.vn)"
OK_LICENSE = re.compile(r"^(cc0|public domain|pd|cc by(-sa)? ?\d|cc-by(-sa)?-\d|attribution)", re.I)
FOOD_CAT = re.compile(
    r"\bfoods?\b|fruits?\b|vegetables?\b|cuisine|\bdish|spices?\b|\bherbs?\b|mushrooms?\b|fungi|ingredient|produce|edible|cooking|"
    r"market|condiment|sauces?\b|grains?\b|cereal|legume|\bnuts?\b|seeds?\b|noodle|tofu|eggs?\b|dried|snack|dessert|meal|groceries",
    re.I,
)
BAD_ANY = re.compile(
    r"\bwoman|\bman\b|\bmen\b|girl|\bboy|people|person|portrait|actress|actor|singer|model\b|dress|fashion|wedding|festival|parade|"
    r"street|river|lake|landscape|mountain|beach|carpet|\bcar\b|\btrain\b|\bbus\b|building|church|temple|pagoda|stadium|\bteam\b|football|"
    r"concert|logo|poster|cartoon|anime|\btoy|lego|tattoo|painting|drawing|illustration|engraving|herbarium|specimen|insect|bird|"
    r"butterfly|moth\b|caterpillar|larva|beetle|\bant\b|spider|snake|frog|\bfish\b|\bdog\b|\bcat\b|horse|\bcow\b|\bpig\b|chicken\b|agent|propaganda|"
    r"helicopter|military|\bwar\b|army|weapon|\bband\b|rock in|music|album|\bdrum|guitar|\bstage\b|politic|protest|vehicle|\bship\b|"
    r"aircraft|\bpork|\bbeef|\bmeat\b|bacon|sausage|\bham\b|shrimp|prawn|seafood|squid|\bcrab|steak|\blamb\b|\bduck\b",
    re.I,
)
BAD_TITLE = re.compile(
    r"map|logo|diagram|drawing|illustration|painting|stamp|chart|icon|symbol|flag|coat of arms|plate \d|herbarium|"
    r"botanical|engraving|lithograph|\.svg|\.gif|\.tif|book|page|text|label|poster|advert|museum|sculpture",
    re.I,
)


def api(params: dict) -> dict:
    q = urllib.parse.urlencode({**params, "format": "json", "formatversion": 2})
    req = urllib.request.Request(f"{API}?{q}", headers={"User-Agent": UA})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode())
        except Exception:  # noqa: BLE001 — mạng chập chờn: thử lại
            time.sleep(2 + attempt * 3)
    return {}


def strip_tags(s: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


STOP = {"fresh", "the", "and", "with", "dried", "vietnamese", "red", "green", "yellow", "white", "black", "purple", "brown", "golden", "large",
        "small", "baby", "mini", "food", "fruit", "fruits", "vegetable", "vegetables", "leaf", "herb", "market", "sprouts", "mushroom", "sweet",
        "young", "whole", "sliced", "cut", "mixed", "king", "asian"}


def main_noun(query: str) -> str:
    words = [w for w in re.findall(r"[a-z]{3,}", query.lower()) if w not in STOP]
    return words[-1] if words else query.split()[-1].lower()


def search(query: str, n: int, noun: str | None = None, loose: bool = False) -> list[dict]:
    """Ảnh chụp (jpg/png) phù hợp, giấy phép tự do; xếp theo điểm khớp (danh mục thực phẩm + tên file chứa từ khoá)."""
    data = api({
        "action": "query", "generator": "search", "gsrnamespace": 6, "gsrlimit": 40,
        "gsrsearch": f"{query} filetype:bitmap -map -logo -drawing",
        "prop": "imageinfo", "iiprop": "url|size|extmetadata|mime", "iiurlwidth": 500, "iiextmetadatafilter": "LicenseShortName|Artist|Categories|ImageDescription",
    })
    pages = sorted(data.get("query", {}).get("pages", []), key=lambda p: p.get("index", 999))
    out = []
    for pg in pages:
        title = pg.get("title", "")
        info = (pg.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        lic = strip_tags(meta.get("LicenseShortName", {}).get("value", ""))
        cats = strip_tags(meta.get("Categories", {}).get("value", ""))
        desc = strip_tags(meta.get("ImageDescription", {}).get("value", ""))[:300]
        if BAD_TITLE.search(title) or info.get("mime") not in ("image/jpeg", "image/png", "image/webp"):
            continue
        if BAD_ANY.search(f"{title} {cats} {desc}"):
            continue
        stem = (noun or main_noun(query))[:-1] if len(noun or main_noun(query)) > 4 else (noun or main_noun(query))
        tl = title.lower().replace("_", " ")
        if loose:  # vòng bù: tên file chứa BẤT KỲ từ khoá chính nào (kể cả tên khoa học: sauropus, centella…)
            words = [w[:-1] if len(w) > 4 else w for w in re.findall(r"[a-z]{4,}", query.lower()) if w not in STOP]
            if not any(w in tl or w in cats.lower() for w in words):
                continue
        elif stem not in tl:  # tên file phải chứa danh từ chính (orange, pepper, watercress…)
            continue
        score = 3 + (2 if FOOD_CAT.search(cats) else 0) + (1 if stem in cats.lower() else 0)
        if score < 3:
            continue
        if not OK_LICENSE.search(lic):
            continue
        w, h = info.get("width", 0), info.get("height", 0)
        if w < 400 or h < 300 or w / max(h, 1) > 2.2 or h / max(w, 1) > 1.6:
            continue
        out.append({
            "score": score,
            "url": info.get("thumburl") or info.get("url"),
            "page": info.get("descriptionurl"),
            "artist": strip_tags(meta.get("Artist", {}).get("value", ""))[:120] or "Wikimedia Commons",
            "license": lic,
        })
    out.sort(key=lambda c: -c["score"])
    return out


HINT = {"cu": "vegetable", "qua-rau": "vegetable", "rau-an-la": "leaf vegetable", "rau-thom": "herb", "rau-mam": "sprouts",
                 "trong-nuoc": "fruit", "nhap-khau": "fruit", "nam-tuoi": "mushroom", "nam-kho": "mushroom", "so-che": "vegetable"}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true")
    args = ap.parse_args()
    products = json.loads(SEED.read_text(encoding="utf-8"))
    cat_slug = {c["id"]: c["slug"] for c in json.loads((SEED.parent / "categories.json").read_text(encoding="utf-8"))}
    done = {} if args.refresh or not OUT.exists() else json.loads(OUT.read_text(encoding="utf-8"))
    used = {v["url"] for v in done.values()}
    groups: dict[str, list[dict]] = {}
    for p in products:
        local = bool(p.get("imageUrls")) and p["imageUrls"][0].startswith("/images/")
        if p["key"] in done or (local and p["key"] == p.get("baseKey")):
            continue  # đã có ảnh (ảnh cũ trong FE/public/images giữ cho mã gốc)
        groups.setdefault(p.get("baseKey") or p["key"], []).append(p | {"cat": cat_slug.get(p["categoryId"], "")})
    print(f"{sum(len(v) for v in groups.values())} sản phẩm cần ảnh, {len(groups)} lần tìm")
    for n, (base, items) in enumerate(groups.items(), start=1):
        query = items[0].get("imageQuery") or items[0]["name"]
        hint = HINT.get(items[0].get("cat", ""), "food")
        if hint not in query:
            query = f"{query} {hint}"
        raw = items[0].get("imageQuery") or items[0]["name"]
        noun = main_noun(raw)
        found = [c for c in search(query, len(items), noun) if c["url"] not in used]
        for extra in (raw, f"{noun} {hint}", f"{raw} market"):
            if len(found) >= len(items):
                break
            urls = {c["url"] for c in found}
            found += [c for c in search(extra, len(items), noun) if c["url"] not in used and c["url"] not in urls]
        for extra in (raw, query):  # vòng bù nới lỏng khi vẫn chưa có ảnh nào
            if found:
                break
            found = [c for c in search(extra, len(items), noun, loose=True) if c["url"] not in used]
        for p, c in zip(items, found):
            done[p["key"]] = {k: v for k, v in c.items() if k != "score"}
            used.add(c["url"])
        # thiếu ảnh khớp → dùng lại ảnh ĐÚNG của biến thể cùng mặt hàng (thà trùng còn hơn sai)
        same = [done[p["key"]] for p in items if p["key"] in done]
        for i, p in enumerate(items):
            if p["key"] not in done and same:
                done[p["key"]] = same[i % len(same)]
        miss = len([p for p in items if p["key"] not in done])
        print(f"[{n}/{len(groups)}] {base}: {min(len(items), len(found))}/{len(items)}" + (f" (thiếu {miss})" if miss else ""))
        if n % 20 == 0:
            OUT.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
        time.sleep(0.3)
    OUT.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"xong: {len(done)} ảnh → {OUT}")


if __name__ == "__main__":
    main()
