/**
 * Mega menu "Sản phẩm ▾": mỗi danh mục cha là một cột (tiêu đề → /danh-muc/:slug), danh mục con bên dưới.
 * Mở khi rê chuột / bấm / Enter / Space; Esc hoặc bấm ra ngoài thì đóng; mũi tên di chuyển giữa các link.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronDown, LayoutGrid } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Category } from '@/models/catalog';

const CLOSE_DELAY_MS = 150;

export function MegaMenu({ tree, className }: { tree: Category[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpenedAt = useRef(0);
  const loc = useLocation();
  const panelId = useId();

  useEffect(() => setOpen(false), [loc.pathname, loc.search]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!panel.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    if (!open) hoverOpenedAt.current = Date.now();
    setOpen(true);
  };
  /** Bấm ngay sau khi rê chuột mở (chuột) → giữ mở; còn lại (bàn phím, chạm) → bật/tắt */
  const onClick = () => setOpen((v) => (v && Date.now() - hoverOpenedAt.current < 400 ? true : !v));
  const hideSoon = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
      btn.current?.focus();
      return;
    }
    if (!open) return;
    const links = [...(panel.current?.querySelectorAll<HTMLElement>('a') ?? [])];
    const i = links.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      links[(i + 1) % links.length]?.focus();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      links[(i - 1 + links.length) % links.length]?.focus();
    }
  };

  return (
    <div className={cn('relative', className)} onMouseEnter={show} onMouseLeave={hideSoon} onKeyDown={onKey}>
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onClick}
        className="flex h-10 items-center gap-2 rounded-md px-3 font-semibold text-white hover:bg-white/15"
      >
        <LayoutGrid className="size-4" aria-hidden /> Sản phẩm <ChevronDown className={cn('size-4 transition', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div
          id={panelId}
          ref={panel}
          role="region"
          aria-label="Danh mục sản phẩm"
          className="anim-fade absolute left-0 top-full z-50 mt-1 grid w-[min(94vw,960px)] gap-x-6 gap-y-5 rounded-lg bg-white p-5 text-ink shadow-xl ring-1 ring-rule"
          style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(tree.length, 1), 4)}, minmax(0, 1fr))` }}
        >
          {tree.map((c) => (
            <div key={c.id} className="min-w-0">
              <Link to={`/danh-muc/${c.slug}`} className="mb-1 block border-b border-rule pb-2 font-bold text-accent-dark hover:text-accent">
                {c.name}
              </Link>
              {!!c.children?.length && (
                <ul className="space-y-0.5">
                  {c.children.map((q) => (
                    <li key={q.id}>
                      <Link to={`/danh-muc/${q.slug}`} className="block rounded px-1 py-1.5 text-sm text-ink-2 hover:bg-day hover:text-ink">
                        {q.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          <Link to="/danh-muc" className="col-span-full justify-self-start text-sm font-semibold text-accent hover:underline">
            Xem tất cả sản phẩm →
          </Link>
        </div>
      )}
    </div>
  );
}
