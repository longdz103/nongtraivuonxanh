"""
Trích các bảng có mã ổn định trong tài liệu định hướng (BA/tai-lieu/dinh-huong-v0.12.md) ra file làm việc:

    BA/yeu-cau/functional-requirements.md   FR-xx  (chương 4)
    BA/quy-tac/business-rules.md            BRxx, BR-XXX-nn
    BA/quyet-dinh/decision-log.md           DEC-nn (chương 17)
    BA/yeu-cau/nfr.md                       NFR-xx (phụ lục C3)
    QA/test-cases/test-cases.csv            TC-XXX-nn (toàn tài liệu) + cột tự động hóa

    python BA/scripts/extract_from_spec.py

Chỉ dùng thư viện chuẩn. Chạy lại mỗi khi tài liệu định hướng đổi phiên bản; file sinh ra ghi rõ "không sửa tay"
(trừ các cột Trạng thái/Kết quả trong CSV — script giữ lại giá trị cũ nếu đã có).
"""
from __future__ import annotations

import csv
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = ROOT / "BA" / "tai-lieu" / "dinh-huong-v0.12.md"
E2E = ROOT / "Test" / "e2e"
FE_TESTS = ROOT / "FE" / "tests"
BE_TESTS = ROOT / "BE" / "tests"

ID_PATTERNS = {
    "FR": re.compile(r"^FR-\d+$"),
    "BR": re.compile(r"^BR(-[A-Z]+)?-?\d+$"),
    "DEC": re.compile(r"^DEC-\d+$"),
    "NFR": re.compile(r"^NFR-[A-Z]*-?\d+$"),
    "TC": re.compile(r"^TC-[A-Z]+-\d+$"),
    "KPI": re.compile(r"^KPI-\d+$"),
}


def clean(cell: str) -> str:
    cell = re.sub(r"\*\*(.+?)\*\*", r"\1", cell.strip())
    cell = cell.replace("\\<", "<").replace("\\>", ">").replace("\\_", "_")
    return re.sub(r"\s+", " ", cell)


def parse_tables(md: str):
    """Sinh (heading, header_cells, row_cells) cho mọi dòng bảng."""
    heading = ""
    header: list[str] | None = None
    prev_was_table = False
    for line in md.splitlines():
        if line.startswith("#"):
            heading = line.lstrip("#").strip()
        if line.startswith("|"):
            cells = [clean(c) for c in line.strip().strip("|").split("|")]
            if not prev_was_table:
                header = cells
            elif set("".join(cells)) <= set("-: "):
                pass
            else:
                yield heading, header or [], cells
            prev_was_table = True
        else:
            prev_was_table = False
            header = None if line.strip() else header


def collect(md: str) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = defaultdict(list)
    seen: set[str] = set()
    for heading, header, cells in parse_tables(md):
        first = cells[0] if cells else ""
        for kind, pat in ID_PATTERNS.items():
            if pat.match(first) and first not in seen:
                seen.add(first)
                out[kind].append({"id": first, "section": heading, "header": header, "cells": cells})
    return out


def md_table(rows: list[dict], title: str, intro: str) -> str:
    lines = [f"# {title}", "", "> Sinh tự động bởi `BA/scripts/extract_from_spec.py` từ tài liệu định hướng v0.12 — không sửa tay.", "", intro, ""]
    by_section: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_section[r["section"]].append(r)
    for section, items in by_section.items():
        lines += [f"## {section}", ""]
        header = items[0]["header"] or ["Mã", "Nội dung"]
        lines.append("| " + " | ".join(header) + " |")
        lines.append("|" + "---|" * len(header))
        for it in items:
            cells = (it["cells"] + [""] * len(header))[: len(header)]
            lines.append("| " + " | ".join(c.replace("|", "\\|") for c in cells) + " |")
        lines.append("")
    lines.append(f"_Tổng: {len(rows)} mục._")
    return "\n".join(lines) + "\n"


