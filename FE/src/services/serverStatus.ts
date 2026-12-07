/** Trạng thái kết nối máy chủ — Render free ngủ sau 15 phút, lần gọi đầu chờ ~1 phút (mục 27.5) */
type Status = 'ok' | 'waking' | 'down';
let status: Status = 'ok';
const subs = new Set<(s: Status) => void>();

export const serverStatus = {
  get: () => status,
  set(s: Status) {
    if (s === status) return;
    status = s;
    subs.forEach((fn) => fn(s));
  },
  subscribe(fn: (s: Status) => void) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
};
