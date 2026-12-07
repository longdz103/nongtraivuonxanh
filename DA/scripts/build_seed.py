"""
build_seed.py — Sinh bộ dữ liệu mẫu (mục 30.3 tài liệu định hướng) cho demo và kiểm thử.

Chạy:  python DA/scripts/build_seed.py            (profile mặc định nong-san)
       python DA/scripts/build_seed.py --profile=sieu-thi   (khung dự phòng khi đổi đề, mục 18.7)

Đầu ra: DA/data/seed/*.json — nguồn dữ liệu CHUẨN của nhóm.
  - FE dùng cho mock API:      cd FE && npm run sync-seed
  - BE dùng cho script seed:   python -m app.seed --reset   (BE đọc cùng thư mục JSON)

Chỉ dùng thư viện chuẩn của Python (không cần Faker) để ai cũng chạy được.
Dữ liệu cố định (random.seed) => mọi máy sinh ra giống hệt nhau, QA dùng làm expected result.
Mọi tiền tệ là số nguyên VND (BR-FIN-01).
"""
from __future__ import annotations

import argparse
import colorsys
import hashlib
import json
import math
import random
import re
import unicodedata
from datetime import datetime, timedelta, timezone
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "DA" / "data" / "seed"
CONTENT_DIR = ROOT / "BA" / "noi-dung"
TZ = timezone(timedelta(hours=7))
ANCHOR = datetime(2026, 10, 18, 7, 0, tzinfo=TZ)  # "hôm nay" của bộ dữ liệu
random.seed(14)  # Nhóm 14


def slugify(s: str) -> str:
    s = s.replace("đ", "d").replace("Đ", "D")
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def iso(d: datetime) -> str:
    return d.isoformat(timespec="seconds")


def r100(x: float) -> int:
    """Làm tròn tới 100 đồng (half-up)."""
    return int(math.floor(x / 100 + 0.5) * 100)


# --------------------------------------------------------------------------------------------
# 1. Danh mục 2 cấp (mục 18.2) — admin sửa được, code không chứa tên quầy
# --------------------------------------------------------------------------------------------
from catalog_data import CATEGORIES, SETS, SUPPLIERS, expand  # noqa: E402
from recipe_steps import S as RECIPE_STEPS  # noqa: E402

