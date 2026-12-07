/**
 * Lớp hiệu ứng tương tác dùng chung cho cửa hàng và back-office (gọi initFx() một lần ở entry):
 *  - Con trỏ lá xanh, ô nhập chữ → lá vàng, chỗ bấm được → củ cà rốt (CSS .fx-on)
 *  - Bấm vào nút/link → bung lá rau tại vị trí bấm
 *  - Thẻ [data-tilt] nghiêng 3D theo chuột + vệt sáng
 *  - Khối nội dung trượt lên khi cuộn tới (IntersectionObserver), tự gắn cho phần tử mới của SPA
 *  - flyToCart(): ảnh sản phẩm bay vào giỏ, giỏ nảy lên
 * Tôn trọng prefers-reduced-motion: chỉ giữ con trỏ và hover, bỏ chuyển động.
 */

const CLICKABLE = 'a[href], button:not(:disabled), [role="button"], summary, label[for], select';
const PARTICLES = ['🌿', '🍃', '🥕', '🍅', '🥬', '🌽', '🫑'];
const REVEAL = 'main section, main [data-tilt], main [data-reveal], main table, main form';

let started = false;

const media = (q: string) => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q).matches : false);
const reduced = () => media('(prefers-reduced-motion: reduce)');

export function initFx() {
  if (started || typeof window === 'undefined') return;
  started = true;
  document.documentElement.classList.add('fx-on');
  if (reduced()) return;
  document.addEventListener(
    'pointerdown',
    (e) => {
      const t = (e.target as Element | null)?.closest?.(CLICKABLE);
      if (t && !t.matches('select, input, textarea')) burst(e.clientX, e.clientY);
    },
    { passive: true },
  );
  tilt();
  reveal();
}

/** Bung lá rau tại (x, y) — lớp phủ cố định, không ảnh hưởng bố cục */
export function burst(x: number, y: number, n = 8) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span');
    s.className = 'fx-leaf';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = PARTICLES[Math.floor(Math.random() * PARTICLES.length)];
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.6;
    const d = 38 + Math.random() * 46;
    s.style.setProperty('--x', `${x}px`);
    s.style.setProperty('--y', `${y}px`);
    s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    s.style.setProperty('--dy', `${Math.sin(a) * d - 18}px`);
    s.style.setProperty('--r', `${Math.round(Math.random() * 540 - 270)}deg`);
    s.style.setProperty('--s', `${12 + Math.round(Math.random() * 10)}px`);
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 900);
  }
}

/** Ảnh sản phẩm (hoặc lá rau) bay theo đường cong từ nút bấm vào biểu tượng giỏ đang hiển thị */
export function flyToCart(from: Element | null | undefined, img?: string | null) {
  if (!from) return;
  const all = [...document.querySelectorAll<HTMLElement>('[data-cart-target]')];
  // giỏ ở header (PC) hoặc thanh tab dưới (điện thoại) — lấy cái đang hiển thị
  const target = all.find((el) => el.getBoundingClientRect().width > 0) ?? all[0];
  if (!target) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const sx = a.left + a.width / 2, sy = a.top + a.height / 2;
  const outer = document.createElement('div');
  outer.className = 'fx-fly';
  outer.setAttribute('aria-hidden', 'true');
  outer.style.left = `${sx - 26}px`;
  outer.style.top = `${sy - 26}px`;
  const inner = document.createElement('div');
  inner.className = 'fx-fly-inner';
  if (img) {
    const i = document.createElement('img');
    i.src = img;
    i.alt = '';
    inner.appendChild(i);
  } else inner.textContent = '🥬';
  outer.appendChild(inner);
  document.body.appendChild(outer);
  const moved = reduced() ? 0 : 16;
  setTimeout(() => {
    outer.style.transform = `translateX(${b.left + b.width / 2 - sx}px)`;
    inner.style.transform = `translateY(${b.top + b.height / 2 - sy}px) scale(0.25) rotate(25deg)`;
  }, moved);
  setTimeout(() => {
    outer.remove();
    target.classList.remove('fx-bump');
    void target.offsetWidth; // khởi động lại hoạt ảnh nảy
    target.classList.add('fx-bump');
    setTimeout(() => target.classList.remove('fx-bump'), 500);
  }, 750);
}

/** Thẻ [data-tilt] nghiêng theo vị trí chuột; biến --mx/--my cho vệt sáng */
function tilt() {
  let cur: HTMLElement | null = null;
  const reset = (el: HTMLElement) => {
    el.style.removeProperty('--rx');
    el.style.removeProperty('--ry');
  };
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-tilt]') ?? null;
      if (cur && cur !== el) reset(cur);
      cur = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--rx', `${(0.5 - py) * 9}deg`);
      el.style.setProperty('--ry', `${(px - 0.5) * 11}deg`);
      el.style.setProperty('--mx', `${px * 100}%`);
      el.style.setProperty('--my', `${py * 100}%`);
    },
    { passive: true },
  );
}

/** Khối nội dung trượt lên khi cuộn tới; các thẻ cùng hàng xuất hiện so le */
function reveal() {
  if (typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const el = en.target as HTMLElement;
        io.unobserve(el);
        el.classList.add('fx-in');
        // xong hoạt ảnh thì bỏ lớp, trả lại translate/transition cho hiệu ứng hover của thẻ
        setTimeout(() => el.classList.remove('fx-reveal', 'fx-in'), 900 + (parseInt(el.style.getPropertyValue('--d')) || 0));
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  let queued = false;
  const scan = () => {
    queued = false;
    document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
      if (el.dataset.fxSeen || el.closest('[role="dialog"], .fx-noreveal')) return;
      el.dataset.fxSeen = '1';
      const i = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      if (el.matches('[data-tilt]')) el.style.setProperty('--d', `${Math.min(i % 12, 8) * 45}ms`);
      el.classList.add('fx-reveal');
      io.observe(el);
    });
  };
  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(scan);
    }
  };
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  queue();
}
