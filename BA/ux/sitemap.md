# Sitemap

> Khớp 1-1 với router FE: cửa hàng `FE/src/router.tsx`, back-office `FE/src/admin/router.tsx` (entry riêng `admin.html` để engine kính lỏng không phải gỡ/gắn lại).

## Cửa hàng (khách)

```mermaid
flowchart LR
    Home["/ Trang chủ – phiếu đi chợ"] --> Cat["/danh-muc/:slug Quầy"]
    Home --> Flash["/flash-sale 3 phiên chợ"]
    Home --> Rec["/cong-thuc"]
    Home --> Ask["/hom-nay-an-gi"]
    Cat --> PDP["/san-pham/:slug"]
    Search["/tim-kiem?q="] --> PDP
    Rec --> RecD["/cong-thuc/:slug"] -->|Thêm đủ nguyên liệu| Cart
    PDP --> Cart["/gio-hang"] --> CO["/thanh-toan (layout tối giản)"]
    CO -->|COD / VietQR| OK["/dat-hang-thanh-cong/:code"]
    CO -->|MockPay| MP["/mockpay/:ref"] --> OK
    OK --> Track["/don-hang/:code"] --> Bill["/don-hang/:code/phieu"]
    Lookup["/tra-cuu-don"] --> Track
    Acc["/tai-khoan/*"] --> MyO["don-hang · dia-chi · yeu-thich · tra-hang · ho-so · du-lieu"]
```

| URL | Màn hình | Ghi chú |
|---|---|---|
| `/` | Trang chủ | hàng về sáng nay, phiên chợ đang chạy, gợi ý món |
| `/danh-muc`, `/danh-muc/:slug` | Danh mục / quầy | lọc giá, còn hàng, chứng nhận; sắp xếp; phân trang |
| `/tim-kiem?q=` | Kết quả tìm kiếm | bỏ dấu; empty state (TC-CAT-01) |
| `/san-pham/:slug` | Chi tiết sản phẩm | nguồn gốc, HSD, bảo quản, đánh giá, "thường mua cùng" |
| `/flash-sale` | Phiên chợ | đếm ngược, suất còn lại |
| `/cong-thuc`, `/cong-thuc/:slug` | Công thức | đổi khẩu phần → số gói cần mua |
| `/hom-nay-an-gi` | Gợi ý món | rule-based, hỏi tự do (AI tùy chọn) |
| `/gio-hang` | Giỏ | thanh miễn phí giao, món nấu được từ giỏ |
| `/thanh-toan` | Checkout 1 trang | ẩn menu chính, còn hotline (TC-NAV-05) |
| `/mockpay/:ref` | Cổng giả lập | 8 kịch bản webhook |
| `/dat-hang-thanh-cong/:code` | Đặt thành công | QR VietQR demo nếu chọn chuyển khoản |
| `/tra-cuu-don`, `/don-hang/:code(/phieu)` | Tra cứu / theo dõi / phiếu | SĐT che `09xx xxx 678` |
| `/tai-khoan/*` | Tài khoản | đăng nhập Google |
| `/trang/:slug`, `/faq`, `/lien-he` | Nội dung | 7 trang chính sách bắt buộc (mục 22.2) |

## Back-office `/admin`

| Nhóm menu | URL | Vai trò |
|---|---|---|
| Dashboard | `/admin` | admin, sales, warehouse |
| Đơn hàng | `/admin/don-hang`, `…/:code`, `…/tra-hang`, `…/phieu`, `…/tao-don`, `/admin/in-phieu/:code` | admin, sales, warehouse (theo thao tác) |
| Giao hàng | `/admin/giao-hang` | admin |
| Sản phẩm | `/admin/san-pham`, `…/quay`, `…/nha-cung-cap` | admin |
| Kho | `/admin/kho`, `…/the-kho/:pid`, `…/lo`, `…/phieu-nhap`, `…/phieu-huy`, `…/kiem-ke` | admin, warehouse |
| Tiền | `/admin/tien`, `…/cong-no`, `…/doi-soat-cod`, `…/vietqr`, `…/khoa-so` | admin (sales chỉ VietQR) |
| Flash sale | `/admin/flash-sale` | admin |
| Công thức | `/admin/cong-thuc`, `…/do-phu`, `…/ai`, `…/:id` | admin |
| Khách hàng | `/admin/khach-hang`, `…/chan-sdt`, `…/danh-gia`, `…/lien-he`, `…/du-lieu`, `…/noi-dung` | admin, sales |
| Báo cáo | `/admin/bao-cao` (lãi gộp), `…/dong-tien`, `…/doi-chieu`, `…/thue`, `…/kpi`, `…/nhap-xuat-ton`, `…/flash-sale` | admin |
| Hệ thống | `/admin/he-thong` (nhân viên), `…/audit`, `…/cau-hinh` | admin |

Menu chỉ hiện mục theo vai trò; vào thẳng URL không có quyền → màn "Không có quyền" (FE) **và** 403 (BE) — TC-NAV-04.
