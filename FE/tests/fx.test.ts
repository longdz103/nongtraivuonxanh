/** Lớp hiệu ứng tương tác (src/lib/fx.ts): không lỗi trong môi trường thiếu API, tự dọn phần tử tạm. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { burst, flyToCart, initFx } from '@/lib/fx';

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('fx', () => {
  it('initFx chạy được khi trình duyệt thiếu matchMedia / IntersectionObserver và gọi lại không nhân đôi', () => {
    expect(() => initFx()).not.toThrow();
    expect(() => initFx()).not.toThrow();
    expect(document.querySelectorAll('.fx-cursor, .fx-trail').length).toBe(0); // không còn vòng tròn và đuôi theo chuột
  });

  it('burst tạo lá rồi tự xoá', () => {
    vi.useFakeTimers();
    burst(100, 100);
    expect(document.querySelectorAll('.fx-leaf').length).toBeGreaterThan(4);
    vi.advanceTimersByTime(1500);
    expect(document.querySelectorAll('.fx-leaf').length).toBe(0);
  });

  it('flyToCart bay về [data-cart-target] rồi tự xoá, giỏ nảy lên', () => {
    vi.useFakeTimers();
    const from = document.createElement('button');
    const cart = document.createElement('a');
    cart.setAttribute('data-cart-target', '');
    document.body.append(from, cart);
    flyToCart(from, '/images/product/x.webp');
    expect(document.querySelector('.fx-fly')).not.toBeNull();
    vi.advanceTimersByTime(1200);
    expect(document.querySelector('.fx-fly')).toBeNull();
    expect(cart.classList.contains('fx-bump')).toBe(true);
  });

  it('flyToCart không có giỏ trên trang → không làm gì', () => {
    const from = document.createElement('button');
    document.body.append(from);
    expect(() => flyToCart(from)).not.toThrow();
    expect(document.querySelector('.fx-fly')).toBeNull();
  });
});
