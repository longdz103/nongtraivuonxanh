# DA — Phân tích dữ liệu

| Đường dẫn | Nội dung |
|---|---|
| `scripts/build_seed.py` | Sinh dữ liệu mẫu (chỉ thư viện chuẩn, `random.seed(14)` → lần nào chạy cũng ra cùng dữ liệu) |
| `data/seed/*.json` | Dữ liệu mẫu đã sinh — FE mock và BE `scripts/seed.py` cùng đọc |
| `sql/schema.sql` | Lược đồ MySQL 8 (sinh từ model BE: `cd BE && python -m scripts.dump_schema`) |
| `sql/queries/*.sql` | Truy vấn KPI / báo cáo / đối chiếu — QA dùng để so với số trên giao diện |
| `docs/kpi-dictionary.md` | Từ điển KPI: định nghĩa, công thức, nguồn bảng, ngưỡng cảnh báo |
| `docs/dashboard-spec.md` | Đặc tả dashboard admin + báo cáo |
| `docs/data-dictionary.md` | Từ điển dữ liệu theo nhóm bảng, quy ước tiền/thời gian |
| `docs/erd.md` | ERD Mermaid (sinh tự động) |
| `docs/seed-data.md` | Mô tả bộ dữ liệu mẫu, các "bẫy" cố ý để demo ngoại lệ |

## Sinh lại dữ liệu mẫu

```bash
python DA/scripts/build_seed.py                    # hồ sơ nông sản (mặc định)
python DA/scripts/build_seed.py --profile=sieu-thi # hồ sơ siêu thị tổng hợp (khi đề bị đổi, mục 18.7)
cd FE && npm run sync-seed                         # chép sang FE/src/services/mock/data
cd BE && python -m scripts.seed                    # nạp vào MySQL (sau alembic upgrade head)
```

Mốc thời gian của seed là **18/10/2026 07:00 (giờ VN)**. FE mock tự dời toàn bộ ngày tháng về "hôm nay" khi nạp,
nên dashboard luôn có dữ liệu 60 ngày gần nhất.

## Quy ước

- Tiền: số nguyên **VND**, không có phần lẻ (BIGINT).
- Thời gian: lưu UTC trong MySQL (`DATETIME`), báo cáo nhóm theo **giờ Việt Nam** — dùng `CONVERT_TZ(col, '+00:00', '+07:00')`.
- Doanh thu ghi nhận khi đơn **DELIVERED** (BR-FIN-06), theo `orders.delivered_at`.
- Doanh thu thuần dòng hàng = `order_items.line_total − order_items.vat_amount` (giá bán đã gồm thuế; hộ KD dưới ngưỡng thuế suất 0%).
- Mọi truy vấn có tham số `:from` (bao gồm) và `:to` (không bao gồm).
