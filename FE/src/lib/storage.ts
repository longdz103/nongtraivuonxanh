/**
 * localStorage an toàn: có thể ném lỗi (chế độ riêng tư, bị chặn) → luôn bọc try/catch.
 * Chỉ dùng cho tiện ích theo từng người xem: giỏ khách vãng lai, khu vực giao, tắt hiệu ứng.
 */
export const storage = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = window.localStorage.getItem(key);
      return raw == null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* bỏ qua: trang vẫn chạy được khi không có storage */
    }
  },
  remove(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* noop */
    }
  },
};

export const KEYS = {
  cart: 'cs.cart.v1',
  area: 'cs.area.v1',
  effectsOff: 'cs.effects.off',
  lastCheckout: 'cs.checkout.last',
  guestOrders: 'cs.guest.orders',
  cookieConsent: 'cs.cookie.consent',
  session: 'vx.session',
  adminSession: 'vx.admin.session',
} as const;
