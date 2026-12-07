# Máy trạng thái

> Nguồn: mục 5.2, 18.10, 24.3 tài liệu định hướng. Hiện thực FE: `FE/src/models/order.ts` (`ORDER_TRANSITIONS`).
> BE phải dùng **đúng bảng chuyển trạng thái này** (`BE/app/services/admin_orders_service.py`); chuyển sai → `409 INVALID_TRANSITION`.

## 1. Đơn hàng

```mermaid
stateDiagram-v2
    [*] --> PENDING_CONFIRMATION: Đặt COD / VietQR
    [*] --> PENDING_PAYMENT: Đặt MockPay (giữ hàng 15')
    PENDING_PAYMENT --> CONFIRMED: Webhook SUCCEEDED
    PENDING_PAYMENT --> CANCELLED: Hết 15' / khách hủy
    PENDING_CONFIRMATION --> CONFIRMED: Nhân viên xác nhận
    PENDING_CONFIRMATION --> CANCELLED: Khách/nhân viên hủy
    CONFIRMED --> PREPARING: Đóng gói (xuất kho FEFO)
    CONFIRMED --> CANCELLED
    PREPARING --> SHIPPING: Giao theo khung / giao nhanh
    PREPARING --> READY_FOR_PICKUP: Nhận tại cửa hàng
    PREPARING --> CANCELLED: (hoàn kho)
    SHIPPING --> DELIVERED: Giao thành công → phát hành PBH
    SHIPPING --> DELIVERY_FAILED
    DELIVERY_FAILED --> SHIPPING: Giao lại
    DELIVERY_FAILED --> CANCELLED: Hoàn kho
    READY_FOR_PICKUP --> COMPLETED: Khách nhận
    READY_FOR_PICKUP --> CANCELLED: Quá giờ giữ
    DELIVERED --> COMPLETED: Khách bấm "Đã nhận" / tự động sau 72h
    DELIVERED --> RETURN_REQUESTED: ≤ 24h, có ảnh
    COMPLETED --> RETURN_REQUESTED: ≤ 24h kể từ giao
    RETURN_REQUESTED --> RETURN_APPROVED: Hoàn tiền / đổi hàng
    RETURN_REQUESTED --> RETURN_REJECTED
    CANCELLED --> [*]
    RETURN_APPROVED --> [*]
    RETURN_REJECTED --> [*]
```

| Trạng thái | Nhãn hiển thị (FE) | Ai chuyển | Tác động phụ bắt buộc |
|---|---|---|---|
| PENDING_PAYMENT | Chờ thanh toán | hệ thống | giữ hàng 15 phút, giữ chỗ khung giờ, trừ suất flash sale |
| PENDING_CONFIRMATION | Chờ xác nhận | hệ thống | giữ hàng (BR-INV-04) |
| CONFIRMED | Đã xác nhận | sales / webhook | — |
| PREPARING | Đang chuẩn bị | warehouse | xuất kho FEFO (`XUAT_BAN`), chốt `cogs_amount`, xử lý tùy chọn hết hàng |
| SHIPPING / READY_FOR_PICKUP | Đang giao / Chờ nhận | warehouse, sales | — |
| DELIVERED | Đã giao | sales | ghi nhận doanh thu (BR-FIN-06), phát hành PBH, COD → `COD_CLEARING` |
| COMPLETED | Hoàn tất | khách / job 72h | cho phép đánh giá |
| CANCELLED | Đã hủy | khách / sales / job | nhả giữ hàng **đúng 1 lần**, trả suất flash sale nếu phiên còn chạy, trả chỗ khung giờ; nếu đã xuất kho → nhập lại |
| RETURN_* | Đổi trả | sales | hoàn tiền = bút toán chi; hàng tươi trả về → `HUY_HONG` |

Khách chỉ tự hủy khi `PENDING_CONFIRMATION` / `PENDING_PAYMENT` (sau đó API trả 409, nút Hủy ẩn).

## 2. Thanh toán MockPay

```mermaid
stateDiagram-v2
    [*] --> PENDING: POST /payments
    PENDING --> PAID: webhook SUCCEEDED, đúng số tiền
    PENDING --> FAILED: webhook FAILED
    PENDING --> CANCELLED: webhook CANCELLED
    PENDING --> EXPIRED: quá 15 phút
    PENDING --> NEEDS_REVIEW: lệch orderCode/amount
    EXPIRED --> NEEDS_REVIEW: SUCCEEDED đến muộn
    PAID --> PAID: webhook lặp (idempotent, không ghi sổ lần 2)
```

Thứ tự kiểm tra webhook: chữ ký HMAC raw body → timestamp ±5' → nonce chưa dùng → payment theo `paymentRef` → trạng thái cuối thì bỏ qua → so số tiền.
Hiện thực: `BE/app/core/webhook.py` + `BE/app/services/payments_service.py`; mock: `FE/src/services/mock/logic/orders.ts`.

## 3. Phiếu bán hàng

```mermaid
stateDiagram-v2
    [*] --> ISSUED: Đơn DELIVERED (số PBH liên tục theo ngày)
    ISSUED --> ISSUED: In lại (print_count + 1, ghi log)
    ISSUED --> VOID: Hủy có lý do (admin)
    VOID --> [*]
```

Phiếu đã phát hành **không sửa** (`PATCH /admin/receipts/{id}` luôn 409). Mỗi đơn chỉ có 1 phiếu ISSUED.

## 4. Phiếu nhập / hủy hàng / kiểm kê / phiếu chi

| Chứng từ | Trạng thái | Ghi chú |
|---|---|---|
| Phiếu nhập | DRAFT → RECEIVED (admin duyệt) / CANCELLED | duyệt mới ghi sổ kho + công nợ NCC |
| Phiếu hủy | PENDING → APPROVED / REJECTED | duyệt mới ghi `HUY_HONG` |
| Kiểm kê | DRAFT → APPROVED | chênh lệch → `KIEM_KE_THUA` / `KIEM_KE_THIEU` |
| Phiếu chi | PENDING_APPROVAL → POSTED / REJECTED | khi ≥ ngưỡng `LARGE_EXPENSE_THRESHOLD` |
| Đối soát COD | OPEN → CLOSED | dòng lệch SHORT/OVER bắt buộc ghi chú trước khi đóng |
