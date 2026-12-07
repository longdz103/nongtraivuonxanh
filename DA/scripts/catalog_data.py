"""
catalog_data.py — Danh mục nông sản chay của Vườn Xanh (~1000 SKU) + 50 set nấu ăn gia đình.

Mỗi dòng mặt hàng gốc:  key | Tên | từ khoá ảnh (tiếng Anh, tìm trên Wikimedia Commons) | giá | quy cách | xuất xứ
  - quy cách: "<đơn vị bán> <số> <đơn vị>"  vd. "bó 300 g", "túi 1 kg", "vỉ 10 quả", "chai 500 ml"
  - key trùng mã cũ (ca-rot, cai-ngot…) để công thức/đơn hàng cũ vẫn trỏ đúng.
Biến thể sinh theo loại mặt hàng (VARIANTS): VietGAP, hữu cơ, quy cách lớn, xuất xứ khác, thương hiệu khác…
Dữ liệu cố định (random theo key) → chạy lại ra y hệt.
"""

from __future__ import annotations

import hashlib
import math

STORE_FRESH = "Ngăn mát 2–6 °C, dùng sớm"
STORE_DRY = "Nơi khô ráo, thoáng mát, tránh nắng"
STORE_FROZEN = "Ngăn mát 0–4 °C"

# slug, tên, cha, ghi chú, theo dõi HSD, số ngày tối thiểu còn lại khi bán, nhóm thuế
CATEGORIES = [
    ("rau-la", "Rau", None, "Hái mỗi sáng", True, 1, "NONG_SAN_TUOI"),
    ("rau-an-la", "Rau ăn lá", "rau-la", "Dùng tốt 1–3 ngày", True, 1, "NONG_SAN_TUOI"),
    ("rau-thom", "Rau thơm", "rau-la", "Bó nhỏ", True, 1, "NONG_SAN_TUOI"),
    ("rau-mam", "Rau mầm, giá", "rau-la", "Hộp, túi", True, 1, "NONG_SAN_TUOI"),
    ("cu-qua", "Củ quả", None, "Đóng gói định lượng", True, 2, "NONG_SAN_TUOI"),
    ("cu", "Củ", "cu-qua", "Củ chắc, không mọc mầm", True, 3, "NONG_SAN_TUOI"),
    ("qua-rau", "Cà, bí, đậu quả", "cu-qua", "Quả non, tươi", True, 2, "NONG_SAN_TUOI"),
    ("so-che", "Rau củ sơ chế", "cu-qua", "Sơ chế trong ngày", True, 1, "NONG_SAN_SO_CHE"),
    ("nam", "Nấm", None, "Nấm tươi và nấm khô", True, 1, "NONG_SAN_TUOI"),
    ("nam-tuoi", "Nấm tươi", "nam", "Hộp, khay", True, 1, "NONG_SAN_TUOI"),
    ("nam-kho", "Nấm khô", "nam", "Gói hút ẩm", True, 30, "CHE_BIEN"),
    ("trai-cay", "Trái cây", None, "Trong nước và nhập khẩu", True, 3, "NONG_SAN_TUOI"),
    ("trong-nuoc", "Trái cây Việt", "trai-cay", "Theo mùa", True, 3, "NONG_SAN_TUOI"),
    ("nhap-khau", "Trái cây nhập khẩu", "trai-cay", "Ghi rõ xuất xứ, nhà nhập khẩu", True, 3, "NONG_SAN_TUOI"),
    ("nong-san", "Sản phẩm nông nghiệp", None, "Trứng, đậu phụ, sữa đậu, hạt đậu", True, 2, "NONG_SAN_TUOI"),
    ("trung", "Trứng", "nong-san", "Vỉ, hộp", True, 5, "NONG_SAN_TUOI"),
    ("dau-phu", "Đậu phụ, sữa đậu nành", "nong-san", "Làm trong ngày", True, 1, "NONG_SAN_SO_CHE"),
    ("hat-dau", "Hạt, đậu khô", "nong-san", "Gói hút chân không", True, 30, "CHE_BIEN"),
    ("che-bien", "Đồ ăn chế biến sẵn", None, "Đồ chay, đồ sấy", True, 3, "CHE_BIEN"),
    ("do-chay", "Đồ chay", "che-bien", "Giò, chả, nem chay", True, 3, "CHE_BIEN"),
    ("say-kho", "Đồ sấy, đồ khô", "che-bien", "Hũ, gói", True, 30, "CHE_BIEN"),
    ("gao-do-kho", "Gạo, ngũ cốc & bún khô", None, "Hạn dùng dài", True, 30, "CHE_BIEN"),
    ("gao", "Gạo, nếp", "gao-do-kho", "Túi 2 kg / 5 kg", True, 30, "NONG_SAN_TUOI"),
    ("ngu-coc-bot", "Ngũ cốc, bột", "gao-do-kho", "Gói, hộp", True, 30, "CHE_BIEN"),
    ("bun-mien", "Bún, phở, miến khô", "gao-do-kho", "Gói", True, 30, "CHE_BIEN"),
    ("set-trend", "Set đồ ăn trend", None, "Đủ nguyên liệu, sơ chế sẵn", True, 1, "NONG_SAN_SO_CHE"),
    ("mam-com", "Mâm cơm gia đình", "set-trend", "2–6 người", True, 1, "NONG_SAN_SO_CHE"),
    ("set-mon", "Set món ngon", "set-trend", "Một món, nấu 15–30 phút", True, 1, "NONG_SAN_SO_CHE"),
    ("set-lau", "Set lẩu", None, "Nồi lẩu chay 2–4 người", True, 1, "NONG_SAN_SO_CHE"),
    ("gia-vi", "Gia vị & nước chấm chay", None, "Chai, gói", True, 30, "CHE_BIEN"),
    ("nuoc-cham", "Nước chấm, xì dầu", "gia-vi", "Chai", True, 30, "CHE_BIEN"),
    ("dau-an-giam", "Dầu ăn, giấm", "gia-vi", "Chai", True, 30, "CHE_BIEN"),
    ("gia-vi-kho", "Gia vị khô", "gia-vi", "Hũ, gói", True, 30, "CHE_BIEN"),
    ("tuong-sot", "Tương, sốt", "gia-vi", "Chai, hũ", True, 30, "CHE_BIEN"),
]

SUPPLIERS = [
    ("S1", "HTX Rau sạch Lâm Đồng", "Lâm Đồng", False, 2),
    ("S2", "HTX Nông nghiệp Văn Đức", "Gia Lâm, Hà Nội", False, 1),
    ("S3", "Công ty Gạo Sóc Trăng", "Sóc Trăng", False, 3),
    ("S4", "Công ty TNHH Nhập khẩu Trái cây Phương Nam", "TP. Hồ Chí Minh", True, 3),
    ("S5", "Cơ sở Gia vị Đất Việt", "Hưng Yên", False, 4),
    ("S6", "HTX Trái cây Miền Tây", "Tiền Giang", False, 2),
    ("S7", "Trang trại Nấm Hưng Yên", "Hưng Yên", False, 1),
    ("S8", "Cơ sở Đậu phụ & Đồ chay Làng Mơ", "Hà Nội", False, 1),
    ("S9", "HTX Nông sản Mộc Châu", "Sơn La", False, 2),
]

# loại mặt hàng → nhà cung cấp mặc định, cách bảo quản, số ngày dùng tốt, kiểu biến thể
KINDS = {
    "rau-an-la": ("S2", STORE_FRESH, 3, "leaf"),
    "rau-thom": ("S2", STORE_FRESH, 3, "herb"),
    "rau-mam": ("S2", STORE_FRESH, 2, "sprout"),
    "cu": ("S1", STORE_DRY, 14, "produce"),
    "qua-rau": ("S2", STORE_FRESH, 5, "produce"),
    "so-che": ("S2", STORE_FRESH, 1, "single"),
    "nam-tuoi": ("S7", STORE_FRESH, 3, "mushroom"),
    "nam-kho": ("S5", STORE_DRY, 365, "dry"),
    "trong-nuoc": ("S6", STORE_FRESH, 7, "fruit"),
    "nhap-khau": ("S4", STORE_FRESH, 14, "import"),
    "trung": ("S2", STORE_FRESH, 14, "egg"),
    "dau-phu": ("S8", STORE_FRESH, 2, "tofu"),
    "do-chay": ("S8", STORE_FROZEN, 7, "tofu"),
    "gao": ("S3", STORE_DRY, 365, "rice"),
    "ngu-coc-bot": ("S5", STORE_DRY, 270, "dry"),
    "bun-mien": ("S5", STORE_DRY, 365, "dry"),
    "hat-dau": ("S5", STORE_DRY, 270, "dry"),
    "say-kho": ("S5", STORE_DRY, 180, "dry"),
    "nuoc-cham": ("S5", STORE_DRY, 540, "sauce"),
    "dau-an-giam": ("S5", STORE_DRY, 540, "sauce"),
    "gia-vi-kho": ("S5", STORE_DRY, 540, "dry"),
    "tuong-sot": ("S5", STORE_DRY, 365, "sauce"),
}

