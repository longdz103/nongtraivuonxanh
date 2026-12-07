/**
 * VFX — trường lá rau bay lơ lửng vẽ bằng canvas: lá lật 3D (co giãn theo trục), đung đưa, rơi chậm;
 * chuột lại gần thì lá dạt ra như bị gió thổi. Đồng thời đặt --px/--py (−1…1) lên phần tử cha cho hiệu ứng parallax.
 * Tạm dừng khi ra khỏi màn hình; tắt hẳn khi người dùng bật giảm chuyển động.
 */
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

interface Leaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  spin: number;
  vs: number;
  sway: number;
  hue: number;
  depth: number;
}

const HUES = [96, 110, 128, 142, 80, 30]; // xanh lá các sắc + một chút cam (cà rốt)

function makeLeaf(w: number, h: number, top = false): Leaf {
  const depth = 0.45 + Math.random() * 0.75;
  return {
    x: Math.random() * w,
    y: top ? -20 - Math.random() * h * 0.3 : Math.random() * h,
    vx: (Math.random() - 0.5) * 0.3,
    vy: (0.25 + Math.random() * 0.45) * depth,
    size: (9 + Math.random() * 13) * depth,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.02,
    spin: Math.random() * Math.PI * 2,
    vs: 0.02 + Math.random() * 0.03,
    sway: Math.random() * Math.PI * 2,
    hue: HUES[Math.floor(Math.random() * HUES.length)],
    depth,
  };
}

function drawLeaf(ctx: CanvasRenderingContext2D, l: Leaf) {
  const flip = Math.cos(l.spin); // lật 3D: bề ngang co lại khi lá quay nghiêng
  const s = l.size;
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.rotate(l.rot);
  ctx.scale(Math.max(Math.abs(flip), 0.08), 1);
  const light = flip > 0 ? 46 : 32; // mặt trên sáng hơn mặt dưới
  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, `hsl(${l.hue} 75% ${light + 14}%)`);
  g.addColorStop(1, `hsl(${l.hue} 70% ${light - 6}%)`);
  ctx.globalAlpha = 0.55 + l.depth * 0.4;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.bezierCurveTo(s * 0.9, -s * 0.5, s * 0.75, s * 0.6, 0, s);
  ctx.bezierCurveTo(-s * 0.75, s * 0.6, -s * 0.9, -s * 0.5, 0, -s);
  ctx.fill();
  ctx.strokeStyle = `hsl(${l.hue} 60% ${light + 30}% / 0.7)`;
  ctx.lineWidth = Math.max(0.8, s * 0.07);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.85);
  ctx.lineTo(0, s * 1.15);
  ctx.stroke();
  ctx.restore();
}

export function LeafField({ count = 22, className }: { count?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0, raf = 0, visible = true;
    const mouse = { x: -9999, y: -9999 };
    let leaves: Leaf[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!leaves.length) leaves = Array.from({ length: count }, () => makeLeaf(w, h));
    };

    const tick = () => {
      raf = 0;
      if (!visible) return;
      ctx.clearRect(0, 0, w, h);
      for (const l of leaves) {
        const dx = l.x - mouse.x, dy = l.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 120 * 120) {
          // gió từ con trỏ thổi lá dạt ra, lá gần thì xoay nhanh hơn
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / 120) * 1.4;
          l.vx += (dx / d) * f;
          l.vy += (dy / d) * f;
          l.vs += 0.004;
        }
        l.sway += 0.02;
        l.vx = l.vx * 0.94 + Math.sin(l.sway) * 0.03;
        l.vy = l.vy * 0.94 + (0.28 + 0.4 * l.depth) * 0.06;
        l.vs = l.vs * 0.98 + 0.0006;
        l.x += l.vx;
        l.y += l.vy;
        l.rot += l.vr + l.vx * 0.01;
        l.spin += l.vs;
        if (l.y > h + 30 || l.x < -40 || l.x > w + 40) Object.assign(l, makeLeaf(w, h, true));
        drawLeaf(ctx, l);
      }
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      host.style.setProperty('--px', ((mouse.x / r.width) * 2 - 1).toFixed(3));
      host.style.setProperty('--py', ((mouse.y / r.height) * 2 - 1).toFixed(3));
    };
    const onLeave = () => {
      mouse.x = mouse.y = -9999;
      host.style.setProperty('--px', '0');
      host.style.setProperty('--py', '0');
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(host);
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([en]) => {
            visible = en.isIntersecting;
            if (visible && !raf) raf = requestAnimationFrame(tick);
          })
        : null;
    io?.observe(host);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, [count]);

  return <canvas ref={ref} aria-hidden className={cn('pointer-events-none absolute inset-0 size-full', className)} />;
}
