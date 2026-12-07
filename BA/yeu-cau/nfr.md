# Yêu cầu phi chức năng (NFR)

> Sinh tự động bởi `BA/scripts/extract_from_spec.py` từ tài liệu định hướng v0.12 — không sửa tay.

Mỗi NFR phải đo được; cách đo nằm ở `QA/test-plan.md` mục 5.

## 25.9. Yêu cầu phi chức năng, test case và KPI

| Mã | Yêu cầu |
|---|---|
| NFR-AI-01 | Gợi ý theo quy tắc p95 ≤ 500 ms; hỏi tự do p95 ≤ 5 giây (gồm Gemini) |
| NFR-AI-02 | 100% sản phẩm hiển thị trong gợi ý tồn tại, đang bán, giá lấy từ DB |
| NFR-AI-03 | Gemini lỗi hoặc hết hạn mức: tính năng vẫn trả kết quả quy tắc, không lỗi 5xx |
| NFR-AI-04 | Không có dữ liệu cá nhân trong request gửi Gemini (kiểm tra log request mẫu) |

## 26.6. Yêu cầu phi chức năng riêng cho giao diện

| Mã | Yêu cầu | Cách đo |
|---|---|---|
| NFR-UI-01 | LCP trang chủ ≤ 2,5 giây trên mobile (Lighthouse, mạng 4G mô phỏng); engine không nằm trên đường hiển thị đầu tiên | Lighthouse mobile, 3 lần chạy lấy trung vị |
| NFR-UI-02 | Khung hình ≥ 50 fps trên laptop phổ thông khi rê chuột liên tục; không giật khi cuộn | Chrome DevTools Performance, ghi 10 giây |
| NFR-UI-03 | JavaScript thêm vào cho hiệu ứng ≤ 40 KB (gzip) và chỉ nạp ở cửa hàng, không nạp ở back-office | Báo cáo bundle của Vite |
| NFR-UI-04 | Không cuộn ngang ở 320–1440 px; phiếu không che nút đặt hàng trên điện thoại | Ma trận viewport ở mục C2 |
| NFR-UI-05 | Chữ trên kính đạt tương phản AA; focus nhìn thấy được | axe DevTools và kiểm tra tay |
| NFR-UI-06 | Bấm + liên tục 5 lần nhanh: số lượng tăng đúng 5, hiệu ứng không chặn thao tác | Test E2E Playwright |

## C3. Danh mục NFR có thể kiểm thử