def automated_index() -> dict[str, list[str]]:
    """Tìm mã TC được nhắc trong code test → cột 'Tự động hóa'."""
    idx: dict[str, list[str]] = defaultdict(list)
    for folder in (E2E, FE_TESTS, BE_TESTS):
        if not folder.exists():
            continue
        for f in sorted(folder.rglob("*")):
            if f.suffix not in (".ts", ".py") or "node_modules" in f.parts:
                continue
            for tc in sorted(set(re.findall(r"TC-[A-Z]+-\d+", f.read_text(encoding="utf-8")))):
                idx[tc].append(str(f.relative_to(ROOT)).replace("\\", "/"))
    return idx


def layer_for(tc: str) -> str:
    mod = tc.split("-")[1]
    return {
        "UI": "E2E/visual", "RWD": "E2E/visual", "TYPO": "E2E/visual", "NAV": "E2E",
        "PAY": "API + E2E", "INV": "API/unit", "FIN": "API/unit", "TAX": "API/unit", "BILL": "API + E2E",
        "AUTH": "API", "PERF": "Load (k6)", "SEC": "API/security", "AI": "API + E2E", "REC": "API + E2E",
    }.get(mod, "E2E")


def write_csv(tcs: list[dict], path: Path) -> None:
    old: dict[str, dict] = {}
    if path.exists():
        with path.open(encoding="utf-8-sig", newline="") as fh:
            old = {r["ID"]: r for r in csv.DictReader(fh)}
    auto = automated_index()
    cols = ["ID", "Module", "Tên / tình huống", "Dữ liệu / điều kiện", "Kết quả mong đợi", "Mục tài liệu", "Tầng kiểm thử", "Tự động hóa", "Ưu tiên", "Trạng thái", "Kết quả", "Ghi chú"]
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as fh:  # BOM → mở bằng Excel không lỗi dấu
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        for t in tcs:
            c = t["cells"] + ["", "", "", ""]
            prev = old.get(t["id"], {})
            files = auto.get(t["id"], [])
            prio = "P1" if t["id"].split("-")[1] in {"ORD", "PAY", "INV", "FIN", "AUTH", "CO", "BILL", "SEC"} else "P2"
            w.writerow({
                "ID": t["id"], "Module": t["id"].split("-")[1], "Tên / tình huống": c[1], "Dữ liệu / điều kiện": c[2] if len(t["cells"]) > 3 else "",
                "Kết quả mong đợi": c[3] if len(t["cells"]) > 3 else c[2], "Mục tài liệu": t["section"], "Tầng kiểm thử": layer_for(t["id"]),
                "Tự động hóa": "; ".join(files), "Ưu tiên": prev.get("Ưu tiên") or prio,
                "Trạng thái": prev.get("Trạng thái") or ("Automated" if files else "Not run"), "Kết quả": prev.get("Kết quả", ""), "Ghi chú": prev.get("Ghi chú", ""),
            })


def main() -> None:
    md = SPEC.read_text(encoding="utf-8")
    data = collect(md)
    targets = [
        ("FR", ROOT / "BA" / "yeu-cau" / "functional-requirements.md", "Yêu cầu chức năng (FR)", "Mỗi FR liên kết tới user story (`BA/yeu-cau/user-stories.md`) và test case (`QA/test-cases/test-cases.csv`) qua ma trận truy vết `QA/traceability-matrix.md`."),
        ("BR", ROOT / "BA" / "quy-tac" / "business-rules.md", "Quy tắc nghiệp vụ (BR)", "BE hiện thực ở `BE/app/services/*`; FE mock hiện thực tương đương ở `FE/src/services/mock/logic/*` để demo trước."),
        ("DEC", ROOT / "BA" / "quyet-dinh" / "decision-log.md", "Nhật ký quyết định (DEC)", "Cập nhật cột trạng thái tại tài liệu gốc rồi chạy lại script."),
        ("NFR", ROOT / "BA" / "yeu-cau" / "nfr.md", "Yêu cầu phi chức năng (NFR)", "Mỗi NFR phải đo được; cách đo nằm ở `QA/test-plan.md` mục 5."),
    ]
    for kind, path, title, intro in targets:
        if data.get(kind):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(md_table(data[kind], title, intro), encoding="utf-8")
            print(f"{kind:4} {len(data[kind]):3} → {path.relative_to(ROOT)}")
    write_csv(data["TC"], ROOT / "QA" / "test-cases" / "test-cases.csv")
    print(f"TC   {len(data['TC']):3} → QA/test-cases/test-cases.csv")


if __name__ == "__main__":
    main()
