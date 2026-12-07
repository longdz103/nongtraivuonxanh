/**
 * Bảng màu Vườn Xanh (nền sáng kiểu sàn TMĐT). CSS variables đặt lên :root; Tailwind dùng lại qua @theme (styles/index.css).
 * Khối :root trong index.css là bản sao để trang không "nháy" màu trước khi JS chạy — đổi màu thì sửa cả hai.
 */
export const tokens: Record<string, string> = {
  '--day': '#f5f5f5',
  '--ink': '#1f2937',
  '--ink-2': '#4b5563',
  '--accent': '#16a34a',
  '--accent-dark': '#15803d',
  '--on-accent': '#ffffff',
  '--hot': '#ee4d2d',
  '--on-hot': '#ffffff',
  '--meter': '#f59e0b',
  '--rule': '#e5e7eb',
  '--chip-bg': '#ffffff',
  '--chip-on': '#16a34a',
  '--on-chip-on': '#ffffff',
  '--sw-radius': '8px',
};

export function applyTokens() {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(tokens)) root.style.setProperty(k, v);
}