# --------------------------------------------------------------------------------------------
# 2. Sản phẩm đóng gói định lượng (DEC-19). Đơn vị cơ sở dùng để quy đổi công thức (mục 25.3)
# key, name, sub, category, supplier, pack_size, pack_unit, sell_unit, price, tone,
# base_unit, base_per_pack, shelf (số ngày dùng tốt), origin, certs, storage
# --------------------------------------------------------------------------------------------
STORE_FRESH = "Ngăn mát 2–6 °C, dùng sớm"
STORE_DRY = "Nơi khô ráo, thoáng mát, tránh nắng"
# Mô tả + màu gốc của 75 mã cũ (giữ nguyên khi sinh danh mục mới)
P = [
    # --- Rau lá, rau thơm
    ("cai-ngot", "Cải ngọt VietGAP", "Bó buộc lạt, đã nhặt lá úa", "rau-la", "S2", 500, "g", "bó", 18000, "#4fae34", "g", 500, 3, "Gia Lâm, Hà Nội", ["VietGAP (demo)"], STORE_FRESH),
    ("rau-muong", "Rau muống", "Cắt ngọn, đã nhặt", "rau-la", "S2", 400, "g", "bó", 15000, "#78c447", "g", 400, 2, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("xa-lach", "Xà lách lolo xanh", "Thủy canh, rửa nhẹ trước khi ăn", "rau-la", "S1", 300, "g", "túi", 22000, "#9bd35a", "g", 300, 3, "Lâm Đồng", ["VietGAP (demo)"], STORE_FRESH),
    ("hanh-la", "Hành lá", "Bó nhỏ, cả rễ", "rau-la", "S2", 100, "g", "bó", 6000, "#5fb548", "g", 100, 4, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("ngo-ri", "Ngò rí (rau mùi)", "Bó nhỏ", "rau-la", "S2", 50, "g", "bó", 5000, "#6cbf4e", "g", 50, 3, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("cai-bo-xoi", "Cải bó xôi", "Lá dày, ít xơ", "rau-la", "S1", 300, "g", "túi", 25000, "#2f8f3a", "g", 300, 3, "Lâm Đồng", ["VietGAP (demo)"], STORE_FRESH),
    ("rau-den", "Rau dền đỏ", "Bó, đã nhặt", "rau-la", "S2", 400, "g", "bó", 14000, "#b0335a", "g", 400, 2, "Đông Anh, Hà Nội", [], STORE_FRESH),
    ("mong-toi", "Mồng tơi", "Bó, ngọn non", "rau-la", "S2", 400, "g", "bó", 14000, "#3e9a3f", "g", 400, 2, "Đông Anh, Hà Nội", [], STORE_FRESH),
    ("hung-que", "Húng quế", "Bó nhỏ", "rau-la", "S2", 50, "g", "bó", 5000, "#2d7d3e", "g", 50, 3, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("rau-om", "Ngò om (rau om)", "Bó nhỏ, nấu canh chua", "rau-la", "S2", 50, "g", "bó", 5000, "#4a9e47", "g", 50, 3, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("gia-do", "Giá đỗ", "Túi, không dùng chất kích thích", "rau-la", "S2", 300, "g", "túi", 8000, "#efe6b8", "g", 300, 1, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("thi-la", "Thì là", "Bó nhỏ", "rau-la", "S2", 50, "g", "bó", 6000, "#7cbf5a", "g", 50, 3, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("cai-thao", "Cải thảo", "Cây ~1 kg", "rau-la", "S1", 1000, "g", "cây", 22000, "#d7e8a4", "g", 1000, 5, "Lâm Đồng", [], STORE_FRESH),
    ("bap-cai", "Bắp cải", "Bắp ~1 kg, cuốn chặt", "rau-la", "S1", 1000, "g", "bắp", 20000, "#b9dd8a", "g", 1000, 7, "Lâm Đồng", ["VietGAP (demo)"], STORE_FRESH),
    ("sa", "Sả cây", "Bó 200 g", "rau-la", "S2", 200, "g", "bó", 6000, "#c5d77a", "g", 200, 7, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    # --- Củ quả
    ("ca-chua", "Cà chua Đà Lạt", "Chín đều, vỏ căng", "cu-qua", "S1", 1, "kg", "túi", 25000, "#e9432a", "g", 1000, 5, "Lâm Đồng", ["VietGAP (demo)"], STORE_FRESH),
    ("ca-chua-bi", "Cà chua bi", "Chín cây, hộp giấy", "cu-qua", "S1", 500, "g", "hộp", 32000, "#ec4527", "g", 500, 5, "Lâm Đồng", [], STORE_FRESH),
    ("khoai-tay", "Khoai tây Đà Lạt", "Củ vừa, bở", "cu-qua", "S1", 1, "kg", "túi", 30000, "#d9b56b", "g", 1000, 14, "Lâm Đồng", [], STORE_DRY),
    ("ca-rot", "Cà rốt", "Củ thẳng, ngọt", "cu-qua", "S1", 500, "g", "túi", 15000, "#f2801f", "g", 500, 10, "Lâm Đồng", [], STORE_FRESH),
    ("bi-do", "Bí đỏ hồ lô", "Ruột đặc, bở", "cu-qua", "S2", 1200, "g", "quả", 28000, "#f2961a", "g", 1200, 20, "Đông Anh, Hà Nội", [], STORE_DRY),
    ("ot", "Ớt hiểm", "Túi nhỏ", "cu-qua", "S2", 100, "g", "túi", 8000, "#d61f1f", "g", 100, 7, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("hanh-tim", "Hành tím", "Củ khô, đều", "cu-qua", "S5", 300, "g", "túi", 18000, "#8e3d6b", "g", 300, 30, "Sóc Trăng", [], STORE_DRY),
    ("toi", "Tỏi Lý Sơn", "Tép nhỏ, thơm", "cu-qua", "S5", 200, "g", "túi", 30000, "#efe3d0", "g", 200, 60, "Quảng Ngãi", [], STORE_DRY),
    ("gung", "Gừng", "Củ già, cay", "cu-qua", "S5", 200, "g", "túi", 10000, "#d8b36a", "g", 200, 20, "Hưng Yên", [], STORE_DRY),
    ("dua-leo", "Dưa leo", "Giòn, ít hạt", "cu-qua", "S2", 500, "g", "túi", 15000, "#5aa843", "g", 500, 5, "Đông Anh, Hà Nội", [], STORE_FRESH),
    ("muop", "Mướp hương", "2 quả ~600 g", "cu-qua", "S2", 600, "g", "túi", 16000, "#88b84a", "g", 600, 4, "Đông Anh, Hà Nội", [], STORE_FRESH),
    ("bi-xanh", "Bí xanh", "Quả ~1 kg", "cu-qua", "S2", 1000, "g", "quả", 18000, "#6f9e52", "g", 1000, 14, "Đông Anh, Hà Nội", [], STORE_DRY),
    ("su-hao", "Su hào", "2 củ ~600 g", "cu-qua", "S1", 600, "g", "túi", 15000, "#a7cf7b", "g", 600, 10, "Lâm Đồng", [], STORE_FRESH),
    ("cu-cai", "Củ cải trắng", "Củ chắc, không xốp", "cu-qua", "S1", 1, "kg", "túi", 18000, "#f1efe6", "g", 1000, 10, "Lâm Đồng", [], STORE_FRESH),
    ("nam-rom", "Nấm rơm", "Hộp, búp chưa nở", "cu-qua", "S2", 200, "g", "hộp", 25000, "#8f7a64", "g", 200, 2, "Hưng Yên", [], STORE_FRESH),
    ("dau-cove", "Đậu cô-ve", "Quả non, giòn", "cu-qua", "S1", 300, "g", "túi", 15000, "#4f9a36", "g", 300, 4, "Lâm Đồng", [], STORE_FRESH),
    ("kho-qua", "Khổ qua (mướp đắng)", "Quả xanh, gai đều", "cu-qua", "S2", 500, "g", "túi", 18000, "#3f8a3a", "g", 500, 5, "Đông Anh, Hà Nội", [], STORE_FRESH),
    ("bap-ngot", "Bắp (ngô) ngọt", "3 trái", "cu-qua", "S2", 3, "trái", "túi", 20000, "#f4cf3a", "trái", 3, 3, "Đông Anh, Hà Nội", [], STORE_FRESH),
    # --- Sơ chế
    ("bo-canh-chua", "Bộ canh chua", "Thơm, cà chua, đậu bắp, giá, ngò om", "so-che", "S2", 250, "g", "khay", 18000, "#f0a21f", "g", 250, 1, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("bo-lau-rau", "Bộ lẩu rau", "Cải, nấm, ngô non, rau nhúng", "so-che", "S2", 800, "g", "khay", 45000, "#6db34a", "g", 800, 1, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("rau-cu-xao", "Rau củ xào thập cẩm", "Cắt sẵn, xào 5 phút", "so-che", "S2", 400, "g", "khay", 28000, "#e3893a", "g", 400, 1, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    ("bi-do-cat", "Bí đỏ cắt miếng", "Đã gọt vỏ", "so-che", "S2", 500, "g", "khay", 20000, "#f39a26", "g", 500, 1, "Gia Lâm, Hà Nội", [], STORE_FRESH),
    # --- Trái cây trong nước
    ("cam-sanh", "Cam sành", "Vỏ mỏng, mọng nước", "trong-nuoc", "S1", 1, "kg", "túi", 45000, "#ff9a12", "g", 1000, 10, "Vĩnh Long", [], STORE_FRESH),
    ("buoi", "Bưởi da xanh", "Quả ~1,5 kg", "trong-nuoc", "S1", 1500, "g", "quả", 70000, "#9bc53d", "g", 1500, 14, "Bến Tre", ["VietGAP (demo)"], STORE_DRY),
    ("xoai", "Xoài cát Hòa Lộc", "Chín vàng", "trong-nuoc", "S1", 1, "kg", "túi", 85000, "#ffc81f", "g", 1000, 4, "Tiền Giang", [], STORE_FRESH),
    ("chuoi", "Chuối già", "Nải ~1,2 kg", "trong-nuoc", "S2", 1200, "g", "nải", 30000, "#f5d63d", "g", 1200, 4, "Hưng Yên", [], STORE_DRY),
    ("thanh-long", "Thanh long ruột đỏ", "Quả to, tươi", "trong-nuoc", "S1", 1, "kg", "túi", 40000, "#e2307a", "g", 1000, 7, "Bình Thuận", [], STORE_FRESH),
    ("thom", "Thơm (dứa)", "Quả ~1 kg, đã gọt mắt", "trong-nuoc", "S1", 1000, "g", "quả", 20000, "#f1c232", "g", 1000, 4, "Tiền Giang", [], STORE_FRESH),
    ("chanh", "Chanh không hạt", "Túi 500 g", "trong-nuoc", "S1", 500, "g", "túi", 15000, "#9ccc3c", "g", 500, 14, "Long An", [], STORE_FRESH),
    ("dua-hau", "Dưa hấu", "Quả ~2,5 kg", "trong-nuoc", "S1", 2500, "g", "quả", 45000, "#ff5c38", "g", 2500, 7, "Long An", [], STORE_DRY),
    # --- Trái cây nhập khẩu
    ("tao", "Táo đỏ Mỹ", "Giòn ngọt", "nhap-khau", "S4", 1, "kg", "túi", 120000, "#c8102e", "g", 1000, 21, "Mỹ", [], STORE_FRESH),
    ("nho", "Nho xanh không hạt Úc", "Hộp 500 g", "nhap-khau", "S4", 500, "g", "hộp", 110000, "#a6c64c", "g", 500, 7, "Úc", [], STORE_FRESH),
    ("kiwi", "Kiwi vàng New Zealand", "Hộp 4 quả", "nhap-khau", "S4", 4, "quả", "hộp", 95000, "#c5a93a", "quả", 4, 14, "New Zealand", [], STORE_FRESH),
    ("le", "Lê Hàn Quốc", "2 quả ~1 kg", "nhap-khau", "S4", 2, "quả", "túi", 90000, "#e3c77a", "quả", 2, 21, "Hàn Quốc", [], STORE_FRESH),
    # --- Gạo, ngũ cốc
    ("gao-st25-5", "Gạo ST25", "Túi 5 kg, vụ mới", "gao-ngu-coc", "S3", 5, "kg", "túi", 180000, "#efe6cf", "g", 5000, 365, "Sóc Trăng", [], STORE_DRY),
    ("gao-st25-2", "Gạo ST25", "Túi 2 kg, vụ mới", "gao-ngu-coc", "S3", 2, "kg", "túi", 76000, "#f3ead3", "g", 2000, 365, "Sóc Trăng", [], STORE_DRY),
    ("nep", "Nếp cái hoa vàng", "Túi 2 kg", "gao-ngu-coc", "S3", 2, "kg", "túi", 84000, "#e3c45e", "g", 2000, 270, "Nam Định", [], STORE_DRY),
    ("yen-mach", "Yến mạch cán dẹt", "Túi 500 g", "gao-ngu-coc", "S4", 500, "g", "túi", 55000, "#d6c29a", "g", 500, 270, "Úc", [], STORE_DRY),
    ("gao-lut", "Gạo lứt đỏ", "Túi 2 kg", "gao-ngu-coc", "S3", 2, "kg", "túi", 70000, "#a0523d", "g", 2000, 270, "Sóc Trăng", [], STORE_DRY),
    # --- Hạt, đậu, đồ khô
    ("dau-xanh", "Đậu xanh cà vỏ", "Gói 500 g", "hat-dau-do-kho", "S5", 500, "g", "gói", 35000, "#d8c25a", "g", 500, 270, "Hưng Yên", [], STORE_DRY),
    ("nam-huong", "Nấm hương khô", "Gói 100 g", "hat-dau-do-kho", "S5", 100, "g", "gói", 45000, "#7a5236", "g", 100, 365, "Lào Cai", [], STORE_DRY),
    ("hat-dieu", "Hạt điều rang muối", "Hũ 250 g", "hat-dau-do-kho", "S5", 250, "g", "hũ", 95000, "#e2c08d", "g", 250, 180, "Bình Phước", [], STORE_DRY),
    ("dau-den", "Đậu đen xanh lòng", "Gói 500 g", "hat-dau-do-kho", "S5", 500, "g", "gói", 30000, "#2b2b35", "g", 500, 270, "Hưng Yên", [], STORE_DRY),
    ("mien", "Miến dong", "Gói 500 g", "hat-dau-do-kho", "S5", 500, "g", "gói", 40000, "#c9b9a0", "g", 500, 365, "Bắc Kạn", [], STORE_DRY),
    ("moc-nhi", "Mộc nhĩ (nấm mèo)", "Gói 100 g", "hat-dau-do-kho", "S5", 100, "g", "gói", 25000, "#3a2a24", "g", 100, 365, "Lào Cai", [], STORE_DRY),
    ("dau-phong", "Đậu phộng (lạc) nhân", "Gói 500 g", "hat-dau-do-kho", "S5", 500, "g", "gói", 35000, "#d79b6a", "g", 500, 180, "Nghệ An", [], STORE_DRY),
    # --- Gia vị, nước chấm
    ("nuoc-mam", "Nước mắm cốt", "Chai 500 ml, 35 độ đạm", "gia-vi", "S5", 500, "ml", "chai", 45000, "#a0522d", "ml", 500, 540, "Phú Quốc", [], STORE_DRY),
    ("dau-an", "Dầu ăn đậu nành", "Chai 1 lít", "gia-vi", "S5", 1000, "ml", "chai", 55000, "#f0c419", "ml", 1000, 540, "Việt Nam", [], STORE_DRY),
    ("tieu", "Tiêu đen hạt", "Hũ 100 g", "gia-vi", "S5", 100, "g", "hũ", 30000, "#3b3330", "g", 100, 540, "Đắk Lắk", [], STORE_DRY),
    ("muoi", "Muối biển", "Gói 500 g", "gia-vi", "S5", 500, "g", "gói", 12000, "#e8eef2", "g", 500, 720, "Ninh Thuận", [], STORE_DRY),
    ("duong", "Đường mía", "Gói 1 kg", "gia-vi", "S5", 1000, "g", "gói", 28000, "#f4ead2", "g", 1000, 720, "Việt Nam", [], STORE_DRY),
    ("xi-dau", "Xì dầu (nước tương)", "Chai 500 ml", "gia-vi", "S5", 500, "ml", "chai", 25000, "#5b2a1b", "ml", 500, 540, "Việt Nam", [], STORE_DRY),
    ("hat-nem", "Hạt nêm rau củ", "Gói 400 g", "gia-vi", "S5", 400, "g", "gói", 38000, "#e9b44c", "g", 400, 540, "Việt Nam", [], STORE_DRY),
    ("me", "Me chua vắt", "Hộp 200 g", "gia-vi", "S5", 200, "g", "hộp", 12000, "#7b4a2a", "g", 200, 180, "Tây Ninh", [], STORE_DRY),
    ("dau-hao", "Dầu hào", "Chai 350 ml", "gia-vi", "S5", 350, "ml", "chai", 32000, "#4a2c1d", "ml", 350, 540, "Việt Nam", [], STORE_DRY),
    # --- Trứng, đậu phụ
    ("trung-ga", "Trứng gà", "Vỉ 10 quả, gà ta (demo)", "trung-dau-phu", "S2", 10, "quả", "vỉ", 35000, "#f2c27a", "quả", 10, 14, "Ba Vì, Hà Nội", [], STORE_FRESH),
    ("trung-vit", "Trứng vịt", "Vỉ 10 quả", "trung-dau-phu", "S2", 10, "quả", "vỉ", 32000, "#dfe7e4", "quả", 10, 14, "Hà Nội", [], STORE_FRESH),
    ("trung-cut", "Trứng cút", "Hộp 30 quả", "trung-dau-phu", "S2", 30, "quả", "hộp", 30000, "#d9c7a6", "quả", 30, 14, "Hà Nội", [], STORE_FRESH),
    ("dau-hu-non", "Đậu hũ non", "Hộp 300 g", "trung-dau-phu", "S2", 300, "g", "hộp", 10000, "#f6f0dc", "g", 300, 3, "Hà Nội", [], STORE_FRESH),
    ("dau-phu", "Đậu phụ trắng", "4 bìa ~400 g, làng Mơ (demo)", "trung-dau-phu", "S2", 400, "g", "khay", 12000, "#f2e8c9", "g", 400, 2, "Hà Nội", [], STORE_FRESH),
]

PROFILE_SIEU_THI = [  # bộ dự phòng khi đề đổi sang siêu thị tổng hợp (mục 18.7) — chỉ là khung
    ("nuoc-giat", "Nước giặt (demo)", "Can 3,6 kg", "gia-vi-kho", "S5", 3600, "g", "can", 150000, "#3b82f6", "g", 3600, 900, "Việt Nam", [], STORE_DRY),
]

# --------------------------------------------------------------------------------------------
# 3. Công thức (chương 25). product key = None => cửa hàng không bán (thịt, cá)
# (key, qty/người, base_unit, display_text, role, optional, pantry, display_name_if_not_sold)
# --------------------------------------------------------------------------------------------
def I(prod, qty, unit, text, role="MAIN", optional=False, pantry=False, name=None):
    return dict(prod=prod, qty=qty, unit=unit, text=text, role=role, optional=optional, pantry=pantry, name=name)


R = [
    ("trung-sot-ca-chua", "Trứng sốt cà chua", "xao", False, "Bắc", 15, "Dễ", 2, ["nhanh", "trẻ em", "rau-trứng"], "#e9432a",
     "Món cơm nhà quen thuộc, chua ngọt, 15 phút là xong.",
     [I("trung-ga", 2, "quả", "2 quả"), I("ca-chua", 150, "g", "150 g"), I("hanh-la", 10, "g", "vài cọng", "SIDE", True),
      I("nuoc-mam", 5, "ml", "1 thìa cà phê", "SEASONING", pantry=True), I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Cà chua bổ múi cau; hành lá cắt khúc.", "Đánh tan trứng với chút nước mắm, rán chín tới rồi cắt miếng.",
      "Phi thơm dầu, xào cà chua đến khi mềm và ra nước sốt.", "Cho trứng vào đảo nhẹ, nêm vừa ăn, rắc hành lá."]),
    ("canh-chua-ca-loc", "Canh chua cá lóc", "canh", False, "Nam", 35, "Vừa", 4, ["mùa hè"], "#f0a21f",
     "Vị chua thanh của thơm và me, thêm giá và ngò om. Cá lóc mua ở quầy thịt cá.",
     [I(None, 150, "g", "150 g", name="Cá lóc"), I("ca-chua", 50, "g", "1/2 quả"), I("thom", 60, "g", "1 lát dày", "SIDE"),
      I("gia-do", 30, "g", "1 nắm nhỏ", "SIDE"), I("me", 10, "g", "1 viên nhỏ", "SEASONING"), I("rau-om", 5, "g", "vài nhánh", "SIDE"),
      I("nuoc-mam", 8, "ml", "1/2 thìa canh", "SEASONING", pantry=True)],
     ["Dầm me với nước ấm, lọc lấy nước.", "Đun sôi nước, cho nước me, thơm và cà chua.", "Thả cá vào nấu chín, nêm nước mắm.",
      "Cho giá, tắt bếp, rắc ngò om."]),
    ("rau-muong-xao-toi", "Rau muống xào tỏi", "xao", True, "Bắc", 10, "Dễ", 2, ["nhanh", "chay"], "#78c447",
     "Xào lửa lớn để rau giữ màu xanh, giòn.",
     [I("rau-muong", 200, "g", "1/2 bó"), I("toi", 5, "g", "2 tép", "SEASONING"), I("hat-nem", 2, "g", "1/2 thìa cà phê", "SEASONING", pantry=True),
      I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Nhặt rau, chần qua nước sôi 30 giây rồi vớt ra.", "Phi thơm tỏi, cho rau vào đảo nhanh tay trên lửa lớn.", "Nêm hạt nêm, tắt bếp khi rau vừa chín."]),
    ("canh-cai-thit-bam", "Canh cải ngọt thịt băm", "canh", False, "Bắc", 20, "Dễ", 4, ["trẻ em"], "#4fae34",
     "Canh rau ngọt mát cho bữa tối. Thịt băm mua ở quầy thịt.",
     [I("cai-ngot", 100, "g", "1/5 bó"), I(None, 40, "g", "40 g", name="Thịt lợn băm"), I("hanh-tim", 5, "g", "1 củ", "SEASONING"),
      I("nuoc-mam", 5, "ml", "1 thìa cà phê", "SEASONING", pantry=True)],
     ["Phi hành tím, xào thịt băm cho săn.", "Đổ nước, đun sôi, hớt bọt.", "Cho cải vào, đun sôi lại 2 phút, nêm nước mắm."]),
    ("dau-phu-sot-ca-chua", "Đậu phụ sốt cà chua", "kho", True, "Bắc", 20, "Dễ", 2, ["chay", "trẻ em"], "#f2e8c9",
     "Đậu rán vàng, sốt cà chua sệt, ăn với cơm nóng.",
     [I("dau-phu", 200, "g", "2 bìa"), I("ca-chua", 120, "g", "1 quả to"), I("hanh-la", 10, "g", "vài cọng", "SIDE", True),
      I("xi-dau", 5, "ml", "1 thìa cà phê", "SEASONING", pantry=True), I("dau-an", 20, "ml", "1 thìa canh", "SEASONING", pantry=True)],
     ["Cắt đậu miếng vừa, rán vàng các mặt.", "Xào cà chua với chút dầu đến khi nhừ, thêm ít nước.", "Cho đậu vào, nêm xì dầu, đun liu riu 5 phút, rắc hành."]),
    ("canh-bi-do-dau-xanh", "Canh bí đỏ đậu xanh", "canh", True, "Bắc", 40, "Dễ", 4, ["chay", "mùa đông"], "#f2961a",
     "Bí đỏ bở ngọt, đậu xanh bùi; ninh nhừ là ngon.",
     [I("bi-do", 120, "g", "1 miếng"), I("dau-xanh", 20, "g", "1 thìa canh"), I("hanh-la", 5, "g", "vài cọng", "SIDE", True),
      I("hat-nem", 2, "g", "1/2 thìa cà phê", "SEASONING", pantry=True)],
     ["Ngâm đậu xanh 1 giờ.", "Ninh đậu xanh đến khi nở mềm.", "Cho bí đỏ cắt miếng vào nấu chín, nêm hạt nêm, rắc hành."]),
    ("su-hao-xao-ca-rot", "Su hào xào cà rốt", "xao", True, "Bắc", 15, "Dễ", 2, ["chay", "nhanh"], "#a7cf7b",
     "Giòn ngọt, màu sắc đẹp, làm nhanh.",
     [I("su-hao", 120, "g", "1/2 củ"), I("ca-rot", 60, "g", "1/2 củ"), I("toi", 4, "g", "1 tép", "SEASONING"),
      I("hat-nem", 2, "g", "1/2 thìa cà phê", "SEASONING", pantry=True), I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Su hào, cà rốt thái sợi.", "Phi tỏi, cho cà rốt vào xào trước 1 phút.", "Thêm su hào, đảo đều, nêm hạt nêm, xào đến khi vừa chín."]),
    ("canh-rau-den-tom-kho", "Canh rau dền mồng tơi", "canh", False, "Bắc", 15, "Dễ", 4, ["mùa hè", "nhanh"], "#b0335a",
     "Canh rau mát ngày nóng, ngọt nước từ tôm khô.",
     [I("rau-den", 60, "g", "vài ngọn"), I("mong-toi", 60, "g", "vài ngọn"), I(None, 8, "g", "1 thìa canh", name="Tôm khô"),
      I("nuoc-mam", 5, "ml", "1 thìa cà phê", "SEASONING", pantry=True)],
     ["Ngâm tôm khô cho mềm.", "Đun sôi nước với tôm khô 5 phút.", "Cho rau vào, sôi lại là tắt bếp, nêm nước mắm."]),
    ("bap-cai-luoc-cham-trung", "Bắp cải luộc chấm trứng", "luoc", False, "Bắc", 15, "Dễ", 4, ["rau-trứng", "nhanh"], "#b9dd8a",
     "Bắp cải luộc vừa chín, chấm nước mắm dầm trứng.",
     [I("bap-cai", 200, "g", "1/5 bắp"), I("trung-ga", 1, "quả", "1 quả", "SIDE"), I("nuoc-mam", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True),
      I("chanh", 5, "g", "vài giọt", "SEASONING", True)],
     ["Luộc trứng 10 phút, bóc vỏ, dầm vào nước mắm, vắt chanh.", "Luộc bắp cải đến khi vừa chín, vớt ra.", "Dùng nước luộc làm canh, chấm bắp cải với nước mắm trứng."]),
    ("canh-bi-xanh", "Canh bí xanh nấu nấm", "canh", True, "Bắc", 20, "Dễ", 4, ["chay"], "#6f9e52",
     "Canh thanh mát, nấm rơm cho vị ngọt tự nhiên.",
     [I("bi-xanh", 120, "g", "1 khúc"), I("nam-rom", 40, "g", "4–5 cây nấm"), I("hanh-la", 5, "g", "vài cọng", "SIDE", True),
      I("hat-nem", 2, "g", "1/2 thìa cà phê", "SEASONING", pantry=True)],
     ["Bí gọt vỏ, cắt miếng; nấm rửa, bổ đôi.", "Đun sôi nước, cho bí vào nấu 5 phút.", "Thêm nấm, nêm hạt nêm, rắc hành."]),
    ("dau-cove-xao-toi", "Đậu cô-ve xào tỏi", "xao", True, "Bắc", 12, "Dễ", 2, ["chay", "nhanh"], "#4f9a36",
     "Đậu giòn xanh, thơm tỏi.",
     [I("dau-cove", 120, "g", "1 nắm"), I("toi", 5, "g", "2 tép", "SEASONING"), I("hat-nem", 2, "g", "1/2 thìa cà phê", "SEASONING", pantry=True),
      I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Tước xơ đậu, cắt khúc, chần sơ.", "Phi tỏi, xào đậu lửa lớn 3 phút.", "Nêm hạt nêm, tắt bếp."]),
    ("kho-qua-nhoi-thit", "Khổ qua nhồi thịt", "canh", False, "Nam", 40, "Vừa", 4, [], "#3f8a3a",
     "Canh khổ qua nhồi thịt, đắng nhẹ, thanh nhiệt.",
     [I("kho-qua", 125, "g", "1/4 túi"), I(None, 60, "g", "60 g", name="Thịt lợn xay"), I("moc-nhi", 3, "g", "vài tai", "SIDE", True),
      I("hanh-la", 5, "g", "vài cọng", "SIDE", True), I("nuoc-mam", 5, "ml", "1 thìa cà phê", "SEASONING", pantry=True),
      I("tieu", 1, "g", "1 chút", "SEASONING", pantry=True)],
     ["Khổ qua cắt khúc, bỏ ruột.", "Trộn thịt với mộc nhĩ băm, tiêu, nước mắm; nhồi vào khổ qua.", "Nấu trong nồi nước sôi lửa nhỏ 25 phút, nêm vừa ăn, rắc hành."]),
    ("kho-qua-xao-trung", "Khổ qua xào trứng", "xao", False, "Nam", 15, "Dễ", 2, ["rau-trứng", "nhanh"], "#3f8a3a",
     "Khổ qua thái mỏng xào với trứng, đắng dịu.",
     [I("kho-qua", 125, "g", "1/4 túi"), I("trung-ga", 1, "quả", "1 quả"), I("nuoc-mam", 5, "ml", "1 thìa cà phê", "SEASONING", pantry=True),
      I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Khổ qua bỏ ruột, thái mỏng, ngâm nước muối 10 phút.", "Xào khổ qua đến khi hơi mềm.", "Đổ trứng đã đánh vào, đảo đều đến khi trứng chín, nêm nước mắm."]),
    ("nam-rom-xao-cai", "Nấm rơm xào cải thảo", "xao", True, "Nam", 15, "Dễ", 2, ["chay", "nhanh"], "#8f7a64",
     "Nấm giòn ngọt, cải thảo mềm, sốt dầu hào nhẹ.",
     [I("nam-rom", 80, "g", "1/2 hộp"), I("cai-thao", 150, "g", "vài lá to"), I("toi", 4, "g", "1 tép", "SEASONING"),
      I("dau-hao", 8, "ml", "1/2 thìa canh", "SEASONING"), I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Nấm bổ đôi, cải thái khúc.", "Phi tỏi, xào nấm 2 phút.", "Cho cải vào, thêm dầu hào, đảo đến khi cải vừa chín."]),
    ("lau-nam-rau-chay", "Lẩu nấm rau chay", "lau", True, "Nam", 30, "Vừa", 4, ["chay", "mùa đông"], "#6db34a",
     "Nồi lẩu thanh, nhúng rau và đậu hũ non.",
     [I("bo-lau-rau", 200, "g", "1/4 khay"), I("nam-huong", 5, "g", "2–3 tai"), I("dau-hu-non", 75, "g", "1/4 hộp"),
      I("ca-chua", 50, "g", "1/2 quả", "SIDE"), I("hat-nem", 4, "g", "1 thìa cà phê", "SEASONING", pantry=True)],
     ["Ngâm nấm hương, giữ nước ngâm.", "Nấu nước dùng với cà chua, nấm hương và nước ngâm nấm 15 phút.", "Nêm hạt nêm, nhúng rau và đậu hũ non khi ăn."]),
    ("xoi-dau-xanh", "Xôi đậu xanh", "khac", True, "Bắc", 60, "Vừa", 4, ["chay", "bữa sáng"], "#e3c45e",
     "Xôi dẻo thơm, đồ bằng chõ hoặc nồi cơm điện.",
     [I("nep", 100, "g", "1/2 bát"), I("dau-xanh", 30, "g", "2 thìa canh"), I("muoi", 1, "g", "1 chút", "SEASONING", pantry=True)],
     ["Ngâm nếp và đậu xanh 4–6 giờ.", "Trộn nếp với đậu, thêm chút muối.", "Đồ chín khoảng 30–40 phút, xới tơi."]),
    ("chao-yen-mach-rau-cu", "Cháo yến mạch rau củ", "khac", True, "Khác", 15, "Dễ", 2, ["chay", "bữa sáng", "nhanh", "trẻ em"], "#d6c29a",
     "Bữa sáng nhẹ, nấu trong 15 phút.",
     [I("yen-mach", 40, "g", "4 thìa canh"), I("ca-rot", 30, "g", "1/4 củ"), I("bi-do", 40, "g", "1 miếng nhỏ"),
      I("hat-nem", 1, "g", "1 chút", "SEASONING", pantry=True)],
     ["Cà rốt, bí đỏ thái hạt lựu, luộc mềm.", "Cho yến mạch vào, khuấy đều 5 phút.", "Nêm nhẹ, ăn nóng."]),
    ("salad-dua-leo-ca-chua", "Salad dưa leo cà chua bi", "goi", True, "Khác", 10, "Dễ", 2, ["chay", "nhanh", "mùa hè"], "#5aa843",
     "Trộn nhanh, giòn mát, dùng kèm món nướng.",
     [I("dua-leo", 100, "g", "1 quả nhỏ"), I("ca-chua-bi", 80, "g", "6–8 quả"), I("xa-lach", 30, "g", "vài lá", "SIDE"),
      I("chanh", 10, "g", "1/4 quả", "SEASONING"), I("duong", 3, "g", "1/2 thìa cà phê", "SEASONING", pantry=True),
      I("muoi", 1, "g", "1 chút", "SEASONING", pantry=True)],
     ["Dưa leo thái lát, cà chua bi bổ đôi, xà lách xé nhỏ.", "Pha nước chanh, đường, muối.", "Trộn đều ngay trước khi ăn."]),
    ("goi-bap-cai-ca-rot", "Gỏi bắp cải cà rốt", "goi", True, "Nam", 20, "Dễ", 4, ["chay"], "#b9dd8a",
     "Chua ngọt, giòn, rắc đậu phộng rang.",
     [I("bap-cai", 80, "g", "vài lá"), I("ca-rot", 30, "g", "1/4 củ"), I("dau-phong", 10, "g", "1 thìa canh", "SIDE"),
      I("rau-om", 3, "g", "vài nhánh", "SIDE", True), I("chanh", 10, "g", "1/4 quả", "SEASONING"),
      I("duong", 5, "g", "1 thìa cà phê", "SEASONING", pantry=True), I("xi-dau", 5, "ml", "1 thìa cà phê", "SEASONING", pantry=True)],
     ["Bắp cải, cà rốt thái sợi mảnh, ngâm nước đá cho giòn.", "Rang đậu phộng, giã dập.", "Trộn rau với nước chanh đường xì dầu, rắc đậu phộng."]),
    ("canh-chua-chay", "Canh chua chay", "canh", True, "Nam", 25, "Dễ", 4, ["chay"], "#f0a21f",
     "Phiên bản chay của canh chua, dùng bộ canh chua sơ chế sẵn.",
     [I("bo-canh-chua", 60, "g", "1/4 khay"), I("dau-phu", 50, "g", "1/2 bìa"), I("me", 8, "g", "1 viên nhỏ", "SEASONING"),
      I("xi-dau", 5, "ml", "1 thìa cà phê", "SEASONING", pantry=True), I("duong", 3, "g", "1/2 thìa cà phê", "SEASONING", pantry=True)],
     ["Rán vàng đậu phụ, cắt miếng.", "Đun nước me, cho rau củ trong bộ canh chua vào.", "Thêm đậu, nêm xì dầu và đường cho vừa chua ngọt."]),
    ("thit-kho-trung", "Thịt kho trứng vịt", "kho", False, "Nam", 70, "Vừa", 4, ["mùa đông"], "#a0522d",
     "Món kho ngày Tết, nước dừa ngọt. Thịt mua ở quầy thịt.",
     [I(None, 120, "g", "120 g", name="Thịt ba chỉ"), I("trung-vit", 1, "quả", "1 quả"), I("hanh-tim", 5, "g", "1 củ", "SEASONING"),
      I("nuoc-mam", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True), I("duong", 5, "g", "1 thìa cà phê", "SEASONING", pantry=True)],
     ["Luộc trứng, bóc vỏ.", "Ướp thịt với nước mắm, đường, hành tím 20 phút.", "Kho thịt với nước đến khi mềm, cho trứng vào kho thêm 20 phút."]),
    ("ga-xao-sa-ot", "Gà xào sả ớt", "xao", False, "Nam", 30, "Vừa", 4, [], "#c5d77a",
     "Thơm sả, cay nhẹ. Thịt gà mua ở quầy thịt.",
     [I(None, 150, "g", "150 g", name="Thịt gà"), I("sa", 20, "g", "1 cây"), I("ot", 3, "g", "1 quả", "SEASONING", True),
      I("toi", 4, "g", "1 tép", "SEASONING"), I("nuoc-mam", 8, "ml", "1/2 thìa canh", "SEASONING", pantry=True)],
     ["Sả, tỏi, ớt băm nhỏ.", "Ướp gà với nửa phần sả và nước mắm 15 phút.", "Phi sả tỏi ớt, xào gà lửa lớn đến khi săn và thơm."]),
    ("canh-cu-cai-suon", "Canh củ cải sườn", "canh", False, "Bắc", 50, "Vừa", 4, ["mùa đông"], "#f1efe6",
     "Nước dùng ngọt từ sườn, củ cải mềm. Sườn mua ở quầy thịt.",
     [I("cu-cai", 120, "g", "1/8 túi"), I(None, 100, "g", "100 g", name="Sườn non"), I("hanh-la", 5, "g", "vài cọng", "SIDE", True),
      I("muoi", 2, "g", "1 chút", "SEASONING", pantry=True)],
     ["Chần sườn, rửa sạch.", "Ninh sườn 30 phút, hớt bọt.", "Cho củ cải vào nấu mềm, nêm muối, rắc hành."]),
    ("khoai-tay-chien", "Khoai tây chiên", "khac", True, "Khác", 25, "Dễ", 2, ["chay", "trẻ em"], "#d9b56b",
     "Chiên hai lần cho giòn ngoài, bở trong.",
     [I("khoai-tay", 200, "g", "2 củ"), I("muoi", 1, "g", "1 chút", "SEASONING", pantry=True), I("dau-an", 100, "ml", "đủ ngập", "SEASONING", pantry=True)],
     ["Gọt, cắt thanh, ngâm nước 15 phút, thấm khô.", "Chiên lửa vừa 5 phút, vớt ra.", "Chiên lại lửa lớn 2 phút cho giòn, rắc muối."]),
    ("canh-khoai-tay-ca-rot", "Canh khoai tây cà rốt", "canh", True, "Khác", 30, "Dễ", 4, ["chay", "trẻ em"], "#f2801f",
     "Canh rau củ ngọt dịu, trẻ con thích.",
     [I("khoai-tay", 80, "g", "1 củ nhỏ"), I("ca-rot", 50, "g", "1/2 củ"), I("hanh-la", 5, "g", "vài cọng", "SIDE", True),
      I("hat-nem", 2, "g", "1/2 thìa cà phê", "SEASONING", pantry=True)],
     ["Khoai, cà rốt gọt vỏ, cắt miếng vừa.", "Nấu đến khi rau củ mềm.", "Nêm hạt nêm, rắc hành."]),
    ("trung-chien-hanh-la", "Trứng chiên hành lá", "xao", False, "Bắc", 10, "Dễ", 2, ["nhanh", "rau-trứng", "trẻ em"], "#f2c27a",
     "Món nhanh nhất cho bữa cơm vội.",
     [I("trung-ga", 2, "quả", "2 quả"), I("hanh-la", 10, "g", "vài cọng", "SIDE"), I("nuoc-mam", 3, "ml", "1/2 thìa cà phê", "SEASONING", pantry=True),
      I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Đánh trứng với hành lá thái nhỏ và nước mắm.", "Đổ vào chảo dầu nóng, chiên vàng hai mặt."]),
    ("mien-xao-rau-cu", "Miến xào rau củ", "xao", True, "Bắc", 25, "Vừa", 4, ["chay"], "#c9b9a0",
     "Miến dong dai, mộc nhĩ giòn, rau củ ngọt.",
     [I("mien", 50, "g", "1 nắm"), I("moc-nhi", 3, "g", "vài tai"), I("ca-rot", 30, "g", "1/4 củ"), I("gia-do", 30, "g", "1 nắm nhỏ"),
      I("hanh-la", 5, "g", "vài cọng", "SIDE", True), I("xi-dau", 8, "ml", "1/2 thìa canh", "SEASONING", pantry=True),
      I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Ngâm miến, mộc nhĩ cho mềm; mộc nhĩ thái sợi.", "Xào cà rốt, mộc nhĩ, giá.", "Cho miến vào, nêm xì dầu, đảo đến khi miến thấm, rắc hành."]),
    ("che-dau-den", "Chè đậu đen", "khac", True, "Bắc", 60, "Dễ", 4, ["chay", "mùa hè"], "#2b2b35",
     "Chè đậu đen ninh nhừ, thêm đá ngày nóng.",
     [I("dau-den", 30, "g", "2 thìa canh"), I("duong", 20, "g", "1,5 thìa canh", "SEASONING", pantry=True)],
     ["Ngâm đậu đen 4 giờ.", "Ninh đậu đến khi nhừ, vỏ không nứt quá.", "Thêm đường, đun thêm 5 phút."]),
    ("cai-thao-xao-nam-huong", "Cải thảo xào nấm hương", "xao", True, "Bắc", 20, "Dễ", 2, ["chay"], "#d7e8a4",
     "Nấm hương thơm đậm, cải thảo ngọt.",
     [I("cai-thao", 200, "g", "1/5 cây"), I("nam-huong", 5, "g", "3 tai"), I("toi", 4, "g", "1 tép", "SEASONING"),
      I("hat-nem", 2, "g", "1/2 thìa cà phê", "SEASONING", pantry=True), I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Ngâm nấm hương, thái lát.", "Phi tỏi, xào nấm cho thơm.", "Cho cải thảo vào xào đến khi vừa chín, nêm hạt nêm."]),
    ("sup-bi-do", "Súp bí đỏ", "canh", True, "Khác", 30, "Dễ", 2, ["chay", "trẻ em", "mùa đông"], "#f39a26",
     "Bí đỏ xay mịn, béo nhẹ.",
     [I("bi-do-cat", 150, "g", "1/3 khay"), I("khoai-tay", 50, "g", "1/2 củ", "SIDE"), I("hanh-tim", 5, "g", "1 củ", "SEASONING"),
      I("muoi", 1, "g", "1 chút", "SEASONING", pantry=True), I("tieu", 1, "g", "1 chút", "SEASONING", pantry=True)],
     ["Phi hành tím, xào bí và khoai 2 phút.", "Thêm nước ngập, nấu mềm.", "Xay mịn, nêm muối tiêu."]),
    ("muop-xao-trung", "Mướp xào trứng", "xao", False, "Bắc", 12, "Dễ", 2, ["rau-trứng", "nhanh"], "#88b84a",
     "Mướp hương ngọt mềm, trứng béo.",
     [I("muop", 150, "g", "1/2 quả"), I("trung-ga", 1, "quả", "1 quả"), I("nuoc-mam", 3, "ml", "1/2 thìa cà phê", "SEASONING", pantry=True),
      I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Mướp gọt vỏ, cắt miếng.", "Xào mướp đến khi mềm.", "Đổ trứng vào đảo đều, nêm nước mắm."]),
    ("dau-phu-chien-sa-ot", "Đậu phụ chiên sả ớt", "xao", True, "Nam", 20, "Dễ", 2, ["chay"], "#c5d77a",
     "Đậu vàng giòn, sả ớt phi thơm.",
     [I("dau-phu", 200, "g", "2 bìa"), I("sa", 15, "g", "1 cây"), I("ot", 2, "g", "1/2 quả", "SEASONING", True),
      I("muoi", 1, "g", "1 chút", "SEASONING", pantry=True), I("dau-an", 30, "ml", "2 thìa canh", "SEASONING", pantry=True)],
     ["Cắt đậu miếng vuông, chiên vàng.", "Phi sả ớt băm đến khi vàng thơm.", "Cho đậu vào đảo cùng, nêm muối."]),
    ("bo-xao-ca-chua", "Bò xào cà chua", "xao", False, "Bắc", 20, "Vừa", 2, [], "#e9432a",
     "Thịt bò mềm, sốt cà chua. Thịt bò mua ở quầy thịt.",
     [I(None, 100, "g", "100 g", name="Thịt bò"), I("ca-chua", 120, "g", "1 quả to"), I("toi", 4, "g", "1 tép", "SEASONING"),
      I("hanh-la", 5, "g", "vài cọng", "SIDE", True), I("dau-hao", 5, "ml", "1 thìa cà phê", "SEASONING")],
     ["Thái bò mỏng, ướp tỏi và dầu hào.", "Xào bò lửa lớn, vớt ra khi tái.", "Xào cà chua nhừ, cho bò vào đảo nhanh, rắc hành."]),
    ("trung-cut-kho", "Trứng cút kho nước mắm", "kho", False, "Nam", 30, "Dễ", 4, ["trẻ em"], "#d9c7a6",
     "Trứng cút bóc vỏ kho mặn ngọt.",
     [I("trung-cut", 8, "quả", "8 quả"), I("hanh-tim", 5, "g", "1 củ", "SEASONING"), I("nuoc-mam", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True),
      I("duong", 5, "g", "1 thìa cà phê", "SEASONING", pantry=True), I("tieu", 1, "g", "1 chút", "SEASONING", pantry=True)],
     ["Luộc trứng cút 5 phút, bóc vỏ.", "Phi hành tím, thêm nước mắm, đường, chút nước.", "Cho trứng vào kho lửa nhỏ đến khi sệt, rắc tiêu."]),
    ("rau-cu-xao-thap-cam", "Rau củ xào thập cẩm", "xao", True, "Khác", 10, "Dễ", 2, ["chay", "nhanh"], "#e3893a",
     "Dùng khay rau củ cắt sẵn — 10 phút có món.",
     [I("rau-cu-xao", 200, "g", "1/2 khay"), I("toi", 4, "g", "1 tép", "SEASONING"), I("dau-hao", 5, "ml", "1 thìa cà phê", "SEASONING"),
      I("dau-an", 10, "ml", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Phi tỏi.", "Xào rau củ lửa lớn 4–5 phút.", "Nêm dầu hào, tắt bếp."]),
    ("nuoc-cam-chanh", "Nước cam chanh mật đường", "khac", True, "Khác", 5, "Dễ", 2, ["chay", "nhanh", "mùa hè"], "#ff9a12",
     "Cam sành vắt, thêm chanh cho tươi.",
     [I("cam-sanh", 250, "g", "2 quả"), I("chanh", 10, "g", "1/4 quả", "SIDE"), I("duong", 8, "g", "2 thìa cà phê", "SEASONING", pantry=True)],
     ["Vắt cam và chanh, lọc hạt.", "Hòa đường, thêm đá."]),
]

# --------------------------------------------------------------------------------------------
# 4. Địa giới 2 cấp (từ 01/07/2025) — dữ liệu mẫu, chỉ một số phường
# --------------------------------------------------------------------------------------------
AREAS = [
    ("HN", "Hà Nội", [
        ("cau-giay", "Phường Cầu Giấy", True, True), ("nghia-do", "Phường Nghĩa Đô", True, True),
        ("yen-hoa", "Phường Yên Hòa", True, True), ("ba-dinh", "Phường Ba Đình", True, False),
        ("ngoc-ha", "Phường Ngọc Hà", True, False), ("giang-vo", "Phường Giảng Võ", True, False),
        ("dong-da", "Phường Đống Đa", True, False), ("lang", "Phường Láng", True, False),
        ("o-cho-dua", "Phường Ô Chợ Dừa", True, False), ("kim-lien", "Phường Kim Liên", True, False),
        ("thanh-xuan", "Phường Thanh Xuân", True, False), ("tay-ho", "Phường Tây Hồ", True, False),
        ("tu-liem", "Phường Từ Liêm", True, False), ("xuan-phuong", "Phường Xuân Phương", True, False),
        ("hoang-mai", "Phường Hoàng Mai", False, False), ("linh-nam", "Phường Lĩnh Nam", False, False),
        ("gia-lam", "Xã Gia Lâm", False, False),
    ]),
    ("HCM", "TP. Hồ Chí Minh", [
        ("sai-gon", "Phường Sài Gòn", False, False), ("ben-thanh", "Phường Bến Thành", False, False),
        ("tan-dinh", "Phường Tân Định", False, False),
    ]),
    ("DN", "Đà Nẵng", [("hai-chau", "Phường Hải Châu", False, False)]),
]

SLOTS = [("08-10", "8–10h", 8, 10), ("10-12", "10–12h", 10, 12), ("16-17", "16–17h", 16, 17),
         ("17-18", "17–18h", 17, 18), ("18-19", "18–19h", 18, 19), ("19-20", "19–20h", 19, 20)]

HO = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Phan", "Vũ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"]
DEM = ["Thị", "Văn", "Minh", "Thu", "Ngọc", "Đức", "Hồng", "Thanh", "Quang", "Phương", "Hải", "Gia"]
TEN = ["An", "Bình", "Châu", "Dung", "Giang", "Hà", "Hạnh", "Hiếu", "Hoa", "Huy", "Khánh", "Lan", "Linh", "Mai",
       "Nam", "Ngân", "Phúc", "Quân", "Sơn", "Tâm", "Thảo", "Trang", "Tuấn", "Uyên", "Vy", "Yến"]
STREETS = ["Trần Thái Tông", "Xuân Thủy", "Nguyễn Khánh Toàn", "Hoàng Quốc Việt", "Trần Duy Hưng", "Láng Hạ",
           "Kim Mã", "Đội Cấn", "Nguyễn Chí Thanh", "Thái Hà", "Lạc Long Quân", "Phạm Văn Đồng"]


def fake_name() -> str:
    return f"{random.choice(HO)} {random.choice(DEM)} {random.choice(TEN)}"


def fake_phone() -> str:
    return "0" + random.choice("35789") + "".join(random.choice("0123456789") for _ in range(8))


def read_content() -> dict:
    pages = {}
    for f in sorted(CONTENT_DIR.glob("*.md")):
        if f.stem == "faq":
            continue
        text = f.read_text(encoding="utf-8")
        m = re.match(r"---\ntitle: (.+?)\n---\n", text)
        title = m.group(1) if m else f.stem
        body = text[m.end():] if m else text
        pages[f.stem] = {"slug": f.stem, "title": title, "markdown": body.strip(), "status": "PUBLISHED",
                         "updatedAt": iso(ANCHOR)}
    faq = []
    faq_file = CONTENT_DIR / "faq.md"
    if faq_file.exists():
        for block in faq_file.read_text(encoding="utf-8").split("## ")[1:]:
            q, _, a = block.partition("\n")
            faq.append({"id": len(faq) + 1, "question": q.strip(), "answer": a.strip()})
    return {"pages": pages, "faq": faq}


IMAGE_ALIASES = {"gao-st25-2": "gao-st25-5"}  # cùng sản phẩm, khác quy cách → dùng chung ảnh


def attach_images(products: list[dict], recipes: list[dict], cats: list[dict]) -> None:
    """Gắn đường dẫn ảnh theo DA/data/images.json (ảnh tải bằng `npm run fetch-images` trong FE)."""
    f = OUT.parent / "images.json"
    if not f.exists():
        return
    keys = {(m["kind"], m["key"]) for m in json.loads(f.read_text(encoding="utf-8"))}
    for p in products:
        k = IMAGE_ALIASES.get(p["key"], p["key"])
        if ("product", k) in keys:
            p["imageUrls"] = [f"/images/product/{k}.webp"]
    # ảnh riêng từng sản phẩm từ Wikimedia Commons (DA/scripts/fetch_product_images.py) — kèm ghi nguồn tác giả/giấy phép
    pi = OUT.parent / "product_images.json"
    commons = json.loads(pi.read_text(encoding="utf-8")) if pi.exists() else {}
    for p in products:
        c = commons.get(p["key"])
        if c and not p.get("imageUrls"):
            p["imageUrls"] = [c["url"].split("?")[0]]
            p["attributes"] = p["attributes"] | {"imageCredit": {"artist": c["artist"], "license": c["license"], "source": c["page"]}}
    for r in recipes:
        if ("recipe", r["slug"]) in keys:
            r["imageUrl"] = f"/images/recipe/{r['slug']}.webp"
    for c in cats:
        if ("category", c["slug"]) in keys:
            c["imageUrl"] = f"/images/category/{c['slug']}.webp"
    # danh mục chưa có ảnh riêng → ảnh sản phẩm đầu tiên trong nhánh
    for c in cats:
        if c.get("imageUrl"):
            continue
        ids = {c["id"]} | {x["id"] for x in cats if x["parentId"] == c["id"]}
        first = next((p for p in products if p["categoryId"] in ids and p.get("imageUrls")), None)
        if first:
            c["imageUrl"] = first["imageUrls"][0]


def attach_steps(recipes: list[dict]) -> None:
    """Các bước chi tiết (DA/scripts/recipe_steps.py) + ảnh minh hoạ từng bước (DA/data/step_images.json, Wikimedia Commons).
    Bước "bày món" dùng ảnh thành phẩm của công thức; ảnh thao tác xoay vòng theo món để không trùng liên tiếp."""
    f = OUT.parent / "step_images.json"
    pool = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    for r in recipes:
        rows = RECIPE_STEPS.get(r["slug"])
        if not rows:
            continue
        steps, last = [], None
        for i, (action, text, minutes, tip) in enumerate(rows):
            img, credit = None, None
            if action == "bay":
                img = r.get("imageUrl")
            elif pool.get(action):
                lst = pool[action]
                k = int(hashlib.md5(f"{r['slug']}:{i}".encode()).hexdigest(), 16) % len(lst)
                if lst[k]["url"] == last and len(lst) > 1:
                    k = (k + 1) % len(lst)
                c = lst[k]
                img, credit = c["url"].split("?")[0], {"artist": c["artist"], "license": c["license"], "source": c["page"]}
            last = img
            steps.append({"text": text, "minutes": minutes, "tip": tip, "action": action, "imageUrl": img, "imageCredit": credit})
        r["steps"] = steps
        r["cookMinutes"] = max(r["cookMinutes"], sum(s["minutes"] for s in steps if s["minutes"] < 60))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--profile", default="nong-san", choices=["nong-san", "sieu-thi"])
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)

    # ---------- categories
    cats, cat_id = [], {}
    for i, (slug, name, parent, note, track, min_days, tax) in enumerate(CATEGORIES, start=1):
        cat_id[slug] = i
        cats.append({"id": i, "slug": slug, "name": name, "parentId": None, "note": note, "trackExpiry": track,
                     "minDaysLeft": min_days, "taxCategory": tax, "sortOrder": i, "status": "ACTIVE"})
    for c, row in zip(cats, CATEGORIES):
        c["parentId"] = cat_id[row[2]] if row[2] else None

    sups = [{"id": i, "code": code, "name": name, "address": addr, "isImporter": imp, "leadTimeDays": lead,
             "phone": fake_phone(), "status": "ACTIVE"} for i, (code, name, addr, imp, lead) in enumerate(SUPPLIERS, start=1)]
    sup_id = {s["code"]: s["id"] for s in sups}

    # ---------- products (danh mục nông sản chay ~1000 SKU + 50 set nấu ăn — DA/scripts/catalog_data.py)
    old = {row[0]: row for row in P + PROFILE_SIEU_THI}
    hue_of = {"rau-la": 110, "cu-qua": 30, "nam": 28, "trai-cay": 45, "trung-dau-phu": 40, "gao-do-kho": 38, "gia-vi": 15}
    root_of = {c[0]: (c[2] or c[0]) for c in CATEGORIES}

    def tone_for(key: str, cslug: str) -> str:
        h = int(hashlib.md5(key.encode()).hexdigest(), 16)
        base = hue_of.get(root_of.get(cslug, cslug), 100)
        r, g, b = colorsys.hls_to_rgb(((base + h % 40 - 20) % 360) / 360, 0.45 + (h >> 8) % 20 / 100, 0.55)
        return f"#{int(r * 255):02x}{int(g * 255):02x}{int(b * 255):02x}"

    def base_of(size, unit):
        if unit == "kg":
            return "g", int(size * 1000)
        if unit == "lít":
            return "ml", int(size * 1000)
        return unit, size

    products, prod, used_slugs = [], {}, set()

    def unique_slug(name: str) -> str:
        sl = slugify(name)
        while sl in used_slugs:
            sl += "-2"
        used_slugs.add(sl)
        return sl

    skus = expand()
    for i, it in enumerate(skus, start=1):
        key, cslug, unit = it["key"], it["category"], it["packUnit"]
        cat = next(c for c in CATEGORIES if c[0] == cslug)
        size = it["packSize"]
        size = int(size) if float(size).is_integer() else size
        # pack_size trong MySQL là số nguyên → chỉ đổi sang kg/lít khi chia hết
        if unit == "g" and size >= 1000 and size % 1000 == 0:
            size, unit = size // 1000, "kg"
        if unit == "ml" and size >= 1000 and size % 1000 == 0:
            size, unit = size // 1000, "lít"
        bunit, bper = base_of(size, unit)
        o = old.get(key)
        sub = o[2] if o else f"{it['sellUnit'].capitalize()} {size:g} {unit} · {it['origin']}"
        imported = it["supplier"] == "S4"
        p = {
            "id": i, "key": key, "sku": f"{re.sub('[^A-Z0-9]', '', key.upper())[:6]}-{i:04d}", "barcode": f"893{i:010d}",
            "slug": unique_slug(it["name"]), "name": it["name"], "shortDescription": sub,
            "categoryId": cat_id[cslug], "supplierId": sup_id[it["supplier"]],
            "packSize": size, "packUnit": unit, "sellUnit": it["sellUnit"],
            "packLabel": f"{it['sellUnit']} " + (f"{size / 1000:g} {'kg' if unit == 'g' else 'lít'}".replace(".", ",")
                                                  if unit in ("g", "ml") and size >= 1000 else f"{size:g} {unit}"),
            "baseUnit": bunit, "basePerPack": bper,
            "price": it["price"], "tone": o[9] if o else tone_for(it["baseKey"], cslug),
            "origin": it["origin"], "importer": SUPPLIERS[3][1] if imported else None,
            "shelfLifeText": (f"Dùng tốt trong {it['shelf']} ngày" if it["shelf"] <= 30 else "HSD in trên bao bì"),
            "storage": it["storage"], "certifications": it["certifications"], "taxCategory": cat[6],
            "attributes": ({"dung_tich_ml": bper} if bunit == "ml" else {}),
            "reorderPoint": 10 if it["shelf"] <= 7 else 6, "status": "ACTIVE",
            "createdAt": iso(ANCHOR - timedelta(days=90 - i % 30)),
            "imageQuery": it["imageQuery"], "baseKey": it["baseKey"],
        }
        products.append(p)
        prod[key] = p

    # set nấu ăn: một sản phẩm "set" gồm các sản phẩm thành phần, giá ưu đãi ~10% so với mua lẻ
    for key, name, cslug, servings, items, query in SETS:
        i = len(products) + 1
        cat = next(c for c in CATEGORIES if c[0] == cslug)
        lines = [{"productId": prod[k]["id"], "qty": q} for k, q in items]
        retail = sum(prod[k]["price"] * q for k, q in items)
        p = {
            "id": i, "key": key, "sku": f"SET-{i:04d}", "barcode": f"893{i:010d}", "slug": unique_slug(name), "name": name,
            "shortDescription": "Gồm: " + ", ".join(f"{prod[k]['name']} ×{q}" if q > 1 else prod[k]["name"] for k, q in items),
            "categoryId": cat_id[cslug], "supplierId": sup_id["S2"], "packSize": servings, "packUnit": "người", "sellUnit": "set",
            "packLabel": f"set {servings} người", "baseUnit": "set", "basePerPack": 1,
            "price": int(round(retail * 0.9 / 1000) * 1000), "tone": tone_for(key, "rau-la"), "origin": "Vườn Xanh sơ chế",
            "importer": None, "shelfLifeText": "Dùng tốt trong 1 ngày", "storage": STORE_FRESH, "certifications": [],
            "taxCategory": cat[6], "attributes": {"retailPrice": retail}, "reorderPoint": 5, "status": "ACTIVE",
            "createdAt": iso(ANCHOR - timedelta(days=7)), "bundleItems": lines, "imageQuery": query, "baseKey": key,
        }
        products.append(p)
        prod[key] = p

    # ---------- recipes
    recipes = []
    for i, (slug, name, dtype, veg, region, mins, diff, serv, tags, tone, desc, ings, steps) in enumerate(R, start=1):
        rows = []
        for j, ing in enumerate(ings, start=1):
            p = prod.get(ing["prod"]) if ing["prod"] else None
            rows.append({"id": i * 100 + j, "productId": p["id"] if p else None,
                         "displayName": ing["name"] or (p["name"] if p else "?"),
                         "qtyPerServing": ing["qty"], "baseUnit": ing["unit"], "displayText": ing["text"],
                         "role": ing["role"], "isOptional": ing["optional"], "isPantry": ing["pantry"],
                         "substituteProductIds": []})
        recipes.append({"id": i, "slug": slug, "name": name, "description": desc, "dishType": dtype, "isVegetarian": veg,
                        "region": region, "cookMinutes": mins, "difficulty": diff, "defaultServings": serv, "tags": tags,
                        "tone": tone, "steps": steps, "ingredients": rows, "status": "PUBLISHED",
                        "sourceNote": "Nhóm tự viết các bước (không chép nguyên văn)"})
    # thay thế tương đương cho vài nguyên liệu (mục 25.3)
    subs = {"ca-chua": ["ca-chua-bi"], "cai-ngot": ["cai-bo-xoi"], "trung-ga": ["trung-vit"], "dau-phu": ["dau-hu-non"]}
    for r in recipes:
        for ing in r["ingredients"]:
            key = next((k for k, v in prod.items() if v["id"] == ing["productId"]), None)
            if key in subs:
                ing["substituteProductIds"] = [prod[s]["id"] for s in subs[key]]

    # ---------- customers & staff
    customers = []
    for i in range(1, 31):
        nm = fake_name()
        customers.append({"id": 100 + i, "email": f"khach{i:02d}@demo.local", "fullName": nm, "role": "customer",
                          "status": "active", "phone": fake_phone(), "createdAt": iso(ANCHOR - timedelta(days=random.randint(10, 120)))})
    customers[0].update({"email": "khach@demo", "fullName": "Khách Demo"})
    staff = [
        {"id": 1, "email": "admin@demo", "fullName": "Quản trị viên Demo", "role": "admin", "status": "active"},
        {"id": 2, "email": "banhang@demo", "fullName": "Nhân viên Bán hàng Demo", "role": "sales", "status": "active"},
        {"id": 3, "email": "kho@demo", "fullName": "Nhân viên Kho Demo", "role": "warehouse", "status": "active"},
        {"id": 4, "email": "banhang2@demo", "fullName": "Nhân viên Bán hàng 2", "role": "sales", "status": "active"},
    ]
    served = [(pc, w) for pc, _, ws in AREAS for w in ws if w[2]]

    # ---------- orders (300 đơn / 60 ngày) — trạng thái theo tỉ lệ mục 30.3
    cost_ratio = {p["id"]: random.uniform(0.62, 0.78) for p in products}
    status_pool = (["COMPLETED"] * 55 + ["DELIVERED"] * 15 + ["CANCELLED"] * 10 + ["PREPARING"] * 4 + ["CONFIRMED"] * 3 +
                   ["PENDING_CONFIRMATION"] * 3 + ["RETURN_REQUESTED"] * 2 + ["RETURN_APPROVED"] * 3 + ["PENDING_PAYMENT"] * 5)
    orders = []
    for n in range(1, 301):
        created = ANCHOR - timedelta(days=60) + timedelta(minutes=int(60 * 24 * 60 * (n / 300))) + timedelta(minutes=random.randint(-90, 90))
        age_days = (ANCHOR - created).days
        st = random.choice(status_pool)
        if age_days > 4 and st in ("PREPARING", "CONFIRMED", "PENDING_CONFIRMATION", "PENDING_PAYMENT"):
            st = "COMPLETED"
        if age_days <= 1 and st in ("COMPLETED", "RETURN_APPROVED"):
            st = random.choice(["CONFIRMED", "PREPARING", "DELIVERED"])
        guest = random.random() < 0.2
        cust = None if guest else random.choice(customers)
        method = "COD" if guest else random.choice(["COD", "COD", "MOCKPAY", "VIETQR"])
        if st == "PENDING_PAYMENT":
            method = "MOCKPAY"
        dtype = "PICKUP" if random.random() < 0.1 else ("EXPRESS" if random.random() < 0.05 else "SLOT")
        lines = []
        for p in random.sample(products, random.randint(1, 5)):
            qty = random.randint(1, 3)
            sale = random.random() < 0.15
            unit = r100(p["price"] * (0.85 if sale else 1))
            lines.append({"productId": p["id"], "name": p["name"], "packLabel": p["packLabel"], "sellUnit": p["sellUnit"],
                          "qty": qty, "regularPrice": p["price"], "unitPrice": unit, "isFlashSale": sale,
                          "lineTotal": unit * qty, "vatRate": 0, "vatAmount": 0,
                          "cogsAmount": r100(p["price"] * cost_ratio[p["id"]]) * qty})
        subtotal = sum(l["lineTotal"] for l in lines)
        fee = 0 if dtype == "PICKUP" else (35000 if dtype == "EXPRESS" else (0 if subtotal >= 200000 else 20000))
        pc, ward = random.choice(served)
        slot = random.choice(SLOTS)
        delivered_at = None
        if st in ("DELIVERED", "COMPLETED", "RETURN_REQUESTED", "RETURN_APPROVED"):
            delivered_at = created + timedelta(hours=random.randint(3, 20))
        orders.append({
            "id": n, "code": f"DH{n:04d}", "customerId": cust["id"] if cust else None,
            "channel": "GUEST" if guest else ("PHONE" if random.random() < 0.05 else "WEB"),
            "status": st, "paymentMethod": method,
            "paymentStatus": ("PENDING" if st == "PENDING_PAYMENT" else ("REFUNDED" if st == "RETURN_APPROVED" else
                              ("CANCELLED" if st == "CANCELLED" else ("PAID" if method != "COD" or delivered_at else "UNPAID")))),
            "receiverName": cust["fullName"] if cust else fake_name(), "phone": cust["phone"] if cust else fake_phone(),
            "provinceCode": pc, "wardCode": ward[0], "wardName": ward[1],
            "street": f"{random.randint(1, 199)} {random.choice(STREETS)}",
            "deliveryType": dtype, "slotCode": slot[0] if dtype == "SLOT" else None, "deliveryDate": created.date().isoformat(),
            "outOfStockOption": random.choice(["REPLACE", "REPLACE", "CALL", "REMOVE"]), "note": "",
            "items": lines, "subtotal": subtotal, "shippingFee": fee, "vatAmount": 0, "total": subtotal + fee,
            "createdAt": iso(created), "deliveredAt": iso(delivered_at) if delivered_at else None,
            "cancelReason": "Khách đổi ý" if st == "CANCELLED" else None,
        })
    # Một đơn chuẩn theo ví dụ 20.5 để QA đối chiếu (DH0300 thay bằng đơn mẫu)
    ex = orders[-1]
    tomato = prod["ca-chua"]
    ex.update({"status": "DELIVERED", "paymentMethod": "COD", "paymentStatus": "PAID", "deliveryType": "SLOT",
               "items": [{"productId": tomato["id"], "name": tomato["name"], "packLabel": tomato["packLabel"], "sellUnit": "túi",
                          "qty": 5, "regularPrice": 25000, "unitPrice": 23000, "isFlashSale": True, "lineTotal": 115000,
                          "vatRate": 0, "vatAmount": 0, "cogsAmount": 93750}],
               "subtotal": 115000, "shippingFee": 20000, "total": 135000,
               "deliveredAt": iso(ANCHOR - timedelta(hours=10)), "note": "Đơn mẫu theo ví dụ 20.5"})

    # ---------- inventory: lô + sổ kho append-only (chương 19)
    sold = {p["id"]: 0 for p in products}
    for o in orders:
        if o["status"] not in ("CANCELLED", "PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"):
            for l in o["items"]:
                sold[l["productId"]] += l["qty"]
    batches, moves = [], []
    mid = 0

    def move(pid, typ, qty, cost, at, ref_type, ref_id, batch_id=None, note=""):
        nonlocal mid
        mid += 1
        moves.append({"id": mid, "productId": pid, "batchId": batch_id, "type": typ, "qty": qty, "unitCost": cost,
                      "refType": ref_type, "refId": ref_id, "createdAt": iso(at), "createdBy": "kho@demo", "note": note})

    damaged_keys = {"rau-muong", "xa-lach", "ca-chua", "chuoi", "dau-hu-non", "gia-do", "nam-rom"}  # vài món hao hụt có thật
    near_expiry_keys = ["cai-ngot", "rau-muong", "ca-chua-bi", "bo-canh-chua", "nam-rom", "dau-hu-non"]
    out_keys = {"nho"}
    low_keys = {"hat-dieu", "xoai", "kiwi"}
    gr_id = 0
    goods_receipts = []
    for p in products:
        cost = r100(p["price"] * cost_ratio[p["id"]])
        shelf = int(re.search(r"\d+", p["shelfLifeText"]).group()) if "ngày" in p["shelfLifeText"] else 365
        # lô cũ — đã bán hết phần lịch sử
        gr_id += 1
        b_old = {"id": len(batches) + 1, "productId": p["id"], "batchCode": f"L{p['id']:03d}A",
                 "receivedAt": iso(ANCHOR - timedelta(days=61)), "expiryDate": (ANCHOR - timedelta(days=61 - max(shelf, 60))).date().isoformat(),
                 "qtyReceived": sold[p["id"]] + (1 if p["key"] in damaged_keys else 0), "unitCost": cost, "goodsReceiptId": gr_id}
        batches.append(b_old)
        goods_receipts.append({"id": gr_id, "code": f"PN{gr_id:04d}", "supplierId": p["supplierId"], "status": "RECEIVED",
                               "createdAt": b_old["receivedAt"], "approvedBy": "admin@demo",
                               "items": [{"productId": p["id"], "batchCode": b_old["batchCode"], "qty": b_old["qtyReceived"],
                                          "unitCost": cost, "expiryDate": b_old["expiryDate"]}],
                               "totalAmount": cost * b_old["qtyReceived"], "paidAmount": cost * b_old["qtyReceived"]})
        move(p["id"], "NHAP_MUA", b_old["qtyReceived"], cost, ANCHOR - timedelta(days=61), "goods_receipt", gr_id, b_old["id"])
        # lô hiện tại
        remain = 0 if p["key"] in out_keys else (random.randint(2, 4) if p["key"] in low_keys else random.randint(18, 60))
        if remain:
            gr_id += 1
            new_cost = r100(cost * random.uniform(0.97, 1.06))
            days_left = 2 if p["key"] in near_expiry_keys else max(2, min(shelf, shelf - random.randint(0, max(0, shelf // 3))))
            recv = ANCHOR - timedelta(days=random.randint(0, 2))
            b_new = {"id": len(batches) + 1, "productId": p["id"], "batchCode": f"L{p['id']:03d}B", "receivedAt": iso(recv),
                     "expiryDate": (ANCHOR + timedelta(days=days_left)).date().isoformat(), "qtyReceived": remain,
                     "unitCost": new_cost, "goodsReceiptId": gr_id}
            batches.append(b_new)
            debt = random.random() < 0.25
            goods_receipts.append({"id": gr_id, "code": f"PN{gr_id:04d}", "supplierId": p["supplierId"], "status": "RECEIVED",
                                   "createdAt": iso(recv), "approvedBy": "admin@demo",
                                   "items": [{"productId": p["id"], "batchCode": b_new["batchCode"], "qty": remain,
                                              "unitCost": new_cost, "expiryDate": b_new["expiryDate"]}],
                                   "totalAmount": new_cost * remain, "paidAmount": 0 if debt else new_cost * remain})
            move(p["id"], "NHAP_MUA", remain, new_cost, recv, "goods_receipt", gr_id, b_new["id"])
    # xuất bán theo lịch sử (từ lô cũ)
    old_batch = {b["productId"]: b for b in batches if b["batchCode"].endswith("A")}
    for o in orders:
        if o["status"] in ("CANCELLED", "PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"):
            continue
        at = datetime.fromisoformat(o["createdAt"]) + timedelta(hours=1)
        for l in o["items"]:
            move(l["productId"], "XUAT_BAN", -l["qty"], None, at, "order", o["id"], old_batch[l["productId"]]["id"])
    # hủy hàng hỏng: 1 đơn vị lô cũ ở vài sản phẩm tươi (tỷ lệ hao hụt thực tế ~1–3%)
    for p in [x for x in products if x["key"] in damaged_keys]:
        move(p["id"], "HUY_HONG", -1, old_batch[p["id"]]["unitCost"], ANCHOR - timedelta(days=3), "disposal", p["id"], old_batch[p["id"]]["id"], "Hết hạn / dập")

    # ---------- finance (chương 20)
    tx, tid = [], 0

    def cash(acc, direction, cat, amount, at, ref_type, ref_id, note=""):
        nonlocal tid
        tid += 1
        tx.append({"id": tid, "account": acc, "direction": direction, "category": cat, "amount": int(amount),
                   "refType": ref_type, "refId": ref_id, "createdAt": iso(at), "createdBy": "system", "note": note,
                   "reversalOf": None})

    cash("CASH", "IN", "SO_DU_DAU_KY", 20_000_000, ANCHOR - timedelta(days=62), "opening", 0, "Số dư đầu kỳ (demo)")
    cash("BANK", "IN", "SO_DU_DAU_KY", 80_000_000, ANCHOR - timedelta(days=62), "opening", 0, "Số dư đầu kỳ (demo)")
    for g in goods_receipts:
        if g["paidAmount"]:
            cash("BANK", "OUT", "CHI_NHAP_HANG", g["paidAmount"], datetime.fromisoformat(g["createdAt"]), "goods_receipt", g["id"])
    cod_pending = []
    for o in orders:
        if o["paymentStatus"] in ("PAID", "REFUNDED"):
            at = datetime.fromisoformat(o["deliveredAt"] or o["createdAt"])
            if o["paymentMethod"] == "COD":
                cash("COD_CLEARING", "IN", "THU_BAN_HANG", o["subtotal"], at, "order", o["id"])
                if o["shippingFee"]:
                    cash("COD_CLEARING", "IN", "THU_PHI_GIAO", o["shippingFee"], at, "order", o["id"])
                cod_pending.append(o)
            else:
                acc = "EWALLET_MOCK" if o["paymentMethod"] == "MOCKPAY" else "BANK"
                cash(acc, "IN", "THU_BAN_HANG", o["subtotal"], datetime.fromisoformat(o["createdAt"]), "order", o["id"])
                if o["shippingFee"]:
                    cash(acc, "IN", "THU_PHI_GIAO", o["shippingFee"], datetime.fromisoformat(o["createdAt"]), "order", o["id"])
            if o["status"] == "RETURN_APPROVED":
                cash("BANK", "OUT", "CHI_HOAN_TIEN", o["total"], at + timedelta(days=1), "order", o["id"], "Hoàn tiền trả hàng")
    # đối soát COD theo tuần (trừ 7 ngày gần nhất); một phiên lệch có chủ đích
    settlements, week = [], {}
    for o in cod_pending:
        at = datetime.fromisoformat(o["deliveredAt"])
        if (ANCHOR - at).days < 7:
            continue
        week.setdefault(at.isocalendar()[1], []).append(o)
    for k, (wk, os_) in enumerate(sorted(week.items()), start=1):
        lines, exp_total = [], 0
        for o in os_:
            freight, codfee = 18000, r100(o["total"] * 0.01)
            expected = o["total"] - freight - codfee
            actual = expected
            if k == 2 and o is os_[0]:
                actual = expected - 50000  # lệch có chủ đích để demo SHORT
            lines.append({"orderId": o["id"], "orderCode": o["code"], "codAmount": o["total"], "freight": freight,
                          "codFee": codfee, "expectedNet": expected, "actualNet": actual,
                          "status": "MATCHED" if actual == expected else "SHORT"})
            exp_total += expected
        act_total = sum(l["actualNet"] for l in lines)
        sdate = ANCHOR - timedelta(days=7 * (len(week) - k) + 7)
        settlements.append({"id": k, "code": f"DS{k:03d}", "carrier": "Hãng giao demo", "periodLabel": f"Tuần {wk}",
                            "createdAt": iso(sdate), "status": "CLOSED" if act_total == exp_total else "OPEN",
                            "expectedTotal": exp_total, "actualTotal": act_total, "lines": lines,
                            "note": "" if act_total == exp_total else "Thiếu 50.000 đ ở 1 đơn — chờ hãng giải trình"})
        for l in lines:
            cash("COD_CLEARING", "OUT", "DOI_SOAT_COD", l["codAmount"], sdate, "cod_settlement", k)
            cash("BANK", "IN", "DOI_SOAT_COD", l["actualNet"], sdate, "cod_settlement", k)
            cash("BANK", "OUT", "CHI_VAN_CHUYEN", l["freight"], sdate, "cod_settlement", k)
            cash("BANK", "OUT", "CHI_PHI_COD", l["codFee"], sdate, "cod_settlement", k)
    for w in range(9):
        cash("CASH", "OUT", "CHI_BAO_BI", 350000, ANCHOR - timedelta(days=60 - 7 * w), "manual", w + 1, "Túi giấy, tem nhãn")
    for m in (2, 1):
        cash("BANK", "OUT", "CHI_NHAN_CONG", 6_000_000, ANCHOR - timedelta(days=30 * m - 5), "manual", 100 + m, "Công thời vụ (demo)")
    tx = [t for t in tx if t["amount"] > 0]

    # ---------- reviews
    reviews = []
    texts = ["Rau tươi, đóng gói gọn.", "Giao đúng giờ, cà chua ngọt.", "Hơi dập một chút nhưng shop đổi nhanh.",
             "Trứng to đều, sẽ mua lại.", "Gạo thơm, dẻo.", "Ổn so với giá."]
    for o in orders:
        if o["status"] == "COMPLETED" and o["customerId"] and random.random() < 0.25:
            l = random.choice(o["items"])
            reviews.append({"id": len(reviews) + 1, "orderId": o["id"], "productId": l["productId"], "customerId": o["customerId"],
                            "rating": random.choice([5, 5, 4, 4, 3]), "content": random.choice(texts),
                            "status": random.choice(["APPROVED", "APPROVED", "APPROVED", "PENDING"]),
                            "reply": None, "createdAt": o["deliveredAt"]})

    settings = {
        "storeName": "Vườn Xanh", "brand": ["Vườn", "Xanh"], "hotline": "0900 000 000", "zaloUrl": "https://zalo.me/0900000000",
        "messengerUrl": "https://m.me/vuonxanh.vn", "email": "hotro@vuonxanh.vn",
        "address": "12 Trần Thái Tông, phường Cầu Giấy, Hà Nội (địa chỉ ví dụ)", "supportHours": "7:00–21:00",
        "openHours": {"open": "07:00", "close": "21:00"}, "taxProfile": "HO_KD_DUOI_NGUONG",
        "map": {"lat": 21.0362, "lng": 105.7906},
        "bank": {"bin": "970436", "accountNo": "0000000000", "accountName": "VUON XANH DEMO - KHONG CHUYEN TIEN"},
    }
    delivery = {
        "slots": [{"code": c, "label": l, "startHour": s, "endHour": e, "capacity": 20} for c, l, s, e in SLOTS],
        "cutoffHour": 15, "slotFee": 20000, "freeThreshold": 200000, "expressFee": 35000, "pickupFee": 0,
        "expressEnabled": True, "pickupHoldHours": 24,
        "areas": [{"code": pc, "name": pn, "wards": [{"code": w, "name": wn, "served": s, "express": x} for w, wn, s, x in ws]}
                  for pc, pn, ws in AREAS],
    }
    tax = {"profiles": [
        {"code": "HO_KD_DUOI_NGUONG", "name": "Hộ KD doanh thu ≤ 500 triệu/năm", "rates": {"NONG_SAN_TUOI": 0, "NONG_SAN_SO_CHE": 0, "CHE_BIEN": 0, "KHAC": 0}},
        {"code": "HO_KD_TY_LE", "name": "Hộ KD nộp theo tỷ lệ", "rates": {"NONG_SAN_TUOI": 1, "NONG_SAN_SO_CHE": 1, "CHE_BIEN": 1, "KHAC": 1}},
        {"code": "DOANH_NGHIEP_KHAU_TRU", "name": "Doanh nghiệp khấu trừ", "rates": {"NONG_SAN_TUOI": 5, "NONG_SAN_SO_CHE": 5, "CHE_BIEN": 10, "KHAC": 10}},
    ], "threshold": 500_000_000, "warnAt": 0.8}
    flash = {"sessions": [
        {"slot": "MORNING", "name": "Chợ sáng", "start": "06:00", "end": "09:00", "keys": ["cai-ngot", "rau-muong", "ca-chua", "dua-leo", "trung-ga", "hanh-la"], "discount": 0.15},
        {"slot": "AFTERNOON", "name": "Chợ chiều", "start": "15:00", "end": "18:00", "keys": ["bo-canh-chua", "bo-lau-rau", "ca-chua", "bap-cai", "dau-phu", "cam-sanh"], "discount": 0.12},
        {"slot": "LATE", "name": "Chợ tối muộn", "start": "20:00", "end": "22:00", "keys": near_expiry_keys, "discount": 0.4},
    ], "quota": 20, "perCustomerLimit": 2}

    for s in flash["sessions"]:
        s["productIds"] = [prod[k]["id"] for k in s.pop("keys")]

    attach_images(products, recipes, cats)
    attach_steps(recipes)
    data = {
        "categories": cats, "suppliers": sups, "products": products, "recipes": recipes, "customers": customers,
        "staff": staff, "orders": orders, "batches": batches, "goods_receipts": goods_receipts, "stock_movements": moves,
        "cash_transactions": tx, "cod_settlements": settlements, "reviews": reviews, "settings": settings,
        "delivery": delivery, "tax": tax, "flash_sale_template": flash, "content": read_content(),
    }
    for name, v in data.items():
        (OUT / f"{name}.json").write_text(json.dumps(v, ensure_ascii=False, indent=1), encoding="utf-8")
    meta = {"generatedFrom": "DA/scripts/build_seed.py", "profile": args.profile, "anchor": iso(ANCHOR),
            "counts": {k: (len(v) if isinstance(v, list) else 1) for k, v in data.items()}}
    (OUT / "_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(meta["counts"], ensure_ascii=False))


if __name__ == "__main__":
    main()
