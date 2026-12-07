# Quy tắc nghiệp vụ (BR)

> Sinh tự động bởi `BA/scripts/extract_from_spec.py` từ tài liệu định hướng v0.12 — không sửa tay.

BE hiện thực ở `BE/app/services/*`; FE mock hiện thực tương đương ở `FE/src/services/mock/logic/*` để demo trước.

## 3.2. Quy tắc nghiệp vụ baseline từ báo cáo nguồn

| Mã | Quy tắc | Điểm cần BA/BE làm rõ |
|---|---|---|
| BR01 | Email/số điện thoại không được trùng theo chính sách định danh. | Email/phone nào bắt buộc? Xác thực khi nào? |
| BR02 | Chỉ sản phẩm đang bán được mua; hết hàng không thể thêm vào giỏ. | Sản phẩm ẩn có được xem qua URL cũ không? |
| BR03 | Số lượng đặt không vượt tồn kho khả dụng. | Cơ chế giữ hàng và thời gian giữ hàng? |
| BR04 | Giá/giá khuyến mãi áp dụng theo thời gian hiệu lực. | Thuế đã gồm giá hay tính riêng? Quy tắc làm tròn? |
| BR05 | Không dùng mã giảm giá. Khuyến mãi duy nhất là flash sale theo phiên chợ (số suất, giới hạn mỗi khách, theo giờ) và ngưỡng miễn phí giao. | Không cộng dồn: mỗi dòng hàng một giá (BR-FS-05); chi tiết BR-FS-01…07 mục 18.11. |
| BR06 | Phí giao theo khu vực/khối lượng; có thể miễn phí theo ngưỡng. | Bảng giá, trọng lượng quy đổi và vùng phục vụ? |
| BR07 | Khách chỉ hủy trong trạng thái cho phép trước khi bàn giao vận chuyển. | Danh sách trạng thái chính thức? |
| BR08 | Đơn xác nhận làm giảm/giữ tồn; hủy thì hoàn tồn đúng một lần. | Chốt thời điểm trừ tồn và xử lý race condition. |
| BR09 | Đổi trả hàng tươi trong khoảng thời gian chính sách, kèm bằng chứng. | Số giờ, điều kiện, ai phê duyệt, hoàn tiền thế nào? |
| BR10 | Chỉ người đã mua/nhận sản phẩm được đánh giá. | Cho phép sửa/xóa đánh giá? |
| BR11 | Thao tác quản trị quan trọng phải ghi audit log. | Thời hạn lưu log, quyền truy cập, che dữ liệu nhạy cảm. |
| BR12 | Mật khẩu lưu dạng hash; không lưu dữ liệu thẻ thanh toán. | Chốt thuật toán, chính sách mật khẩu, session/token. |

## 18.11. Flash sale theo phiên chợ (thay cho mã giảm giá)

| Mã | Quy tắc |
|---|---|
| BR-FS-01 | Mỗi phiên gồm nhiều sản phẩm; mỗi sản phẩm có giá sale, số suất (quota) và giới hạn mỗi khách (theo SĐT/tài khoản, mặc định 2). Một sản phẩm chỉ thuộc tối đa một phiên đang chạy. |
| BR-FS-02 | Giá sale áp dụng khi đơn được tạo trong giờ phiên; giá lưu snapshot vào đơn. Giỏ hàng hiển thị đếm ngược; hết giờ thì giá trong giỏ tự về giá thường và báo cho khách. |
| BR-FS-03 | Trừ suất bằng UPDATE có điều kiện (sold + q ≤ quota) trong cùng transaction tạo đơn (giống BR-INV-04). Suất của đơn bị hủy hoặc hết hạn thanh toán được trả lại nếu phiên còn chạy. |
| BR-FS-04 | Giá sale thể hiện cùng giá gốc gạch ngang và thời gian phiên. Mức giảm mặc định ≤ 50% giá trước khuyến mại; giảm sâu hơn cho thực phẩm tươi sống ở chợ tối muộn chỉ bật sau khi BA kiểm tra ngoại lệ trong quy định khuyến mại hiện hành (chương 22). |
| BR-FS-05 | Không cộng dồn: một dòng hàng chỉ có một giá (thường hoặc sale). Ngưỡng miễn phí giao tính trên giá thực bán. |
| BR-FS-06 | Giá sale dưới giá vốn chỉ được phép ở chợ tối muộn với lô cận hạn và cần Admin duyệt; báo cáo ghi rõ phần bán dưới giá vốn. |
| BR-FS-07 | Kế toán: doanh thu ghi theo giá thực bán; chênh lệch so với giá thường là giảm giá bán, không ghi thành chi phí marketing (chương 20). |

## 19.3. Quy tắc nghiệp vụ kho

