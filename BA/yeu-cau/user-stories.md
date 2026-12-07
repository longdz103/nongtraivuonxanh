# User story & tiêu chí nghiệm thu (Given / When / Then)

> Mẫu theo mục 29.2. Mỗi story gắn FR (yêu cầu) và TC (test case). Dữ liệu ví dụ lấy từ seed DA (`DA/data/seed`).

## Khách hàng

### US-CAT-01 · Tìm sản phẩm (FR-03, FR-04 · TC-CAT-01)
Là khách, tôi muốn gõ "ca chua" (không dấu) để tìm cà chua.
- **Given** có sản phẩm "Cà chua Đà Lạt" đang bán **When** tìm `ca chua` **Then** sản phẩm xuất hiện trong gợi ý và trang kết quả.
- **Given** từ khóa `xyzxyz` **When** tìm **Then** hiện trạng thái rỗng có gợi ý quầy, ô tìm giữ nguyên từ khóa để sửa.

### US-CART-01 · Đổi số lượng trong giỏ (FR-05 · TC-CART-01)
- **Given** giỏ có cà chua × 2, khả dụng 3 **When** đổi thành 4 **Then** báo "Chỉ còn 3", giữ số lượng hợp lệ, tổng tiền đúng.
- **Given** nhập 1,5 **Then** báo lỗi số lượng phải là số nguyên.
- **Given** món flash sale giới hạn 2/khách **When** đặt 3 **Then** 2 suất giá sale, phần vượt tính giá thường và có ghi chú.

### US-ORD-01 · Đặt COD không cần tài khoản (FR-06, FR-24 · TC-CO-01, TC-ORD-01)
- **Given** giỏ 2 món, phường Cầu Giấy (có phục vụ) **When** nhập tên, SĐT `0912 345 678`, địa chỉ, chọn khung 8–10h, COD, tick đồng ý + Turnstile, bấm "Đặt giao 8–10h" **Then** tạo đơn `DHxxxx` trạng thái *Chờ xác nhận*, hiện trang thành công kèm mã đơn.
- **Given** bấm đặt 2 lần nhanh (cùng Idempotency-Key) **Then** chỉ có 1 đơn.
- **Given** SĐT `12345` **Then** báo lỗi ngay tại ô SĐT, không gửi request.
- **Given** phường ngoài vùng giao **Then** "Giao theo khung giờ" bị khóa kèm lý do, tự chuyển "Nhận tại cửa hàng"; đổi về phường có phục vụ thì trở lại giao theo khung.
- **Given** đã quá 15:00 **Then** khung sớm nhất là sáng mai.

### US-ORD-02 · Tra cứu đơn không cần tài khoản (FR-25)
- **Given** đơn `DH0301` SĐT `0912345678` **When** nhập mã + SĐT **Then** thấy dòng thời gian, SĐT hiển thị `09xx xxx 678`.
- **Given** nhập sai quá 10 lần/giờ **Then** 429, thông báo thử lại sau.

### US-ORD-03 · Hủy đơn chưa giao (FR-08)
- **Given** đơn *Chờ xác nhận* **When** bấm Hủy + chọn lý do **Then** đơn *Đã hủy*, hàng giữ được nhả đúng 1 lần.
- **Given** đơn *Đang giao* **Then** không có nút Hủy; API trả 409.

### US-PAY-01 · Thanh toán MockPay (FR-07 · TC-PAY-01…05)
- **Given** đơn MockPay *Chờ thanh toán* **When** cổng gửi webhook SUCCEEDED đúng chữ ký **Then** đơn *Đã xác nhận*, sổ quỹ EWALLET_MOCK có thu bán hàng + phí giao, chi phí cổng 1,1%.
- **Given** cùng webhook gửi 2 lần **Then** chỉ ghi nhận 1 lần.
- **Given** chữ ký sai / timestamp lệch > 5 phút / số tiền lệch **Then** 401 / 401 / NEEDS_REVIEW, không xác nhận tiền.
- **Given** quá 15 phút chưa trả **Then** đơn tự hủy, nhả hàng.

### US-REC-01 · Thêm đủ nguyên liệu từ công thức (FR-21)
- **Given** công thức "Trứng sốt cà chua" 2 người, cà chua 150 g/người, gói 500 g **When** đổi sang 4 người và bấm "Thêm đủ nguyên liệu" **Then** giỏ thêm `ceil(600/500) = 2` gói; nguyên liệu không bán (thịt, cá) chỉ hiện ghi chú, không vào giỏ.

### US-RET-01 · Trả hàng có ảnh (FR-26)
- **Given** đơn giao lúc 08:00 **When** 10:00 hôm sau gửi yêu cầu kèm 1 ảnh **Then** yêu cầu được tạo. **When** quá 24h **Then** nút trả hàng ẩn, API 409.

## Nhân viên

### US-ADM-01 · Xử lý đơn theo trạng thái (FR-10 · TC-ADMIN-01)
- **Given** đơn *Đã xác nhận* **When** nhân viên kho bấm "Bắt đầu chuẩn bị" **Then** xuất kho theo FEFO, ghi audit (người, giờ, trước/sau).
- **Given** đơn *Chờ xác nhận* **When** chọn chuyển thẳng *Đã giao* **Then** không có lựa chọn này; API trả 409 INVALID_TRANSITION.

### US-INV-01 · Nhập kho theo lô (FR-16)
- **Given** tồn 10 túi giá vốn 15.000đ, phiếu nhập lô L2 30 túi × 20.000đ, HSD 10/11 **When** admin duyệt **Then** tồn 40, `avg_cost = (10×15.000 + 30×20.000)/40 = 18.750đ`, thẻ kho có dòng NHAP_MUA.
- **Given** sản phẩm tươi thiếu HSD **Then** không cho lưu phiếu.

### US-FIN-02 · Đối soát COD (FR-17)
- **Given** 10 đơn COD đã giao, kỳ vọng 1.350.000đ **When** nhập thực nhận 1.215.000đ **Then** phiên SHORT 135.000đ, chỉ ra đơn thiếu, chưa cho đóng khi chưa ghi chú.

### US-BILL-01 · Phiếu bán hàng (FR-27)
- **Given** đơn chuyển *Đã giao* **Then** phát hành 1 phiếu `PBH-YYYYMMDD-NNNN` liên tục, không trùng.
- **When** sửa phiếu **Then** bị chặn (409). **When** hủy **Then** bắt buộc lý do, phiếu VOID vẫn còn trong danh sách.

### US-NAV-01 · Phân quyền menu (FR-14 · TC-NAV-04)
- **Given** đăng nhập `kho@demo` **Then** menu chỉ có Dashboard, Đơn hàng, Kho. **When** gõ `/admin/tien` **Then** màn "Không có quyền" và API 403.

### US-FS-01 · Flash sale phiên chợ (FR-11)
- **Given** phiên Chợ tối muộn 20–22h, quota 20, đã bán 19 **When** hai khách cùng đặt 1 suất **Then** chỉ 1 đơn được giá sale, đơn còn lại tính giá thường và được báo trước khi xác nhận.