| Mã | Nhóm | Yêu cầu / tiêu chí đề xuất | Phụ trách | Cách nghiệm thu |
|---|---|---|---|---|
| NFR-RESP-01 | Responsive | Mobile-first; hỗ trợ viewport 320 px trở lên, tablet và desktop; không cuộn ngang toàn trang ở các màn hình mục tiêu. | FE + QA | Test thủ công và screenshot tại các viewport trong C2. |
| NFR-RESP-02 | Tương tác cảm ứng | Vùng chạm mục tiêu khoảng 44×44 CSS px khi khả thi; có khoảng cách tránh bấm nhầm. | FE + QA | Kiểm tra các nút, icon, checkbox, menu trên thiết bị cảm ứng. |
| NFR-RESP-03 | Biểu mẫu | Input có label; báo lỗi cạnh trường; giữ dữ liệu đã nhập khi lỗi có thể phục hồi; không chỉ dùng màu để báo lỗi. | FE + QA | Test đăng ký, địa chỉ, tìm kiếm, đặt hàng và trạng thái lỗi. |
| NFR-PERF-01 | Core Web Vitals | Mục tiêu đề xuất ở phân vị 75: LCP ≤ 2,5 giây; INP ≤ 200 ms; CLS ≤ 0,1 trên trang trọng yếu. | FE + QA/DA | Lighthouse và dữ liệu thực tế khi có đủ traffic; tách mobile/desktop. |
| NFR-PERF-02 | API | Mục tiêu đề xuất: API đọc thông thường p95 ≤ 500 ms trong tải cơ sở, không tính dịch vụ ngoài; API nặng cần ngưỡng riêng. | BE + QA | Đo p50/p95/p99, mã lỗi và thời gian chờ bằng công cụ load test. |
| NFR-PERF-03 | Tài nguyên tĩnh | Ảnh được resize theo ngữ cảnh, ưu tiên WebP/AVIF khi tương thích; lazy-load ảnh ngoài màn hình; không lazy-load ảnh hero quan trọng một cách máy móc. | FE + BE | Kiểm tra Network, kích thước tải và ảnh trên mobile. |
| NFR-PERF-04 | Phân trang | Danh sách sản phẩm/đơn hàng không tải toàn bộ dữ liệu một lần; dùng pagination hoặc cursor phù hợp. | FE + BE | Kiểm tra dữ liệu lớn, thời gian phản hồi và truy vấn DB. |
| NFR-LOAD-01 | Tải đồng thời | Chốt tải cơ sở, tải đỉnh và số người dùng đồng thời trước khi phát hành; kiểm thử theo kịch bản thực tế. | BE + QA | Báo cáo load test ghi rõ máy phát tải, cấu hình, dataset và kết quả. |
| NFR-LOAD-02 | Tính nhất quán đặt hàng | Không tạo đơn trùng khi người dùng bấm nhiều lần hoặc gửi lại request; kiểm soát tồn kho và tổng tiền ở server. | BE + QA | Test double-click, retry, cạnh tranh tồn kho và request lặp. |
| NFR-SEC-01 | Giao tiếp | Production dùng HTTPS; cookie phiên có Secure, HttpOnly và SameSite phù hợp; không truyền bí mật qua URL. | BE/DevOps + QA | Kiểm tra cấu hình TLS, cookie và log/network. |
| NFR-SEC-02 | Mật khẩu | Không tự lưu mật khẩu: Supabase Auth quản lý mật khẩu nhân viên; khách dùng Google. Backend chỉ xác minh token qua JWKS. | BE + QA | Kiểm tra schema users không có cột mật khẩu; chạy TC-AUTH-S01…07. |
| NFR-SEC-03 | Phân quyền | Áp dụng deny-by-default và kiểm tra quyền tại backend trên từng tài nguyên; ẩn nút ở FE không được coi là bảo mật. | BE + QA | Test truy cập chéo tài khoản, vai trò và ID tài nguyên. |
| NFR-SEC-04 | Chống lỗ hổng web | Validate dữ liệu phía server; ORM/parameterized query; output encoding; kiểm soát CSRF/CORS/XSS/SQL injection theo mô hình ứng dụng. | BE + QA | Checklist OWASP và kiểm thử âm tính có kiểm soát. |
| NFR-SEC-05 | Tệp tải lên | Giới hạn dung lượng và loại tệp; kiểm tra MIME/signature; đổi tên an toàn; không thực thi tệp tải lên; lưu ngoài webroot hoặc storage riêng. | BE + QA | Test loại tệp giả mạo, tệp quá lớn, tên tệp bất thường. |
| NFR-SEC-06 | Bí mật và cấu hình | Không commit .env, token, mật khẩu DB hoặc khóa thanh toán; dùng biến môi trường/secret manager; xoay khóa khi lộ. | BE + người quản lý repo | Quét secret và review cấu hình triển khai. |
| NFR-SEC-07 | Phòng vệ quản trị | Tài khoản quản trị dùng phân quyền tối thiểu; ghi log hành động nhạy cảm; cân nhắc MFA trước production. | BE + QA/BA | Test quyền, log sửa/xóa và quy trình cấp/thu hồi tài khoản. |
| NFR-PRIV-01 | Dữ liệu cá nhân | Chỉ thu thập dữ liệu cần thiết; thông báo mục đích; giới hạn quyền truy cập, thời gian lưu và cách xử lý yêu cầu của chủ thể dữ liệu. | BA + BE | Rà soát form, chính sách, log, dữ liệu xuất và quy trình xóa/ẩn danh. |
| NFR-PRIV-02 | Dữ liệu nhạy cảm trong log | Không ghi mật khẩu, token, thông tin thanh toán đầy đủ hoặc dữ liệu cá nhân không cần thiết vào log. | BE + QA | Kiểm tra log ở luồng đăng nhập, đặt hàng, lỗi và webhook. |
| NFR-AVAIL-01 | Sẵn sàng | Thống nhất với mục 1.3: ≥ 99% trong giai đoạn UAT/demo, đo bằng health check độc lập; ghi nhận thời gian ngủ của Render free là giới hạn đã biết, không tính là sự cố. | BE/DevOps + PO | Theo dõi uptime bằng health check độc lập. |
| NFR-REC-01 | Sao lưu | Sao lưu DB tự động; mã hóa bản sao lưu; giới hạn quyền; kiểm tra phục hồi định kỳ, không chỉ kiểm tra job backup chạy thành công. | BE/DevOps | Thực hiện restore thử và lưu biên bản. |
| NFR-REC-02 | RPO/RTO | Mục tiêu đề xuất ban đầu: RPO ≤ 24 giờ, RTO ≤ 4 giờ; cần điều chỉnh theo mức độ quan trọng và khả năng hạ tầng. | PO + BE/DevOps | Diễn tập khôi phục, ghi thời gian mất dữ liệu và thời gian phục hồi. |
| NFR-OBS-01 | Quan sát hệ thống | Có log có cấu trúc, request/correlation ID, health endpoint, theo dõi lỗi và độ trễ; không để lộ bí mật trong thông báo lỗi. | BE + QA | Tạo lỗi thử và truy vết từ request đến log. |
| NFR-OBS-02 | Cảnh báo | Cảnh báo khi lỗi 5xx, độ trễ, dung lượng đĩa, DB hoặc tỷ lệ thanh toán thất bại vượt ngưỡng đã thống nhất. | BE/DevOps | Kiểm tra thử cảnh báo và người nhận. |
| NFR-COMP-01 | Tương thích trình duyệt | Hỗ trợ phiên bản hiện hành và 2 phiên bản chính trước đó của Chrome, Edge, Firefox, Safari; ưu tiên Safari iOS và Chrome Android. | FE + QA | Smoke test các luồng chính trên ma trận trình duyệt đã chốt. |
| NFR-UX-01 | Trạng thái giao diện | Mọi luồng quan trọng có loading, empty, error, success, disabled và retry khi hợp lý. | FE + BA + QA | Đối chiếu checklist trạng thái cho từng màn hình. |
| NFR-UX-02 | Khả năng sử dụng | Nội dung, đơn vị, giá, phí vận chuyển, trạng thái đơn và bước tiếp theo phải rõ; xác nhận trước thao tác phá hủy. | BA + FE + QA | Kiểm thử nhiệm vụ với người dùng thử và checklist nghiệp vụ. |
| NFR-SEO-01 | SEO kỹ thuật | Trang công khai có title/description phù hợp, URL ổn định, canonical khi cần, sitemap/robots đúng; không index trang tài khoản/giỏ hàng. | FE + BA | Kiểm tra source, metadata và cấu hình crawler. |
| NFR-DATA-01 | Toàn vẹn dữ liệu | Dùng khóa ngoại, unique constraint, transaction và quy tắc xóa phù hợp; giá/tổng tiền/role/tồn kho do server quyết định. | BE + QA | Test dữ liệu trùng, giao dịch lỗi giữa chừng và cạnh tranh cập nhật. |
| NFR-MAINT-01 | Dễ bảo trì | Tách module theo trách nhiệm; lint/format thống nhất; không commit code chết, secret hoặc debug; có hướng dẫn chạy local. | FE + BE | CI chạy lint/test; người mới có thể dựng môi trường theo README. |
| NFR-TEST-01 | Kiểm thử tự động | Có unit test cho logic quan trọng, integration test API/DB và smoke test luồng mua hàng; mục tiêu coverage phải dựa vào rủi ro, không chỉ phần trăm. | FE + BE + QA | CI báo kết quả; lỗi test chặn merge theo quy ước nhóm. |
| NFR-CI-01 | Quản lý mã nguồn | Nhánh, pull request, review, lint và test được thống nhất; không đẩy trực tiếp lên nhánh bảo vệ; mọi thay đổi có thể truy vết. | Cả nhóm | Kiểm tra branch protection, PR template và lịch sử review. |
| NFR-API-01 | Hợp đồng API | Có quy ước URL, HTTP status, lỗi thống nhất, validation, pagination, versioning khi cần và tài liệu API cập nhật. | BE + FE + QA | FE có thể tích hợp từ hợp đồng API mà không phải đoán cấu trúc. |
| NFR-LEGAL-01 | Tuân thủ | Rà soát quy định áp dụng cho thương mại điện tử, bảo vệ dữ liệu, người tiêu dùng, hàng hóa và chính sách đổi trả trước khi vận hành. | BA/PO | Checklist tuân thủ được người có trách nhiệm xác nhận; tài liệu này không thay thế tư vấn pháp lý. |

_Tổng: 43 mục._