BASE = {
    "rau-an-la": """
cai-ngot|Cải ngọt|choy sum|18000|bó 500 g|Gia Lâm, Hà Nội
rau-muong|Rau muống|water spinach|15000|bó 400 g|Gia Lâm, Hà Nội
xa-lach|Xà lách lolo xanh|lollo bionda lettuce|22000|túi 300 g|Lâm Đồng
lolo-tim|Xà lách lolo tím|lollo rosso lettuce|25000|túi 300 g|Lâm Đồng
xa-lach-romaine|Xà lách romaine|romaine lettuce|28000|túi 300 g|Lâm Đồng
xa-lach-mo|Xà lách mỡ|butterhead lettuce|20000|túi 300 g|Lâm Đồng
cai-bo-xoi|Cải bó xôi|spinach leaves|25000|túi 300 g|Lâm Đồng
rau-den|Rau dền đỏ|red amaranth leaves|14000|bó 400 g|Đông Anh, Hà Nội
den-xanh|Rau dền xanh|green amaranth vegetable|13000|bó 400 g|Đông Anh, Hà Nội
mong-toi|Mồng tơi|malabar spinach|14000|bó 400 g|Đông Anh, Hà Nội
rau-ngot|Rau ngót|sauropus androgynus|15000|bó 400 g|Đông Anh, Hà Nội
rau-day|Rau đay|jute leaves vegetable|12000|bó 400 g|Đông Anh, Hà Nội
rau-lang|Rau lang|sweet potato leaves|12000|bó 400 g|Đông Anh, Hà Nội
rau-ma|Rau má|centella asiatica|18000|bó 300 g|Gia Lâm, Hà Nội
cai-xanh|Cải xanh (cải bẹ)|mustard greens|16000|bó 500 g|Gia Lâm, Hà Nội
cai-thia|Cải thìa|bok choy|20000|túi 500 g|Lâm Đồng
cai-chip|Cải chíp baby|baby bok choy|25000|túi 300 g|Lâm Đồng
cai-ngong|Cải ngồng|flowering chinese cabbage|22000|bó 400 g|Mộc Châu, Sơn La
cai-cuc|Cải cúc (tần ô)|chrysanthemum greens|16000|bó 300 g|Gia Lâm, Hà Nội
cai-xoong|Cải xoong|watercress|20000|bó 300 g|Lâm Đồng
cai-kale|Cải kale|kale|35000|túi 300 g|Lâm Đồng
cai-thao|Cải thảo|napa cabbage|22000|cây 1000 g|Lâm Đồng
bap-cai|Bắp cải|green cabbage|20000|bắp 1000 g|Lâm Đồng
bap-cai-tim|Bắp cải tím|red cabbage|30000|bắp 800 g|Lâm Đồng
rau-sam|Rau sam|purslane|15000|bó 300 g|Hải Dương
rau-dang|Rau đắng đất|glinus oppositifolius|18000|bó 200 g|Long An
rau-cang-cua|Rau càng cua|peperomia pellucida|16000|túi 300 g|Long An
rau-mui-tau|Ngò gai|eryngium foetidum|6000|bó 100 g|Gia Lâm, Hà Nội
bong-bi|Bông bí|squash blossoms|25000|bó 200 g|Đông Anh, Hà Nội
hoa-thien-ly|Hoa thiên lý|telosma cordata flowers|30000|túi 200 g|Hải Dương
rau-bep|Rau bép (rau nhíp)|gnetum gnemon leaves|30000|bó 300 g|Quảng Nam
""",
    "rau-thom": """
hanh-la|Hành lá|scallions|6000|bó 100 g|Gia Lâm, Hà Nội
ngo-ri|Ngò rí (rau mùi)|coriander leaves|5000|bó 50 g|Gia Lâm, Hà Nội
hung-que|Húng quế|thai basil|5000|bó 50 g|Gia Lâm, Hà Nội
hung-lui|Húng lủi (bạc hà)|spearmint leaves|5000|bó 50 g|Gia Lâm, Hà Nội
tia-to|Tía tô|perilla leaves|5000|bó 50 g|Gia Lâm, Hà Nội
kinh-gioi|Kinh giới|elsholtzia ciliata|5000|bó 50 g|Gia Lâm, Hà Nội
rau-ram|Rau răm|vietnamese coriander|5000|bó 50 g|Gia Lâm, Hà Nội
thi-la|Thì là|dill herb|6000|bó 50 g|Gia Lâm, Hà Nội
rau-om|Ngò om (rau om)|limnophila aromatica|5000|bó 50 g|Gia Lâm, Hà Nội
la-lot|Lá lốt|piper sarmentosum|8000|bó 100 g|Gia Lâm, Hà Nội
diep-ca|Diếp cá|houttuynia cordata|8000|bó 100 g|Gia Lâm, Hà Nội
he|Hẹ lá|garlic chives|8000|bó 150 g|Gia Lâm, Hà Nội
toi-tay|Tỏi tây (boa-rô)|leek vegetable|15000|cây 300 g|Lâm Đồng
can-tay|Cần tây|celery stalks|20000|bó 500 g|Lâm Đồng
can-nuoc|Cần nước (cần ta)|oenanthe javanica|14000|bó 300 g|Gia Lâm, Hà Nội
sa|Sả cây|lemongrass|6000|bó 200 g|Gia Lâm, Hà Nội
la-chanh|Lá chanh|kaffir lime leaves|5000|túi 50 g|Hưng Yên
la-dua|Lá dứa|pandan leaves|6000|bó 100 g|Tiền Giang
hung-tay|Húng tây (thyme)|thyme herb|20000|hộp 30 g|Lâm Đồng
huong-thao|Hương thảo|rosemary herb|20000|hộp 30 g|Lâm Đồng
mui-tay|Mùi tây (parsley)|parsley|15000|bó 100 g|Lâm Đồng
la-nep|Lá nếp thơm|pandan leaf bundle|6000|bó 100 g|Tiền Giang
""",
    "rau-mam": """
gia-do|Giá đỗ|mung bean sprouts|8000|túi 300 g|Gia Lâm, Hà Nội
gia-dau-nanh|Giá đậu nành|soybean sprouts|10000|túi 300 g|Gia Lâm, Hà Nội
mam-cai|Rau mầm cải|radish microgreens|15000|hộp 100 g|Lâm Đồng
mam-dau-ha-lan|Mầm đậu Hà Lan|pea shoots|20000|hộp 150 g|Lâm Đồng
mam-rau-muong|Mầm rau muống|microgreens tray|15000|hộp 100 g|Lâm Đồng
mam-huong-duong|Mầm hướng dương|sunflower microgreens|18000|hộp 100 g|Lâm Đồng
mam-cai-tim|Mầm củ cải tím|purple radish sprouts|18000|hộp 100 g|Lâm Đồng
mam-lua-mi|Mầm lúa mì|wheatgrass|20000|hộp 150 g|Lâm Đồng
""",
    "cu": """
khoai-tay|Khoai tây Đà Lạt|potatoes|30000|túi 1 kg|Lâm Đồng
khoai-lang|Khoai lang mật|sweet potatoes|25000|túi 1 kg|Lâm Đồng
khoai-lang-tim|Khoai lang tím Nhật|purple sweet potato|35000|túi 1 kg|Vĩnh Long
khoai-mon|Khoai môn|taro root|35000|túi 1 kg|Lạng Sơn
khoai-so|Khoai sọ|eddoe taro|30000|túi 1 kg|Hà Nội
khoai-mo|Khoai mỡ|purple yam|30000|túi 1 kg|Tiền Giang
cu-mi|Củ mì (sắn)|cassava root|18000|túi 1 kg|Tây Ninh
ca-rot|Cà rốt|carrots|15000|túi 500 g|Lâm Đồng
cu-cai|Củ cải trắng|daikon radish|18000|túi 1 kg|Lâm Đồng
cu-den|Củ dền|beetroot|25000|túi 500 g|Lâm Đồng
su-hao|Su hào|kohlrabi|15000|túi 600 g|Lâm Đồng
cu-dau|Củ đậu|jicama|15000|túi 1 kg|Bắc Giang
cu-sen|Củ sen|lotus root|45000|túi 500 g|Đồng Tháp
cu-nang|Củ năng|water chestnut|35000|túi 500 g|Long An
hanh-tay|Hành tây|onions|20000|túi 1 kg|Lâm Đồng
hanh-tim|Hành tím|shallots|18000|túi 300 g|Sóc Trăng
toi|Tỏi Lý Sơn|garlic bulbs|30000|túi 200 g|Quảng Ngãi
toi-ta|Tỏi ta|garlic|20000|túi 300 g|Hải Dương
gung|Gừng|ginger root|10000|túi 200 g|Hưng Yên
nghe|Nghệ tươi|fresh turmeric root|12000|túi 200 g|Hưng Yên
rieng|Riềng|galangal|10000|túi 200 g|Hưng Yên
cu-kieu|Củ kiệu|pickled scallion bulbs|40000|túi 500 g|Quảng Ngãi
cu-tu|Củ từ|lesser yam|30000|túi 1 kg|Hưng Yên
cu-ca-rot-baby|Cà rốt baby|baby carrots|30000|túi 300 g|Lâm Đồng
""",
    "qua-rau": """
ca-chua|Cà chua Đà Lạt|tomatoes|25000|túi 1 kg|Lâm Đồng
ca-chua-bi|Cà chua bi|cherry tomatoes|32000|hộp 500 g|Lâm Đồng
ca-chua-beef|Cà chua beef|beefsteak tomato|40000|túi 1 kg|Lâm Đồng
ot|Ớt hiểm|bird's eye chili|8000|túi 100 g|Gia Lâm, Hà Nội
ot-sung|Ớt sừng|red chili peppers|12000|túi 200 g|Gia Lâm, Hà Nội
ot-chuong-do|Ớt chuông đỏ|red bell pepper|30000|túi 500 g|Lâm Đồng
ot-chuong-vang|Ớt chuông vàng|yellow bell pepper|32000|túi 500 g|Lâm Đồng
ot-chuong-xanh|Ớt chuông xanh|green bell pepper|25000|túi 500 g|Lâm Đồng
bi-do|Bí đỏ hồ lô|butternut squash|28000|quả 1200 g|Đông Anh, Hà Nội
bi-xanh|Bí xanh|winter melon|18000|quả 1000 g|Đông Anh, Hà Nội
bi-ngoi|Bí ngòi xanh|zucchini|28000|túi 500 g|Lâm Đồng
bi-ngoi-vang|Bí ngòi vàng|yellow zucchini|32000|túi 500 g|Lâm Đồng
bau|Bầu sao|bottle gourd|18000|quả 1000 g|Đông Anh, Hà Nội
muop|Mướp hương|luffa gourd|16000|túi 600 g|Đông Anh, Hà Nội
kho-qua|Khổ qua (mướp đắng)|bitter melon|18000|túi 500 g|Đông Anh, Hà Nội
dua-leo|Dưa leo|cucumbers|15000|túi 500 g|Đông Anh, Hà Nội
dua-leo-baby|Dưa leo baby|mini cucumbers|25000|túi 500 g|Lâm Đồng
su-su|Su su|chayote|12000|túi 500 g|Tam Đảo, Vĩnh Phúc
ca-tim|Cà tím|eggplant|18000|túi 500 g|Đông Anh, Hà Nội
ca-phao|Cà pháo|thai eggplant|15000|túi 500 g|Hà Nội
dau-bap|Đậu bắp|okra|15000|túi 300 g|Long An
dau-cove|Đậu cô-ve|green beans|15000|túi 300 g|Lâm Đồng
dau-dua|Đậu đũa|yardlong beans|14000|bó 300 g|Đông Anh, Hà Nội
dau-ha-lan|Đậu Hà Lan|snow peas|35000|túi 300 g|Lâm Đồng
dau-rong|Đậu rồng|winged beans|20000|túi 300 g|Long An
bap-ngot|Bắp (ngô) ngọt|sweet corn|20000|túi 3 trái|Đông Anh, Hà Nội
ngo-nep|Ngô nếp|waxy corn|18000|túi 3 trái|Hưng Yên
ngo-non|Ngô non (ngô bao tử)|baby corn|20000|túi 300 g|Lâm Đồng
sup-lo-xanh|Súp lơ xanh (bông cải)|broccoli|30000|bông 500 g|Lâm Đồng
sup-lo-trang|Súp lơ trắng|cauliflower|28000|bông 600 g|Lâm Đồng
mang-tay|Măng tây xanh|green asparagus|60000|bó 300 g|Ninh Thuận
mang-tuoi|Măng tươi luộc sẵn|bamboo shoots|25000|túi 500 g|Lạng Sơn
bi-do-non|Bí đỏ non (bí ngô non)|young pumpkin|15000|quả 500 g|Đông Anh, Hà Nội
""",
    "so-che": """
bo-canh-chua|Bộ canh chua|sour soup vegetables|18000|khay 250 g|Gia Lâm, Hà Nội
bo-lau-rau|Bộ lẩu rau|hot pot vegetables platter|45000|khay 800 g|Gia Lâm, Hà Nội
rau-cu-xao|Rau củ xào thập cẩm|stir fry vegetable mix|28000|khay 400 g|Gia Lâm, Hà Nội
bi-do-cat|Bí đỏ cắt miếng|cut pumpkin pieces|20000|khay 500 g|Gia Lâm, Hà Nội
rau-song-tron|Rau sống trộn sẵn|mixed salad greens|25000|hộp 300 g|Lâm Đồng
salad-rau-cu|Salad rau củ|vegetable salad bowl|35000|hộp 350 g|Lâm Đồng
rau-nhung-lau|Rau nhúng lẩu|leafy greens bundle|30000|khay 500 g|Gia Lâm, Hà Nội
cu-qua-hap|Củ quả hấp (cà rốt, súp lơ, ngô)|steamed vegetables|30000|khay 500 g|Gia Lâm, Hà Nội
canh-rau-thap-cam|Rau củ nấu canh|vegetable soup ingredients|22000|khay 400 g|Gia Lâm, Hà Nội
mang-cat-soi|Măng tươi thái sợi|sliced bamboo shoots|25000|túi 400 g|Lạng Sơn
""",
    "nam-tuoi": """
nam-rom|Nấm rơm|straw mushrooms|25000|hộp 200 g|Hưng Yên
nam-huong-tuoi|Nấm hương tươi|fresh shiitake mushrooms|40000|hộp 200 g|Hưng Yên
nam-kim-cham|Nấm kim châm|enoki mushrooms|15000|gói 150 g|Hàn Quốc
nam-dui-ga|Nấm đùi gà|king oyster mushrooms|35000|hộp 300 g|Hưng Yên
nam-bao-ngu|Nấm bào ngư trắng|oyster mushrooms|30000|hộp 300 g|Hưng Yên
nam-bao-ngu-xam|Nấm bào ngư xám|grey oyster mushroom|32000|hộp 300 g|Hưng Yên
nam-mo|Nấm mỡ trắng|button mushrooms|45000|hộp 250 g|Lâm Đồng
nam-mo-nau|Nấm mỡ nâu|cremini mushrooms|50000|hộp 250 g|Lâm Đồng
nam-hai-san|Nấm hải sản (shimeji)|shimeji mushrooms|28000|gói 150 g|Hàn Quốc
nam-linh-chi-nau|Nấm linh chi nâu|brown beech mushrooms|30000|gói 150 g|Hưng Yên
nam-tram|Nấm tràm|wild mushrooms basket|60000|hộp 300 g|Quảng Trị
nam-moi|Nấm mối|termite mushroom|120000|hộp 300 g|Bình Định
nam-meo-tuoi|Mộc nhĩ tươi|wood ear fungus fresh|25000|hộp 200 g|Hưng Yên
nam-bach-tuyet|Nấm bạch tuyết|white beech mushrooms|30000|gói 150 g|Hàn Quốc
""",
    "nam-kho": """
nam-huong|Nấm hương khô|dried shiitake mushrooms|45000|gói 100 g|Lào Cai
moc-nhi|Mộc nhĩ (nấm mèo)|dried wood ear mushrooms|25000|gói 100 g|Lào Cai
nam-tuyet|Nấm tuyết khô|tremella fungus|35000|gói 50 g|Lào Cai
nam-dong-co|Nấm đông cô khô|dried flower mushrooms|90000|gói 100 g|Lào Cai
nam-bao-ngu-kho|Nấm bào ngư sấy|dried oyster mushroom|50000|gói 100 g|Hưng Yên
nam-linh-chi|Nấm linh chi thái lát|reishi mushroom slices|150000|gói 100 g|Lâm Đồng
nam-truc-ton|Nấm trúc tôn khô|bamboo fungus|120000|gói 50 g|Lào Cai
""",
    "trong-nuoc": """
cam-sanh|Cam sành|king orange|45000|túi 1 kg|Vĩnh Long
cam-vinh|Cam Vinh|vietnamese orange|60000|túi 1 kg|Nghệ An
cam-xoan|Cam xoàn|sweet orange|55000|túi 1 kg|Hậu Giang
quyt-duong|Quýt đường|mandarin oranges|50000|túi 1 kg|Đồng Tháp
buoi|Bưởi da xanh|pomelo|70000|quả 1500 g|Bến Tre
buoi-nam-roi|Bưởi Năm Roi|pomelo fruit|60000|quả 1200 g|Vĩnh Long
buoi-dien|Bưởi Diễn|pomelos|55000|quả 1000 g|Hà Nội
xoai|Xoài cát Hòa Lộc|mango|85000|túi 1 kg|Tiền Giang
xoai-keo|Xoài keo|green mango|35000|túi 1 kg|Đồng Tháp
xoai-tuong|Xoài tượng|large green mango|40000|túi 1 kg|Khánh Hòa
chuoi|Chuối già|cavendish bananas|30000|nải 1200 g|Hưng Yên
chuoi-tieu|Chuối tiêu hồng|bananas bunch|35000|nải 1200 g|Hưng Yên
chuoi-su|Chuối sứ (chuối xiêm)|burro banana|25000|nải 1200 g|Tiền Giang
thanh-long|Thanh long ruột đỏ|red dragon fruit|40000|túi 1 kg|Bình Thuận
thanh-long-trang|Thanh long ruột trắng|dragon fruit|30000|túi 1 kg|Bình Thuận
thom|Thơm (dứa)|pineapple|20000|quả 1000 g|Tiền Giang
chanh|Chanh không hạt|limes|15000|túi 500 g|Long An
chanh-day|Chanh dây|passion fruit|35000|túi 500 g|Gia Lai
dua-hau|Dưa hấu|watermelon|45000|quả 2500 g|Long An
dua-luoi|Dưa lưới|cantaloupe melon|75000|quả 1500 g|Bình Dương
du-du|Đu đủ ruột đỏ|papaya|30000|quả 1200 g|Tiền Giang
oi|Ổi lê|guava fruit|30000|túi 1 kg|Hải Dương
man|Mận hậu Mộc Châu|plums|60000|túi 1 kg|Sơn La
vai|Vải thiều|lychee|60000|túi 1 kg|Bắc Giang
nhan|Nhãn lồng|longan fruit|55000|túi 1 kg|Hưng Yên
chom-chom|Chôm chôm|rambutan|40000|túi 1 kg|Bến Tre
mang-cut|Măng cụt|mangosteen|90000|túi 1 kg|Bến Tre
sau-rieng|Sầu riêng Ri6|durian|180000|quả 2500 g|Bến Tre
mit|Mít Thái múi|jackfruit|60000|hộp 500 g|Tiền Giang
na|Na (mãng cầu ta)|custard apple|70000|túi 1 kg|Lạng Sơn
mang-cau-xiem|Mãng cầu xiêm|soursop|60000|quả 1000 g|Tiền Giang
vu-sua|Vú sữa Lò Rèn|star apple|80000|túi 1 kg|Tiền Giang
hong-xiem|Hồng xiêm (sa-pô-chê)|sapodilla|40000|túi 1 kg|Hà Nội
khe|Khế ngọt|starfruit|30000|túi 1 kg|Tiền Giang
dua-xiem|Dừa xiêm xanh|green coconut|20000|trái 1 trái|Bến Tre
bo|Bơ sáp Đắk Lắk|avocado|60000|túi 1 kg|Đắk Lắk
roi|Roi (mận An Phước)|wax apple|45000|túi 1 kg|Bến Tre
tao-xanh-nt|Táo xanh Ninh Thuận|green jujube|35000|túi 1 kg|Ninh Thuận
dau-tay|Dâu tây Đà Lạt|strawberries|90000|hộp 500 g|Lâm Đồng
hong-gion|Hồng giòn Đà Lạt|fuyu persimmon|60000|túi 1 kg|Lâm Đồng
luu-vn|Lựu Phan Rang|pomegranate|70000|túi 1 kg|Ninh Thuận
nho-nt|Nho xanh Ninh Thuận|green grapes|70000|túi 1 kg|Ninh Thuận
coc|Cóc|ambarella|25000|túi 1 kg|Tiền Giang
me-xanh|Me xanh|tamarind pods|30000|túi 500 g|Tây Ninh
""",
    "nhap-khau": """
tao|Táo đỏ Mỹ|red apples|120000|túi 1 kg|Mỹ
tao-envy|Táo Envy New Zealand|envy apple|180000|túi 1 kg|New Zealand
tao-xanh|Táo xanh Granny Smith|granny smith apples|130000|túi 1 kg|Mỹ
tao-gala|Táo Gala Nam Phi|gala apples|90000|túi 1 kg|Nam Phi
nho|Nho xanh không hạt Úc|green seedless grapes|110000|hộp 500 g|Úc
nho-do|Nho đỏ không hạt|red seedless grapes|120000|hộp 500 g|Mỹ
nho-den|Nho đen không hạt|black grapes|130000|hộp 500 g|Úc
kiwi|Kiwi vàng New Zealand|golden kiwifruit|95000|hộp 4 quả|New Zealand
kiwi-xanh|Kiwi xanh|green kiwifruit|75000|hộp 6 quả|New Zealand
le|Lê Hàn Quốc|asian pear|90000|túi 2 quả|Hàn Quốc
le-xanh|Lê xanh Nam Phi|green pear|80000|túi 1 kg|Nam Phi
cam-uc|Cam Navel Úc|navel oranges|90000|túi 1 kg|Úc
cam-my|Cam Valencia Mỹ|valencia oranges|85000|túi 1 kg|Mỹ
quyt-uc|Quýt Úc|tangerines|95000|túi 1 kg|Úc
viet-quat|Việt quất|blueberries|120000|hộp 250 g|Peru
cherry|Cherry đỏ Mỹ|cherries|350000|hộp 500 g|Mỹ
dau-tay-han|Dâu tây Hàn Quốc|korean strawberry|250000|hộp 330 g|Hàn Quốc
chanh-vang|Chanh vàng|lemons|70000|túi 500 g|Nam Phi
luu|Lựu Ai Cập|pomegranates|110000|túi 1 kg|Ai Cập
man-uc|Mận đỏ Úc|red plums|150000|túi 500 g|Úc
dao|Đào vàng|yellow peaches|160000|túi 1 kg|Mỹ
mam-xoi|Mâm xôi|raspberries|150000|hộp 125 g|Mexico
bo-uc|Bơ Hass Úc|hass avocado|140000|túi 1 kg|Úc
hong-treo|Hồng treo gió|dried persimmons|250000|hộp 500 g|Nhật Bản
""",
    "trung": """
trung-ga|Trứng gà ta|chicken eggs|35000|vỉ 10 quả|Ba Vì, Hà Nội
trung-ga-cn|Trứng gà công nghiệp|brown eggs carton|30000|vỉ 10 quả|Đồng Nai
trung-ga-omega|Trứng gà omega-3|eggs in carton|45000|hộp 10 quả|Đồng Nai
trung-ga-ac|Trứng gà ác|small eggs basket|40000|hộp 10 quả|Hà Nam
trung-vit|Trứng vịt|duck eggs|32000|vỉ 10 quả|Hà Nội
trung-vit-muoi|Trứng vịt muối|salted duck eggs|40000|hộp 6 quả|Hà Nội
trung-cut|Trứng cút|quail eggs|30000|hộp 30 quả|Hà Nội
trung-bac-thao|Trứng vịt bắc thảo|century egg|45000|hộp 6 quả|Hà Nội
""",
    "dau-phu": """
dau-phu|Đậu phụ trắng|tofu blocks|12000|khay 400 g|Hà Nội
dau-hu-non|Đậu hũ non|silken tofu|10000|hộp 300 g|Hà Nội
dau-phu-chien|Đậu phụ chiên sẵn|fried tofu|18000|khay 400 g|Hà Nội
dau-phu-ky|Tàu hũ ky (váng đậu)|tofu skin|35000|gói 200 g|Hà Nội
dau-phu-trung|Đậu hũ trứng|egg tofu|15000|ống 300 g|Hà Nội
dau-phu-nhoi|Đậu phụ nhồi nấm|stuffed tofu|35000|khay 400 g|Hà Nội
dau-phu-thoi|Đậu phụ thối|fermented tofu|25000|hộp 300 g|Hà Nội
sua-dau-nanh|Sữa đậu nành nguyên chất|soy milk|20000|chai 1000 ml|Hà Nội
tuong-dau-phu|Tào phớ (đậu hũ nước đường)|douhua|20000|hộp 500 g|Hà Nội
""",
    "do-chay": """
gio-chay|Giò lụa chay|vegetarian sausage roll|45000|cây 500 g|Hà Nội
cha-chay|Chả chay nấm|vegetarian patties|40000|hộp 300 g|Hà Nội
nem-chay|Nem rán chay|vegetarian spring rolls|50000|hộp 20 cái|Hà Nội
mi-can|Mì căn (seitan)|seitan|30000|gói 400 g|TP. Hồ Chí Minh
cha-bong-chay|Chà bông chay|vegetarian floss|45000|hũ 150 g|TP. Hồ Chí Minh
xuc-xich-chay|Xúc xích chay|vegan sausages|55000|gói 400 g|TP. Hồ Chí Minh
suon-chay|Sườn non chay|soy protein chunks|35000|gói 200 g|TP. Hồ Chí Minh
thit-chay-kho|Thịt chay (đạm đậu nành)|textured vegetable protein|30000|gói 300 g|TP. Hồ Chí Minh
dau-hu-cuon|Đậu hũ cuộn lá lốt|tofu rolls|45000|hộp 10 cái|Hà Nội
tempeh|Tempeh đậu nành lên men|tempeh|50000|gói 250 g|Lâm Đồng
""",
    "gao": """
gao-st25-5|Gạo ST25|rice grains|180000|túi 5 kg|Sóc Trăng
gao-st25-2|Gạo ST25 túi nhỏ|jasmine rice|76000|túi 2 kg|Sóc Trăng
gao-st24|Gạo ST24|white rice bowl|160000|túi 5 kg|Sóc Trăng
gao-jasmine|Gạo Jasmine|long grain rice|120000|túi 5 kg|Long An
gao-tam-thom|Gạo tám thơm Điện Biên|uncooked rice|130000|túi 5 kg|Điện Biên
gao-nang-hoa|Gạo Nàng Hoa|rice sack|125000|túi 5 kg|Long An
gao-lut|Gạo lứt đỏ|red rice|70000|túi 2 kg|Sóc Trăng
gao-lut-den|Gạo lứt đen|black rice|80000|túi 2 kg|Điện Biên
gao-tim-than|Gạo tím than|purple rice|85000|túi 2 kg|Điện Biên
nep|Nếp cái hoa vàng|glutinous rice|84000|túi 2 kg|Nam Định
nep-nuong|Nếp nương Điện Biên|sticky rice grains|90000|túi 2 kg|Điện Biên
gao-mam|Gạo mầm (gạo nảy mầm)|germinated brown rice|95000|túi 2 kg|Đồng Tháp
""",
    "ngu-coc-bot": """
yen-mach|Yến mạch cán dẹt|rolled oats|55000|túi 500 g|Úc
granola|Granola hạt & trái cây|granola|90000|túi 400 g|Việt Nam
quinoa|Hạt diêm mạch (quinoa)|quinoa seeds|120000|túi 500 g|Peru
hat-ke|Hạt kê|millet grains|45000|túi 500 g|Hà Giang
bot-mi|Bột mì đa dụng|wheat flour|25000|túi 1 kg|Việt Nam
bot-nang|Bột năng|tapioca starch|20000|túi 500 g|Tây Ninh
bot-gao|Bột gạo tẻ|rice flour|18000|túi 500 g|Việt Nam
bot-nep|Bột nếp|glutinous rice flour|22000|túi 500 g|Việt Nam
bot-chien-gion|Bột chiên giòn|tempura flour|18000|gói 500 g|Việt Nam
ngu-coc-dinh-duong|Bột ngũ cốc dinh dưỡng|cereal powder|80000|hộp 500 g|Việt Nam
bot-bap|Bột bắp|corn starch|20000|gói 400 g|Việt Nam
""",
    "bun-mien": """
mien|Miến dong|glass noodles|40000|gói 500 g|Bắc Kạn
bun-kho|Bún khô|dried rice vermicelli|25000|gói 500 g|Hà Nội
pho-kho|Bánh phở khô|dried rice noodles|30000|gói 500 g|Nam Định
hu-tieu|Hủ tiếu khô|rice sticks|30000|gói 500 g|Sa Đéc
mi-gao-lut|Mì gạo lứt|brown rice noodles|45000|gói 500 g|Việt Nam
banh-da-nem|Bánh đa nem|rice paper|20000|gói 300 g|Hà Nội
banh-trang|Bánh tráng cuốn|rice paper sheets|18000|gói 300 g|Tây Ninh
mi-chay|Mì ăn liền chay|instant noodles|60000|thùng 10 gói|Việt Nam
nui|Nui rau củ|pasta shells|25000|gói 400 g|Việt Nam
mi-spaghetti|Mì Ý spaghetti|spaghetti|40000|gói 500 g|Ý
banh-da-do|Bánh đa đỏ Hải Phòng|red rice noodles|30000|gói 500 g|Hải Phòng
""",
    "hat-dau": """
dau-xanh|Đậu xanh cà vỏ|mung beans|35000|gói 500 g|Hưng Yên
dau-den|Đậu đen xanh lòng|black beans|30000|gói 500 g|Hưng Yên
dau-do|Đậu đỏ|red beans adzuki|35000|gói 500 g|Hưng Yên
dau-nanh|Đậu nành hạt|soybeans|30000|gói 500 g|Hà Giang
dau-ga|Đậu gà|chickpeas|55000|gói 500 g|Úc
dau-lang|Đậu lăng đỏ|red lentils|50000|gói 500 g|Canada
dau-phong|Đậu phộng (lạc) nhân|peanuts|35000|gói 500 g|Nghệ An
hat-dieu|Hạt điều rang muối|cashew nuts|95000|hũ 250 g|Bình Phước
hanh-nhan|Hạnh nhân|almonds|120000|hũ 250 g|Mỹ
oc-cho|Óc chó|walnuts|140000|hũ 250 g|Mỹ
macca|Hạt mắc ca|macadamia nuts|160000|hũ 250 g|Đắk Lắk
hat-bi|Hạt bí xanh|pumpkin seeds|70000|hũ 250 g|Việt Nam
huong-duong|Hạt hướng dương|sunflower seeds|40000|gói 300 g|Việt Nam
hat-chia|Hạt chia|chia seeds|80000|gói 300 g|Úc
me-den|Mè (vừng) đen|black sesame seeds|35000|gói 200 g|Nghệ An
me-trang|Mè (vừng) trắng|white sesame seeds|35000|gói 200 g|Nghệ An
hat-sen|Hạt sen khô|dried lotus seeds|90000|gói 300 g|Đồng Tháp
hat-de|Hạt dẻ Trùng Khánh|chestnuts|120000|gói 500 g|Cao Bằng
""",
    "say-kho": """
mang-kho|Măng khô|dried bamboo shoots|80000|gói 300 g|Lạng Sơn
tao-do|Táo đỏ khô|dried jujube|60000|gói 300 g|Trung Quốc
ky-tu|Kỷ tử|goji berries|70000|gói 200 g|Ninh Hạ
long-nhan|Long nhãn sấy|dried longan|90000|gói 300 g|Hưng Yên
nho-kho|Nho khô|raisins|60000|hũ 300 g|Mỹ
cha-la|Chà là sấy|dates fruit|90000|hộp 500 g|Ả Rập Xê Út
mit-say|Mít sấy giòn|dried jackfruit chips|45000|gói 200 g|Đồng Tháp
chuoi-say|Chuối sấy dẻo|dried bananas|35000|gói 250 g|Bến Tre
khoai-lang-say|Khoai lang sấy|sweet potato chips|40000|gói 250 g|Đà Lạt
xoai-say|Xoài sấy dẻo|dried mango|60000|gói 250 g|Nha Trang
rong-bien|Rong biển cuộn cơm|nori sheets|40000|gói 10 lá|Hàn Quốc
rong-bien-kho|Rong biển nấu canh|dried seaweed|30000|gói 100 g|Hàn Quốc
mo-say|Mơ sấy|dried apricots|90000|hũ 300 g|Thổ Nhĩ Kỳ
nam-mu-say|Hạt điều sấy mật ong|honey roasted nuts|110000|hũ 250 g|Bình Phước
""",
    "nuoc-cham": """
nuoc-mam|Nước mắm chay|soy sauce bottle|35000|chai 500 ml|Việt Nam
xi-dau|Xì dầu (nước tương)|soy sauce|25000|chai 500 ml|Việt Nam
nuoc-tuong-nam|Nước tương nấm|mushroom soy sauce|40000|chai 500 ml|Việt Nam
dau-hao|Dầu hào chay|vegetarian oyster sauce|32000|chai 350 ml|Việt Nam
tuong-ban|Tương Bần|soybean paste vietnamese|30000|chai 500 ml|Hưng Yên
nuoc-cot-dua|Nước cốt dừa|coconut milk|25000|hộp 400 ml|Bến Tre
xi-dau-den|Xì dầu đen (hắc xì dầu)|dark soy sauce|35000|chai 500 ml|Việt Nam
""",
    "dau-an-giam": """
dau-an|Dầu ăn đậu nành|cooking oil bottle|55000|chai 1000 ml|Việt Nam
dau-huong-duong|Dầu hướng dương|sunflower oil|75000|chai 1000 ml|Nga
dau-lac|Dầu lạc nguyên chất|peanut oil|90000|chai 1000 ml|Nghệ An
dau-olive|Dầu ô liu nguyên chất|olive oil|180000|chai 500 ml|Tây Ban Nha
dau-me|Dầu mè|sesame oil|60000|chai 250 ml|Việt Nam
dau-gac|Dầu gấc|gac oil|80000|chai 100 ml|Hải Dương
giam-gao|Giấm gạo|rice vinegar|15000|chai 500 ml|Việt Nam
giam-tao|Giấm táo|apple cider vinegar|80000|chai 500 ml|Mỹ
dau-dua|Dầu dừa nguyên chất|coconut oil|90000|chai 500 ml|Bến Tre
""",
    "gia-vi-kho": """
tieu|Tiêu đen hạt|black peppercorns|30000|hũ 100 g|Đắk Lắk
tieu-trang|Tiêu trắng xay|white pepper|40000|hũ 100 g|Đắk Lắk
muoi|Muối biển|sea salt|12000|gói 500 g|Ninh Thuận
muoi-hong|Muối hồng Himalaya|himalayan salt|60000|hũ 300 g|Pakistan
duong|Đường mía|cane sugar|28000|gói 1000 g|Việt Nam
duong-thot-not|Đường thốt nốt|palm sugar|60000|gói 500 g|An Giang
mat-ong|Mật ong hoa nhãn|honey jar|120000|chai 500 ml|Hưng Yên
hat-nem|Hạt nêm rau củ|vegetable seasoning|38000|gói 400 g|Việt Nam
hat-nem-nam|Hạt nêm nấm hương|mushroom seasoning|45000|gói 400 g|Việt Nam
bot-ca-ri|Bột cà ri|curry powder|20000|gói 100 g|Ấn Độ
ngu-vi-huong|Ngũ vị hương|five spice powder|15000|gói 50 g|Việt Nam
que|Quế thanh|cinnamon sticks|25000|gói 100 g|Yên Bái
hoi|Hoa hồi|star anise|35000|gói 100 g|Lạng Sơn
thao-qua|Thảo quả|black cardamom|40000|gói 100 g|Lào Cai
bot-nghe|Bột nghệ|turmeric powder|25000|hũ 100 g|Hưng Yên
bot-ot|Ớt bột|chili powder|20000|hũ 100 g|Việt Nam
la-nguyet-que|Lá nguyệt quế|bay leaves|20000|gói 30 g|Việt Nam
hat-dieu-mau|Hạt điều màu|annatto seeds|15000|gói 100 g|Bình Phước
bot-toi|Bột tỏi|garlic powder|30000|hũ 100 g|Việt Nam
""",
    "tuong-sot": """
me|Me chua vắt|tamarind paste|12000|hộp 200 g|Tây Ninh
tuong-ot|Tương ớt|chili sauce bottle|20000|chai 500 ml|Việt Nam
tuong-ca|Tương cà|ketchup|22000|chai 500 ml|Việt Nam
tuong-den|Tương đen|hoisin sauce|30000|chai 300 ml|Việt Nam
sa-te|Sa tế chay|chili oil|25000|hũ 200 g|Việt Nam
chao|Chao trắng|fermented bean curd|25000|hũ 250 g|Việt Nam
sot-mayonnaise|Sốt mayonnaise chay|vegan mayonnaise|50000|chai 300 ml|Việt Nam
mu-tat|Mù tạt vàng|yellow mustard|40000|chai 250 ml|Mỹ
sot-me|Sốt me|tamarind sauce|30000|chai 300 ml|Việt Nam
tuong-mien|Tương miso|miso paste|70000|hũ 400 g|Nhật Bản
sot-ca-ri|Sốt cà ri chay|curry sauce|45000|hũ 300 g|Thái Lan
mam-tom-chay|Mắm nêm chay|fermented bean paste|35000|hũ 250 g|Việt Nam
dua-cai-muoi|Dưa cải muối|pickled mustard greens|25000|hộp 500 g|Hà Nội
ca-phao-muoi|Cà pháo muối|pickled eggplant|25000|hộp 500 g|Hà Nội
kim-chi|Kim chi cải thảo chay|kimchi|50000|hộp 500 g|Hàn Quốc
""",
}

