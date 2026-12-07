# Yêu cầu chức năng (FR)

> Sinh tự động bởi `BA/scripts/extract_from_spec.py` từ tài liệu định hướng v0.12 — không sửa tay.

Mỗi FR liên kết tới user story (`BA/yeu-cau/user-stories.md`) và test case (`QA/test-cases/test-cases.csv`) qua ma trận truy vết `QA/traceability-matrix.md`.

## 4. YÊU CẦU CHỨC NĂNG VÀ TIÊU CHÍ NGHIỆM THU

| Mã | Yêu cầu | Tiêu chí nghiệm thu tối thiểu | Owner chính |
|---|---|---|---|
| FR-01 | Đăng nhập Google qua Supabase Auth; đăng xuất | Token Supabase xác minh qua JWKS (iss, exp, aud); lần đầu tạo khách với role customer; vai trò chỉ lấy từ MySQL; token sai hoặc hết hạn → 401 (chương 23) | BE + FE + QA |
| FR-02 | Tài khoản nhân viên | Chỉ admin tạo nhân viên (email + mật khẩu trên Supabase) và gán vai trò; nhân viên bị khóa → 403 ngay request kế tiếp; không có tự đăng ký | BE + QA |
| FR-03 | Danh sách/chi tiết sản phẩm | Thông tin giá, đơn vị, tình trạng, nguồn gốc; phân trang; dữ liệu rỗng có thông báo | FE + BE + QA |
| FR-04 | Tìm kiếm/lọc/sắp xếp | Các bộ lọc kết hợp đúng; trang/sắp xếp ổn định; không có kết quả hiển thị trạng thái rỗng hữu ích | FE + BE + QA |
| FR-05 | Giỏ hàng | Số lượng hợp lệ; giá/tồn được xác minh lại từ server; tổng tiền cập nhật đúng | FE + BE + QA |
| FR-06 | Checkout/đặt hàng | Tính lại giá, giảm giá, phí giao ở server; tạo đơn và chi tiết nhất quán; chống gửi trùng | BE + QA |
| FR-07 | Thanh toán | Xác minh chữ ký callback; xử lý idempotent; lưu mã giao dịch và lịch sử; không tin kết quả do trình duyệt tự gửi | BE + QA |
| FR-08 | Theo dõi/hủy đơn | Chỉ chủ đơn hoặc role hợp lệ xem; chuyển trạng thái đúng; tồn/hoàn tiền không xử lý lặp | FE + BE + QA |
| FR-09 | Quản lý sản phẩm/kho | SKU duy nhất; validation; log thay đổi; không xóa cứng dữ liệu đang được đơn tham chiếu | BE + FE + QA |
| FR-10 | Quản lý đơn back-office | Chỉ chuyển trạng thái hợp lệ; lưu người thao tác/thời điểm; gửi thông báo theo kết quả | BE + FE + QA |
| FR-11 | Flash sale phiên chợ | Giá sale chỉ áp dụng trong giờ phiên; không vượt số suất và giới hạn mỗi khách khi nhiều checkout đồng thời; suất của đơn hủy được trả lại đúng một lần (TC-FS-01…05) | BE + QA |
| FR-12 | Đánh giá/liên hệ/nội dung | Kiểm soát quyền và trạng thái duyệt; chống XSS; nội dung công khai chỉ lấy bản đã xuất bản | FE + BE + QA |
| FR-13 | Báo cáo | Khoảng ngày và bộ lọc rõ ràng; số liệu đối chiếu được với nguồn; xuất file đúng quyền | BE + FE + QA |
| FR-14 | Phân quyền/audit | Endpoint nhạy cảm từ chối role không đủ quyền; log không chứa mật khẩu/token/thông tin thẻ | BE + QA + DevOps |
| FR-15 | Thông báo | Lỗi nhà cung cấp được retry có kiểm soát; không làm mất đơn nếu gửi email/SMS lỗi | BE + QA |
| FR-16 | Kho theo lô và số dư | Số dư khớp sổ kho; không bán vượt; FEFO; giá vốn bình quân đúng ví dụ 19.4 | BE + FE + QA |
| FR-17 | Sổ quỹ, công nợ, đối soát COD | Mỗi giao dịch có chứng từ; không sửa kỳ đã khóa; đối soát chỉ ra chênh lệch | BE + FE + QA |
| FR-18 | Báo cáo tài chính & KPI | Lãi gộp, dòng tiền, KPI chương 30 khớp truy vấn SQL đối chiếu | BE + FE + QA/DA |
| FR-19 | Thuế & phiếu bán hàng | Thuế theo profile, lưu snapshot; PDF có nhãn DEMO | BE + QA |
| FR-20 | Dữ liệu cá nhân | Đồng ý tách biệt; tải dữ liệu; yêu cầu xóa tài khoản xử lý trong 72 giờ (demo) | BE + FE + QA/BA |
| FR-21 | Gợi ý món ăn | Chỉ gợi ý sản phẩm có thật, còn hàng; quy đổi số gói đúng; nguyên liệu không bán không vào giỏ; AI lỗi vẫn có kết quả (chương 25) | BE + FE + QA |
| FR-22 | Quản lý công thức | Admin thêm/sửa/ẩn; định lượng theo người; công thức có sold_ratio < 0,7 tự ẩn | BE + FE + BA |
| FR-23 | Sổ địa chỉ và SĐT giao hàng | Chuẩn hóa và kiểm tra định dạng, không xác thực; che số khi hiển thị; giới hạn 3 đơn COD chờ | BE + FE + QA |
| FR-24 | Checkout tối ưu | Khách vãng lai đặt được; Turnstile; khung giờ đầy bị ẩn và API trả 409; giờ chốt đúng; tùy chọn khi hết hàng được lưu và xử lý (18.9) | BE + FE + QA |
| FR-25 | Trạng thái và tra cứu đơn | Dòng thời gian đủ mốc; tra cứu bằng mã đơn + SĐT có giới hạn tần suất; "Đã nhận hàng" và tự hoàn tất sau 72 giờ (18.10) | BE + FE + QA |
| FR-26 | Liên hệ, đổi trả, đánh giá | Hotline/Zalo/Messenger hiện ở trang đơn và chân trang; trả hàng bắt buộc ảnh trong 24 giờ; chỉ đơn COMPLETED được đánh giá (18.12) | FE + BE + QA |
| FR-27 | Phiếu bán hàng | Số phiếu liên tục không trùng; một phiếu hiệu lực mỗi đơn; không sửa được; hủy/phát hành lại có lý do; log mỗi lần in (18.14) | BE + FE + QA |
| FR-28 | Đối chiếu và giám sát của Admin | Báo cáo Đơn ↔ Phiếu ↔ Tiền ↔ Kho chỉ đúng bản ghi lệch; audit log trước/sau; xem SĐT và xuất CSV đều được ghi log (18.15) | BE + QA/DA |

_Tổng: 28 mục._
