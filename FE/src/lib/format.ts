/** Định dạng tiền, ngày theo tiếng Việt. Tiền là số nguyên VND (BR-FIN-01). */
const vnd = new Intl.NumberFormat('vi-VN');

export function money(v: number | null | undefined): string {
  return `${vnd.format(Math.round(v ?? 0))} đ`;
}

/** 18000 → "18k" (giá gọn trên dòng hàng) */
export function moneyShort(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}tr`;
  if (v % 1000 === 0) return `${v / 1000}k`;
  return `${(v / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}k`;
}

export function num(v: number, digits = 0): string {
  return v.toLocaleString('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function pct(v: number, digits = 1): string {
  return `${(v * 100).toLocaleString('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`;
}

const TZ = 'Asia/Ho_Chi_Minh';

export function dateTime(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('vi-VN', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

export function date(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function time(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('vi-VN', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}

export function weekday(d = new Date()): string {
  return d.toLocaleDateString('vi-VN', { timeZone: TZ, weekday: 'long' }).replace(/^./, (c) => c.toUpperCase());
}

/** 19.10 — chữ rất lớn ở dải "hôm nay" */
export function dayDot(d = new Date()): string {
  const parts = new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit' }).formatToParts(d);
  const dd = parts.find((p) => p.type === 'day')?.value ?? '';
  const mm = parts.find((p) => p.type === 'month')?.value ?? '';
  return `${dd}.${mm}`;
}

/** Đếm ngược hh:mm:ss */
export function countdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [h, m, ss].map((x) => String(x).padStart(2, '0')).join(':');
}

export function relativeDays(isoDate: string): number {
  const d = new Date(isoDate).getTime();
  return Math.ceil((d - Date.now()) / 86_400_000);
}