# ------------------------------------------------------------------ biến thể
BRANDS = ["Vườn Xanh", "Đất Việt", "Quê Nhà", "Mộc Sơn", "An Lạc"]
ALT_ORIGIN = {
    "Lâm Đồng": "Mộc Châu, Sơn La", "Gia Lâm, Hà Nội": "Đông Anh, Hà Nội", "Đông Anh, Hà Nội": "Mê Linh, Hà Nội",
    "Hưng Yên": "Hải Dương", "Tiền Giang": "Bến Tre", "Long An": "Tiền Giang", "Sóc Trăng": "Bạc Liêu",
}


def _h(*parts: str) -> int:
    return int(hashlib.md5("|".join(parts).encode()).hexdigest(), 16)


def r500(x: float) -> int:
    return int(math.floor(x / 500 + 0.5) * 500)


def parse_pack(s: str) -> tuple[str, float, str]:
    sell, num, unit = s.split(" ", 2)
    return sell, float(num), unit


def fmt_size(n: float, unit: str) -> str:
    if unit == "g" and n >= 1000:
        return f"{n / 1000:g} kg"
    if unit == "ml" and n >= 1000:
        return f"{n / 1000:g} lít"
    return f"{n:g} {unit}"


# mỗi kiểu: danh sách (hậu tố key, nhãn thêm vào tên, hệ số quy cách, hệ số giá, chứng nhận, đổi xuất xứ, thương hiệu)
VARIANTS = {
    "leaf": [("", "", 1, 1, [], False, None), ("vietgap", "VietGAP", 1, 1.25, ["VietGAP"], False, None),
             ("huu-co", "hữu cơ", 1, 1.7, ["Hữu cơ PGS"], False, None)],
    "herb": [("", "", 1, 1, [], False, None), ("huu-co", "hữu cơ", 1, 1.6, ["Hữu cơ PGS"], False, None),
             ("lon", "", 2, 1.8, [], False, None)],
    "sprout": [("", "", 1, 1, [], False, None), ("huu-co", "hữu cơ", 1, 1.5, ["Hữu cơ PGS"], False, None),
               ("lon", "", 2, 1.8, [], False, None)],
    "produce": [("", "", 1, 1, [], False, None), ("lon", "", 2, 1.85, [], False, None),
                ("vietgap", "VietGAP", 1, 1.25, ["VietGAP"], True, None)],
    "mushroom": [("", "", 1, 1, [], False, None), ("lon", "", 2, 1.85, [], False, None),
                 ("huu-co", "hữu cơ", 1, 1.5, ["Hữu cơ PGS"], False, None)],
    "fruit": [("", "", 1, 1, [], False, None), ("loai-1", "loại 1 (quả to)", 1, 1.3, [], False, None),
              ("lon", "", 2, 1.85, [], False, None)],
    "import": [("", "", 1, 1, [], False, None), ("lon", "", 2, 1.9, [], False, None),
               ("hop-qua", "hộp quà", 2, 2.2, [], False, None)],
    "egg": [("", "", 1, 1, [], False, None), ("lon", "", 3, 2.8, [], False, None)],
    "tofu": [("", "", 1, 1, [], False, None), ("lon", "", 2, 1.85, [], False, None)],
    "rice": [("", "", 1, 1, [], False, None), ("huu-co", "hữu cơ", 1, 1.4, ["Hữu cơ"], False, None),
             ("b2", "", 1, 0.95, [], False, 1)],
    "dry": [("", "", 1, 1, [], False, 0), ("b2", "", 1, 0.92, [], False, 1), ("lon", "", 2, 1.85, [], False, 0)],
    "sauce": [("", "", 1, 1, [], False, 0), ("b2", "", 1, 0.9, [], False, 1), ("b3", "", 1, 1.15, [], False, 2),
              ("lon", "", 2, 1.85, [], False, 0)],
    "single": [("", "", 1, 1, [], False, None)],
}


