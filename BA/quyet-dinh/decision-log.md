# Nhật ký quyết định (DEC)

> Sinh tự động bởi `BA/scripts/extract_from_spec.py` từ tài liệu định hướng v0.12 — không sửa tay.

Cập nhật cột trạng thái tại tài liệu gốc rồi chạy lại script.

## 17. DANH SÁCH QUYẾT ĐỊNH CẦN CHỐT TRƯỚC KHI CODE

| ID | Quyết định | Người chốt | Hạn | Trạng thái |
|---|---|---|---|---|
| DEC-01 | MVP và thứ tự ưu tiên chức năng | PO/DA | Tuần 1 | Open |
| DEC-02 | Frontend React + TypeScript; backend Python và framework Python | FE/BE | Framework: trước sprint build | Partially decided — FE/Python đã chốt; framework BE còn mở |
| DEC-03 | MySQL, migration, backup/restore và phiên bản DB | BE/DevOps | TBD | Partially decided — MySQL đã chốt; vận hành còn mở |
| DEC-04 | Cổng thanh toán MVP và quy trình hoàn tiền | PO/BE | Tuần 1 | Decided (v0.5): COD + MockPay + VietQR thủ công |
| DEC-05 | Đối tác vận chuyển, bảng phí và vùng phục vụ | PO/BE | TBD | Open |
| DEC-06 | Order/payment state machine và thời điểm trừ/giữ tồn | PO/BA/BE | TBD | Proposed: mục 5.2 + BR-INV-03 |
| DEC-07 | Load profile, p95, uptime, RPO/RTO | PO/Tech Lead/QA/DevOps | TBD | Proposed: uptime ≥ 99% khi demo; RPO 24h, RTO 4h |
| DEC-08 | Role matrix, MFA admin, session/token policy | PO/BE/Security | TBD | Open |
| DEC-09 | Retention log/PII, chính sách bảo mật và đổi trả | PO/đơn vị vận hành | Tuần 2 | Proposed: chương 22 |
| DEC-10 | Hosting, domain, email/SMS, storage và ngân sách vận hành | PO/DevOps | Tuần 1 | Proposed: Vercel + Render + Aiven, 0đ (chương 27) |
| DEC-11 | Browser/device matrix và tiêu chí accessibility | UX/QA/PO | TBD | Open |
| DEC-12 | UAT owner và release approver | PO/DA | Tuần 1 | Proposed: proxy PO + GVHD |
| DEC-13 | Phương pháp giá vốn và quy tắc FEFO | BA/BE | Tuần 1 | Proposed: bình quân gia quyền di động + FEFO |
| DEC-14 | Thời điểm ghi nhận doanh thu và đối soát COD | BA/BE | Tuần 1 | Proposed: ghi nhận khi DELIVERED |
| DEC-15 | Tax profile mặc định cho demo | BA | Tuần 1 | Proposed: HO_KD_DUOI_NGUONG |
| DEC-16 | Cơ chế đăng nhập | Nhóm | Tuần 1 | Decided: Google qua Supabase Auth; không OTP SMS |
| DEC-17 | Nhà cung cấp AI | BE | Tuần 1 | Decided: Gemini, Groq dự phòng |
| DEC-18 | Ngành hàng thịt, cá | PO/BA | Tuần 1 | Decided: không bán; công thức vẫn nhắc tới |
| DEC-19 | Bán theo cân hay đóng gói | PO/BA | Tuần 1 | Decided: đóng gói định lượng |
| DEC-20 | Thiết kế không phụ thuộc ngành hàng | Nhóm | Tuần 1 | Decided: danh mục, thuộc tính, thuế, theme cấu hình được |
| DEC-21 | Hình thức khuyến mãi | PO/BA | Tuần 1 | Decided: bỏ mã giảm giá/voucher; chỉ flash sale 3 phiên chợ + ngưỡng miễn phí giao |
| DEC-22 | Đặt hàng không cần tài khoản | PO/BA | Tuần 1 | Decided: cho phép với mọi phương thức, chống đơn ảo theo 18.9 |
| DEC-23 | Chứng từ cho khách | PO/BA | Tuần 1 | Decided: phiếu bán hàng (không phải hóa đơn GTGT), in bằng HTML + CSS |

_Tổng: 23 mục._
