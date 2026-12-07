# QA — Đảm bảo chất lượng

| File | Nội dung |
|---|---|
| `test-plan.md` | Kế hoạch kiểm thử: phạm vi, tầng, môi trường, tiêu chí vào/ra, lịch theo sprint |
| `test-cases/test-cases.csv` | 93 test case trích từ tài liệu định hướng (sinh bởi `BA/scripts/extract_from_spec.py`), cột *Tự động hóa* chỉ file test đã phủ |
| `traceability-matrix.md` | FR ↔ User story ↔ API ↔ Test case ↔ trạng thái |
| `checklists/go-live.md` | Checklist phát hành / ngày demo (chương 16, 27.6) |
| `checklists/ui-responsive-a11y.md` | Kiểm tra giao diện, co giãn, khả năng tiếp cận |
| `checklists/security.md` | OWASP rút gọn cho dự án |
| `templates/bug-report.md` | Mẫu báo lỗi (cũng có ở `.github/ISSUE_TEMPLATE/bug.md`) |
| `templates/test-report.md` | Mẫu báo cáo kiểm thử mỗi sprint |

Test tự động nằm ở thư mục `Test/` (E2E Playwright, API Bruno, tải k6), `FE/tests` (Vitest) và `BE/tests` (pytest).

Mở CSV bằng Excel / Google Sheets (đã có BOM UTF-8). Cập nhật cột *Trạng thái*, *Kết quả* sau mỗi lần chạy;
chạy lại `extract_from_spec.py` **giữ nguyên** các cột này.