def expand() -> list[dict]:
    """Trả danh sách SKU (dict) theo thứ tự ổn định."""
    out, seen_keys = [], set()
    for cat, block in BASE.items():
        sup, storage, shelf, kind = KINDS[cat]
        for line in block.strip().splitlines():
            key, name, query, price, pack, origin = [x.strip() for x in line.split("|")]
            sell, size, unit = parse_pack(pack)
            for suffix, label, kmul, pmul, certs, alt, brand in VARIANTS[kind]:
                vkey = key if not suffix else f"{key}-{suffix}"
                if vkey in seen_keys:
                    continue
                seen_keys.add(vkey)
                vsize = size * kmul
                vorigin = ALT_ORIGIN.get(origin, origin) if alt else origin
                vname = name
                if brand is not None:
                    vname = f"{name} {BRANDS[(_h(key) + brand) % len(BRANDS)]}"
                if label:
                    vname = f"{vname} {label}"
                if kmul != 1 and unit not in ("quả", "trái", "cái", "gói", "lá"):
                    vname = f"{vname} {fmt_size(vsize, unit)}"
                elif kmul != 1:
                    vname = f"{vname} ({vsize:g} {unit})"
                vprice = r500(int(price) * pmul * (0.97 + (_h(vkey) % 7) / 100))
                if not suffix:
                    vprice = int(price)  # giữ giá gốc của mã cũ
                out.append({
                    "key": vkey, "baseKey": key, "name": vname, "category": cat, "supplier": sup,
                    "packSize": vsize if vsize != int(vsize) else int(vsize), "packUnit": unit, "sellUnit": sell,
                    "price": vprice, "origin": vorigin, "certifications": certs, "storage": storage, "shelf": shelf,
                    "imageQuery": query, "variantIndex": len([o for o in out if o["baseKey"] == key]),
                })
    return out


