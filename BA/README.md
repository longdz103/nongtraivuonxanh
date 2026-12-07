# BA — Phân tích nghiệp vụ

Nguồn sự thật: **`tai-lieu/dinh-huong-v0.12.md`** (bản Markdown của `Tai-lieu-dinh-huong-web-v0.12.docx`).
Các file trong `yeu-cau/`, `quy-tac/`, `quyet-dinh/` có dòng *"Sinh tự động"* được tạo lại bằng:

```bash
python BA/scripts/extract_from_spec.py     # chỉ cần Python 3, không cài thêm gì
```

| Thư mục / file | Nội dung | Người dùng chính |
|---|---|---|
| `tai-lieu/` | Tài liệu định hướng v0.12 (docx gốc + md) | cả nhóm |
| `yeu-cau/functional-requirements.md` | 28 yêu cầu chức năng FR-01…FR-28 *(sinh tự động)* | FE, BE, QA |
| `yeu-cau/nfr.md` | Yêu cầu phi chức năng NFR-* *(sinh tự động)* | FE, BE, QA, DevOps |
| `yeu-cau/user-stories.md` | User story + Given/When/Then cho luồng Must | FE, BE, QA |
| `yeu-cau/use-cases.md` | Đặc tả use case UC-01…UC-12 | FE, BE, QA |
| `yeu-cau/moscow.md` | Cắt phạm vi 8 tuần (Must/Should/Could/Won't) và trạng thái FE | cả nhóm |
| `quy-tac/business-rules.md` | Quy tắc nghiệp vụ BR-* *(sinh tự động)* | BE |
| `quy-tac/state-machines.md` | Máy trạng thái đơn hàng, thanh toán, đổi trả, phiếu (Mermaid) | FE, BE, QA |
| `quyet-dinh/decision-log.md` | DEC-01…DEC-23 *(sinh tự động)* | cả nhóm |
| `ux/sitemap.md` | Sitemap cửa hàng + back-office, khớp router FE | FE, QA |
| `noi-dung/*.md` | Nội dung trang chính sách, FAQ (DA seed đọc vào) | DA, FE |

## Quy trình thay đổi yêu cầu

1. Sửa tài liệu định hướng (docx) → xuất lại Markdown (`pandoc -t gfm`) vào `tai-lieu/dinh-huong-v0.12.md`.
2. Chạy `extract_from_spec.py` → commit cả file sinh ra (diff cho thấy yêu cầu nào đổi).
3. Ghi quyết định mới vào bảng DEC trong tài liệu gốc, mở issue gắn nhãn `change-request`.
4. QA cập nhật `QA/traceability-matrix.md` và test case liên quan.

## Thuật ngữ

| Từ | Nghĩa trong dự án |
|---|---|
| Quầy | Danh mục cấp 1 (Rau củ, Trái cây, Gạo – ngũ cốc…) |
| Phiên chợ | Khung flash sale cố định: Chợ sáng 06–09h, Chợ chiều 15–18h, Chợ tối muộn 20–22h |
| Khả dụng | Tồn vật lý − đang giữ − chờ hủy (mục 19.1) |
| FEFO | Lô hết hạn trước xuất trước |
| PBH | Phiếu bán hàng `PBH-YYYYMMDD-NNNN` (không phải hóa đơn GTGT) |
| MockPay | Cổng thanh toán giả lập, webhook HMAC — không thu tiền thật |
