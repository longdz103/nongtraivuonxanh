/** Số điện thoại giao hàng: chỉ chuẩn hóa + kiểm tra định dạng, KHÔNG xác thực OTP (mục 23.5) */
const PHONE_RE = /^0(3|5|7|8|9)[0-9]{8}$/;

/** Bỏ khoảng trắng, dấu chấm, gạch; "+84"/"84" → "0" */
export function normalizePhone(raw: string): string {
  let s = (raw || '').replace(/[\s.\-()]/g, '');
  if (s.startsWith('+84')) s = '0' + s.slice(3);
  else if (/^84\d{9}$/.test(s)) s = '0' + s.slice(2);
  return s;
}

export function isValidPhone(normalized: string): boolean {
  return PHONE_RE.test(normalized);
}

/** Che khi hiển thị: 0912345678 → 09xx xxx 678 */
export function maskPhone(phone: string): string {
  const p = normalizePhone(phone);
  if (p.length < 10) return p;
  return `${p.slice(0, 2)}xx xxx ${p.slice(-3)}`;
}

/** Dạng dễ đọc khi nhập: 0912 345 678 */
export function prettyPhone(phone: string): string {
  const p = normalizePhone(phone);
  return p.length === 10 ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : phone;
}
