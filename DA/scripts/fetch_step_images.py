"""
fetch_step_images.py — Kho ảnh minh hoạ thao tác nấu ăn (rửa rau, thái, phi tỏi, xào, luộc…) cho các bước công thức.

    python DA/scripts/fetch_step_images.py

Mỗi thao tác trong DA/scripts/recipe_steps.py → ACTIONS lấy tối đa 6 ảnh Wikimedia Commons (giấy phép tự do).
Ghi DA/data/step_images.json: {thao_tác: [{url, page, artist, license}]}. build_seed.py gán ảnh xoay vòng cho từng bước.
"""

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fetch_product_images as f  # noqa: E402
from recipe_steps import ACTION_ALTS, ACTIONS  # noqa: E402

OUT = Path(__file__).resolve().parents[1] / "data" / "step_images.json"


def main() -> None:
    out: dict[str, list[dict]] = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    for action, query in ACTIONS.items():
        found = f.search(query, 6, loose=True)
        for alt in ACTION_ALTS.get(action, []):
            if len(found) >= 4:
                break
            urls = {c["url"] for c in found}
            found += [c for c in f.search(alt, 6, loose=True) if c["url"] not in urls]
        new = [{k: v for k, v in c.items() if k != "score"} for c in found[:6]]
        if len(new) >= len(out.get(action, [])):  # mạng chập chờn có thể trả rỗng → giữ kết quả cũ tốt hơn
            out[action] = new
        print(f"{action}: {len(out[action])}")
        time.sleep(0.3)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print("xong →", OUT)


if __name__ == "__main__":
    main()
