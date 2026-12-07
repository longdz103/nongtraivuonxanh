/**
 * Menu chính (sau mục "Sản phẩm ▾" — mega menu dựng từ cây danh mục API, KHÔNG viết cứng tên quầy ở đây).
 * "Tra cứu đơn" không nằm trên menu: chỉ ở footer (FOOTER_LINKS) và trang "Đơn của tôi".
 */
/** Tài khoản nhân viên mẫu cho nút đăng nhập nhanh (khớp seed BE + mock khi DEMO_ACCOUNTS bật) */
export const STAFF_QUICK_LOGIN = [
  { username: 'admin', label: 'Quản trị viên' },
  { username: 'banhang', label: 'Nhân viên bán hàng' },
  { username: 'kho', label: 'Nhân viên kho' },
] as const;
export const DEMO_PASSWORD = 'Demo@1234';

export const MAIN_NAV = [
  { to: '/flash-sale', label: 'Flash sale', live: true },
  { to: '/hom-nay-an-gi', label: 'Hôm nay ăn gì' },
  { to: '/bai-viet', label: 'Bài viết' },
  { to: '/lien-he', label: 'Liên hệ' },
] as const;

/** Cột "Hỗ trợ khách hàng" ở footer */
export const FOOTER_LINKS = [
  { to: '/tra-cuu-don', label: 'Tra cứu đơn' },
  { to: '/faq', label: 'Câu hỏi thường gặp' },
  { to: '/lien-he', label: 'Liên hệ, góp ý' },
  { to: '/trang/gioi-thieu', label: 'Về Vườn Xanh' },
] as const;

export const POLICY_LINKS = [
  { to: '/trang/gioi-thieu', label: 'Giới thiệu' },
  { to: '/trang/bao-mat', label: 'Chính sách bảo mật' },
  { to: '/trang/doi-tra', label: 'Đổi trả, hoàn tiền' },
  { to: '/trang/van-chuyen', label: 'Vận chuyển' },
  { to: '/trang/thanh-toan', label: 'Thanh toán' },
  { to: '/trang/khieu-nai', label: 'Giải quyết khiếu nại' },
  { to: '/trang/dieu-khoan', label: 'Điều khoản sử dụng' },
  { to: '/faq', label: 'Câu hỏi thường gặp' },
] as const;

export const ACCOUNT_NAV = [
  { to: '/tai-khoan/don-hang', label: 'Đơn của tôi' },
  { to: '/tai-khoan/dia-chi', label: 'Sổ địa chỉ' },
  { to: '/tai-khoan/yeu-thich', label: 'Yêu thích' },
  { to: '/tai-khoan/tra-hang', label: 'Trả hàng' },
  { to: '/tai-khoan/ho-so', label: 'Hồ sơ' },
  { to: '/tai-khoan/du-lieu', label: 'Dữ liệu cá nhân' },
] as const;