# ------------------------------------------------------------------ 50 set nấu ăn gia đình (chay)
# key | tên | danh mục con | số người | [(mã sản phẩm, số gói)] | từ khoá ảnh
SETS = [
    ("set-mam-com-chay-1", "Mâm cơm chay: canh rau ngót, đậu sốt cà, rau muống xào tỏi", "mam-com", 4,
     [("rau-ngot", 1), ("dau-phu", 2), ("ca-chua", 1), ("rau-muong", 1), ("toi", 1), ("hanh-la", 1)], "vietnamese vegetarian meal"),
    ("set-mam-com-chay-2", "Mâm cơm chay: canh bí đỏ, nấm kho tiêu, cải ngọt luộc", "mam-com", 4,
     [("bi-do", 1), ("nam-dui-ga", 1), ("tieu", 1), ("cai-ngot", 1), ("hanh-la", 1)], "vegetarian rice meal"),
    ("set-mam-com-chay-3", "Mâm cơm chay: canh chua chay, đậu phụ chiên sả, dưa leo", "mam-com", 4,
     [("bo-canh-chua", 1), ("dau-phu", 2), ("sa", 1), ("dua-leo", 1), ("ot", 1)], "vietnamese home meal"),
    ("set-mam-com-chay-4", "Mâm cơm chay: canh cải xanh gừng, trứng chiên, đậu cô-ve xào", "mam-com", 4,
     [("cai-xanh", 1), ("gung", 1), ("trung-ga", 1), ("dau-cove", 1), ("toi", 1)], "family dinner rice dishes"),
    ("set-mam-com-chay-5", "Mâm cơm chay: canh mồng tơi mướp, cà tím om đậu, rau lang luộc", "mam-com", 4,
     [("mong-toi", 1), ("muop", 1), ("ca-tim", 1), ("dau-phu", 1), ("rau-lang", 1), ("tia-to", 1)], "eggplant tofu dish"),
    ("set-mam-com-chay-6", "Mâm cơm chay: canh rau dền, trứng đúc thịt chay, bắp cải luộc", "mam-com", 4,
     [("rau-den", 1), ("trung-ga", 1), ("thit-chay-kho", 1), ("bap-cai", 1), ("hanh-la", 1)], "asian vegetarian dinner"),
    ("set-mam-com-chay-7", "Mâm cơm chay: canh bí xanh nấm, đậu phụ sốt nấm, su su xào", "mam-com", 4,
     [("bi-xanh", 1), ("nam-rom", 1), ("dau-phu", 2), ("nam-huong-tuoi", 1), ("su-su", 1)], "tofu mushroom sauce"),
    ("set-mam-com-chay-8", "Mâm cơm chay: canh khoai sọ, chả nấm, rau cải chíp xào", "mam-com", 4,
     [("khoai-so", 1), ("cha-chay", 1), ("cai-chip", 1), ("toi", 1), ("rau-ram", 1)], "vegetarian lunch tray"),
    ("set-mam-com-chay-9", "Mâm cơm chay: canh đu đủ, mì căn kho, súp lơ xào", "mam-com", 4,
     [("du-du", 1), ("mi-can", 1), ("sup-lo-xanh", 1), ("ca-rot", 1), ("toi", 1)], "braised seitan"),
    ("set-mam-com-chay-10", "Mâm cơm chay: canh rau má đậu xanh, đậu hũ non sốt, dưa cải", "mam-com", 4,
     [("rau-ma", 1), ("dau-xanh", 1), ("dau-hu-non", 2), ("dua-cai-muoi", 1)], "silken tofu dish"),
    ("set-mam-com-2-nguoi-1", "Mâm cơm 2 người: canh cà chua trứng, rau muống luộc", "mam-com", 2,
     [("ca-chua", 1), ("trung-ga", 1), ("rau-muong", 1), ("hanh-la", 1)], "tomato egg soup"),
    ("set-mam-com-2-nguoi-2", "Mâm cơm 2 người: đậu phụ rán, canh cải, dưa leo", "mam-com", 2,
     [("dau-phu", 1), ("cai-ngot", 1), ("dua-leo", 1)], "fried tofu rice"),
    ("set-mam-com-2-nguoi-3", "Mâm cơm 2 người: nấm xào rau củ, canh rau ngót", "mam-com", 2,
     [("nam-bao-ngu", 1), ("rau-cu-xao", 1), ("rau-ngot", 1)], "stir fried mushrooms vegetables"),
    ("set-mam-com-2-nguoi-4", "Mâm cơm 2 người: khổ qua nhồi đậu, canh bí", "mam-com", 2,
     [("kho-qua", 1), ("dau-phu", 1), ("moc-nhi", 1), ("bi-xanh", 1)], "stuffed bitter melon"),
    ("set-mam-com-2-nguoi-5", "Mâm cơm 2 người: trứng hấp nấm, cải thìa xào tỏi", "mam-com", 2,
     [("trung-ga", 1), ("nam-huong-tuoi", 1), ("cai-thia", 1), ("toi", 1)], "steamed egg custard"),
    ("set-mam-com-6-nguoi", "Mâm cơm 6 người: canh nấm, đậu phụ nhồi, rau xào thập cẩm, trứng cuộn", "mam-com", 6,
     [("nam-rom", 2), ("dau-phu-nhoi", 2), ("rau-cu-xao", 2), ("trung-ga", 1), ("hanh-la", 2)], "vegetarian feast table"),
    ("set-mam-com-gio", "Mâm cỗ chay ngày giỗ: giò chay, nem chay, xôi gấc, canh măng", "mam-com", 6,
     [("gio-chay", 1), ("nem-chay", 1), ("nep", 1), ("mang-kho", 1), ("nam-huong", 1)], "vietnamese ceremonial vegetarian feast"),
    ("set-mam-com-ram", "Mâm cơm chay rằm: canh nấm hạt sen, đậu phụ kho, rau luộc chấm kho quẹt chay", "mam-com", 4,
     [("hat-sen", 1), ("nam-huong-tuoi", 1), ("dau-phu", 2), ("bap-cai", 1), ("cai-ngot", 1)], "buddhist vegetarian meal"),
    ("set-lau-nam", "Set lẩu nấm thập cẩm", "set-lau", 4,
     [("nam-kim-cham", 2), ("nam-dui-ga", 1), ("nam-huong-tuoi", 1), ("nam-hai-san", 1), ("bo-lau-rau", 1), ("dau-phu", 1)], "mushroom hot pot"),
    ("set-lau-thai-chay", "Set lẩu Thái chay", "set-lau", 4,
     [("sa", 1), ("la-chanh", 1), ("rieng", 1), ("nam-rom", 1), ("dau-phu-chien", 1), ("rau-nhung-lau", 1), ("ca-chua", 1)], "thai hot pot"),
    ("set-lau-rau", "Set lẩu rau củ thanh đạm", "set-lau", 4,
     [("bo-lau-rau", 1), ("ngo-non", 1), ("ca-rot", 1), ("cai-thao", 1), ("dau-phu", 1)], "vegetable hot pot"),
    ("set-lau-kim-chi", "Set lẩu kim chi chay", "set-lau", 4,
     [("kim-chi", 1), ("nam-kim-cham", 2), ("dau-phu", 2), ("cai-thao", 1), ("hanh-la", 1)], "kimchi hot pot"),
    ("set-lau-mam-chay", "Set lẩu mắm chay miền Tây", "set-lau", 4,
     [("mam-tom-chay", 1), ("ca-tim", 1), ("rau-muong", 1), ("bong-bi", 1), ("dau-phu-chien", 1), ("sa", 1)], "mekong delta hot pot"),
    ("set-lau-nam-dong-co", "Set lẩu nấm đông cô hạt sen", "set-lau", 4,
     [("nam-dong-co", 1), ("hat-sen", 1), ("tao-do", 1), ("ky-tu", 1), ("cai-thao", 1), ("nam-kim-cham", 1)], "chinese mushroom soup"),
    ("set-lau-ca-ri", "Set lẩu cà ri chay", "set-lau", 4,
     [("sot-ca-ri", 1), ("khoai-lang", 1), ("ca-rot", 1), ("nuoc-cot-dua", 1), ("mi-can", 1), ("rau-muong", 1)], "vegetable curry pot"),
    ("set-lau-dau-hu", "Set lẩu đậu hũ cà chua", "set-lau", 4,
     [("dau-phu", 2), ("ca-chua", 2), ("hanh-la", 1), ("rau-nhung-lau", 1), ("bun-kho", 1)], "tofu tomato hot pot"),
    ("set-lau-nho-2-nguoi", "Set lẩu nấm mini 2 người", "set-lau", 2,
     [("nam-kim-cham", 1), ("nam-bao-ngu", 1), ("rau-nhung-lau", 1), ("dau-phu", 1)], "small hot pot"),
    ("set-lau-mien-tay", "Set lẩu chua chay miền Tây", "set-lau", 4,
     [("bo-canh-chua", 2), ("thom", 1), ("me", 1), ("dau-phu-chien", 1), ("rau-om", 1), ("bun-kho", 1)], "sour hot pot"),
    ("set-pho-chay", "Set phở chay nấm", "set-mon", 4,
     [("pho-kho", 1), ("nam-huong-tuoi", 1), ("hanh-tay", 1), ("que", 1), ("hoi", 1), ("hung-que", 1), ("gia-do", 1)], "vegetarian pho"),
    ("set-bun-rieu-chay", "Set bún riêu chay", "set-mon", 4,
     [("bun-kho", 1), ("ca-chua", 2), ("dau-phu", 2), ("rau-muong", 1), ("me", 1)], "bun rieu"),
    ("set-bun-hue-chay", "Set bún Huế chay", "set-mon", 4,
     [("bun-kho", 1), ("sa", 1), ("gio-chay", 1), ("bot-ot", 1), ("gia-do", 1), ("rau-ram", 1)], "spicy noodle soup"),
    ("set-mien-xao", "Set miến xào rau củ", "set-mon", 3,
     [("mien", 1), ("ca-rot", 1), ("moc-nhi", 1), ("nam-huong", 1), ("bap-cai", 1)], "stir fried glass noodles"),
    ("set-nem-ran", "Set tự cuốn nem rán chay", "set-mon", 4,
     [("banh-da-nem", 1), ("cu-dau", 1), ("ca-rot", 1), ("moc-nhi", 1), ("mien", 1), ("dau-phu", 1)], "spring rolls preparation"),
    ("set-goi-cuon", "Set gỏi cuốn chay", "set-mon", 4,
     [("banh-trang", 1), ("bun-kho", 1), ("rau-song-tron", 1), ("dau-phu-chien", 1), ("tuong-den", 1)], "fresh spring rolls"),
    ("set-com-chien", "Set cơm chiên rau củ", "set-mon", 3,
     [("gao-st25-2", 1), ("ca-rot", 1), ("dau-ha-lan", 1), ("bap-ngot", 1), ("trung-ga", 1)], "vegetable fried rice"),
    ("set-chao-nam", "Set cháo nấm hạt sen", "set-mon", 4,
     [("nep", 1), ("nam-huong-tuoi", 1), ("hat-sen", 1), ("ca-rot", 1), ("hanh-la", 1)], "mushroom congee"),
    ("set-canh-chua-chay", "Set canh chua chay", "set-mon", 4,
     [("bo-canh-chua", 1), ("dau-phu-chien", 1), ("me", 1)], "sour soup"),
    ("set-ca-ri-chay", "Set cà ri chay khoai lang", "set-mon", 4,
     [("khoai-lang", 1), ("ca-rot", 1), ("nuoc-cot-dua", 1), ("bot-ca-ri", 1), ("mi-can", 1)], "vegetarian curry"),
    ("set-salad", "Set salad rau mầm sốt mè", "set-mon", 2,
     [("mam-cai", 1), ("xa-lach-romaine", 1), ("ca-chua-bi", 1), ("me-trang", 1)], "salad bowl"),
    ("set-banh-xeo", "Set bánh xèo chay", "set-mon", 4,
     [("bot-gao", 1), ("nuoc-cot-dua", 1), ("gia-do", 1), ("nam-rom", 1), ("rau-song-tron", 1)], "banh xeo"),
    ("set-xoi-gac", "Set xôi gấc", "set-mon", 4,
     [("nep", 1), ("dau-gac", 1), ("dau-xanh", 1)], "red sticky rice"),
    ("set-che-dau", "Set chè đậu đỏ nước cốt dừa", "set-mon", 4,
     [("dau-do", 1), ("nuoc-cot-dua", 1), ("duong", 1)], "red bean dessert"),
    ("set-mi-y", "Set mì Ý sốt cà chua nấm", "set-mon", 3,
     [("mi-spaghetti", 1), ("ca-chua", 1), ("nam-mo", 1), ("hanh-tay", 1), ("huong-thao", 1)], "spaghetti tomato sauce"),
    ("set-dau-phu-tu-xuyen", "Set đậu phụ Tứ Xuyên chay", "set-mon", 3,
     [("dau-phu", 2), ("sa-te", 1), ("nam-huong-tuoi", 1), ("hanh-la", 1)], "mapo tofu"),
    ("set-rau-cu-luoc", "Set rau củ luộc chấm kho quẹt chay", "set-mon", 4,
     [("cu-qua-hap", 1), ("dau-bap", 1), ("bap-cai", 1), ("nuoc-tuong-nam", 1)], "boiled vegetables platter"),
    ("set-canh-ham", "Set canh rau củ hầm", "set-mon", 4,
     [("canh-rau-thap-cam", 1), ("khoai-tay", 1), ("cu-cai", 1), ("ngo-nep", 1)], "vegetable stew"),
    ("set-an-dam", "Set ăn dặm rau củ cho bé", "set-mon", 2,
     [("bi-do", 1), ("ca-rot", 1), ("khoai-lang", 1), ("yen-mach", 1)], "baby food vegetables"),
    ("set-eat-clean", "Set eat clean 3 ngày", "set-mon", 1,
     [("gao-lut", 1), ("cai-kale", 1), ("ca-chua-bi", 1), ("trung-ga", 1), ("hat-chia", 1), ("bo", 1)], "healthy meal prep"),
    ("set-nuoc-ep", "Set rau củ ép nước 5 ngày", "set-mon", 1,
     [("ca-rot", 2), ("cu-den", 1), ("can-tay", 1), ("tao-xanh", 1), ("gung", 1)], "vegetable juice"),
    ("set-trai-cay-gia-dinh", "Set trái cây gia đình tuần này", "set-mon", 4,
     [("cam-sanh", 1), ("chuoi", 1), ("thanh-long", 1), ("tao", 1), ("oi", 1)], "fruit basket"),
]