| Mã | Quy tắc | Cách kiểm thử |
|---|---|---|
| BR-INV-01 | Sổ kho chỉ ghi thêm. Sai thì sửa bằng một bút toán ngược có lý do; cấm UPDATE/DELETE trên stock_movements (chặn ở tầng service và quyền DB). | Gọi API sửa hoặc xóa movement → 405/403; kiểm tra quyền user DB |
| BR-INV-02 | inventory_balances phải bằng tổng sổ kho. Mỗi đêm chạy job đối chiếu; lệch thì tạo cảnh báo, không tự sửa. | Sửa tay số dư trong DB test → job báo lệch |
| BR-INV-03 | Giữ hàng khi tạo đơn. COD giữ đến khi nhân viên xác nhận, tối đa 24 giờ. Thanh toán MockPay/VietQR giữ 15 phút, hết hạn thì tự nhả và đơn chuyển CANCELLED (lý do: hết hạn thanh toán). | Tạo đơn rồi chờ quá hạn (giả lập đồng hồ) → available hồi lại đúng |
| BR-INV-04 | Chống bán vượt: giữ hàng bằng UPDATE có điều kiện trong transaction: "UPDATE inventory_balances SET reserved = reserved + :q, version = version + 1 WHERE product_id = :p AND on_hand − reserved − damaged >= :q". Số dòng bị ảnh hưởng = 0 nghĩa là hết hàng. | TC-INV-01: 20 request đồng thời mua 1 sản phẩm cuối |
| BR-INV-05 | Xuất kho theo FEFO (lô hết hạn trước xuất trước). Không xuất lô đã hết hạn hoặc còn ít hơn số ngày tối thiểu theo danh mục (mặc định: rau lá 1 ngày, trái cây 3 ngày, hàng khô 30 ngày). | Hai lô khác hạn → xuất lô gần hạn trước |
| BR-INV-06 | Lô còn ≤ 2 ngày hạn hiện cảnh báo trên dashboard; Admin có thể gắn khuyến mãi xả hàng (Should). | Seed lô sắp hết hạn → xuất hiện trong báo cáo |
| BR-INV-07 | Phiếu hủy bắt buộc có lý do và ảnh. Giá trị trên 500.000đ cần Admin duyệt. | Nhân viên kho hủy 600.000đ → trạng thái chờ duyệt |
| BR-INV-08 | MVP chỉ bán hàng đóng gói định lượng sẵn (túi 1 kg, khay 500 g, bó, chai): số lượng bán và tồn là số nguyên theo đơn vị đóng gói; quy cách lưu riêng (pack_size, pack_unit). Nhập theo thùng thì quy đổi bằng hệ số (1 thùng = 10 túi). Bán theo cân thực tế là Later (khi đó dùng DECIMAL(12,3)). | Nhập 2,5 túi → bị từ chối |
| BR-INV-09 | Giá vốn bình quân gia quyền di động: avg_mới = (on_hand × avg_cũ + qty_nhập × giá_nhập) ÷ (on_hand + qty_nhập). Khi xuất: giá vốn = qty × avg tại thời điểm xuất (lưu snapshot). | Ví dụ ở mục 19.4 phải tái lập đúng từng đồng |
| BR-INV-10 | Kiểm kê: nhập số đếm thực tế, hệ thống tự tạo dòng chênh lệch. Lệch > 5% giá trị SKU cần Admin duyệt và ghi nguyên nhân. | Kiểm kê lệch 10% → chờ duyệt |
| BR-INV-11 | Không xóa sản phẩm đã có sổ kho hoặc đơn; chỉ chuyển trạng thái "Ngừng bán". | Xóa sản phẩm có tồn → bị chặn |
| BR-INV-12 | Giá vốn và số dư chỉ hiện với vai trò Kho/Admin; khách chỉ thấy "Còn hàng / Sắp hết / Hết hàng" (sắp hết khi available ≤ 5 đơn vị). | Gọi API sản phẩm công khai không có trường cost |

## 20.7. Quy tắc nghiệp vụ tài chính

| Mã | Quy tắc |
|---|---|
| BR-FIN-01 | Tiền lưu kiểu BIGINT theo đồng (VND không có số lẻ). Không dùng float. Làm tròn từng dòng theo quy tắc half-up rồi mới cộng tổng. |
| BR-FIN-02 | cash_transactions chỉ ghi thêm. Hủy bằng giao dịch đảo (reversal_of) có lý do. |
| BR-FIN-03 | Mỗi giao dịch tiền phải tham chiếu chứng từ gốc (ref_type, ref_id): đơn, phiếu nhập, phiếu đối soát, phiếu chi thủ công. |
| BR-FIN-04 | Số dư CASH không được âm. Nếu một phiếu chi làm âm thì chặn và báo lỗi. |
| BR-FIN-05 | Phiếu chi thủ công trên 2.000.000đ phải được Admin duyệt (maker–checker: người tạo không tự duyệt). |
| BR-FIN-06 | Doanh thu ghi nhận khi đơn DELIVERED. Tiền thu trước khi giao được xem là tiền nhận trước. |
| BR-FIN-07 | Không sửa giao dịch thuộc kỳ đã khóa. |
| BR-FIN-08 | Báo cáo tài chính chỉ hiển thị với Admin (và vai trò Kế toán nếu nhóm thêm sau). Mọi lần xuất file đều ghi audit log. |

_Tổng: 39 mục._
