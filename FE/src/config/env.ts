/** Đọc biến môi trường Vite. Biến VITE_* lộ ra trình duyệt — không chứa secret (mục 27.3). */
const e = import.meta.env;

export const env = {
  useMock: String(e.VITE_USE_MOCK ?? 'true') !== 'false',
  /**
   * Chế độ lai khi useMock: mọi API cửa hàng + tài khoản + đăng nhập gọi BE thật (MySQL);
   * chỉ API quản trị (/admin/*) còn chạy mock cho tới khi BE quản trị hoàn thiện. (VITE_REAL_AUTH là tên cũ.)
   */
  realAuth: String(e.VITE_REAL_API ?? e.VITE_REAL_AUTH ?? 'false') === 'true',
  apiBaseUrl: String(e.VITE_API_BASE_URL ?? 'http://localhost:8000').replace(/\/$/, ''),
  /** Nút đăng nhập nhanh tài khoản nhân viên mẫu ở /dang-nhap (BE cần DEMO_ACCOUNTS=true). Tắt khi chạy thật. */
  quickLogin: String(e.VITE_QUICK_LOGIN ?? 'true') !== 'false',
  googleClientId: String(e.VITE_GOOGLE_CLIENT_ID ?? ''),
};
