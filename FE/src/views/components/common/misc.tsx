/** VIEW — thành phần hiển thị nhỏ: giá, bộ đếm số lượng, ô màu sản phẩm, đếm ngược, QR, markdown, toast */
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import QRCode from 'qrcode';
import { Minus, Plus, X, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { cn } from '@/lib/cn';
import { countdown, money, moneyShort } from '@/lib/format';
import { useNow } from '@/controllers/useUi';
import { useToastList } from '@/controllers/useToast';
import { serverStatus } from '@/services/serverStatus';

/* ------------------------------------------------------------------ giá */
export function Price({ value, regular, short, className, size = 'md' }: { value: number; regular?: number | null; short?: boolean; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const sale = regular != null && regular > value;
  return (
    <span className={cn('inline-flex flex-wrap items-baseline gap-x-2 tabular', className)}>
      <span className={cn('font-extrabold tracking-tight', size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-base' : 'text-xl', sale && 'text-hot')}>
        {short ? moneyShort(value) : money(value)}
        {sale && <span className="sr-only"> (giá phiên chợ)</span>}
      </span>
      {sale && (
        <s className="text-sm text-ink-2" aria-label={`Giá thường ${money(regular!)}`}>
          {short ? moneyShort(regular!) : money(regular!)}
        </s>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ bộ đếm − / + (vùng chạm ≥ 44px, cách nhau ≥ 8px) */
export function QtyStepper({ value, onDec, onInc, max, name, size = 'md', plusRef }: { value: number; onDec: () => void; onInc: () => void; max?: number; name: string; size?: 'sm' | 'md'; plusRef?: React.Ref<HTMLButtonElement> }) {
  const s = size === 'sm' ? 'size-9' : 'size-11';
  return (
    <div className="inline-flex items-center gap-2 rounded-2xl bg-chip p-1 ring-1 ring-rule" role="group" aria-label={`Số lượng ${name}`}>
      <button type="button" onClick={onDec} disabled={value <= 0} aria-label={`Bớt 1 ${name}`} className={cn(s, 'grid place-items-center rounded-xl text-ink hover:bg-rule disabled:opacity-40')}>
        <Minus className="size-4" aria-hidden />
      </button>
      <output aria-live="polite" className="min-w-6 text-center font-bold tabular">
        {value}
      </output>
      <button ref={plusRef} type="button" onClick={onInc} disabled={max != null && value >= max} aria-label={`Thêm 1 ${name}`} className={cn(s, 'grid place-items-center rounded-xl bg-accent text-on-accent hover:brightness-95 disabled:opacity-40')}>
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ "ảnh" sản phẩm: ô màu theo tone (dự án không dùng ảnh thật) */
/** Ảnh sản phẩm: có `src` → ảnh thật (lười tải); thiếu ảnh hoặc tải lỗi → ô màu `tone` + chữ viết tắt */
export function ProductThumb({ tone, name, size = 44, className, round, src }: { tone: string; name: string; size?: number; className?: string; round?: boolean; src?: string | null }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken)
    return (
      <img
        src={src}
        alt={name}
        width={size || undefined}
        height={size || undefined}
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className={cn('shrink-0 bg-day object-cover', round ? 'rounded-full' : 'rounded-[var(--sw-radius)]', className)}
        style={size ? { width: size, height: size } : undefined}
      />
    );
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <span
      role="img"
      aria-label={`Ảnh minh họa ${name}`}
      className={cn('relative inline-grid shrink-0 place-items-center overflow-hidden font-heading font-extrabold text-white/90', className)}
      style={{
        width: size,
        height: size,
        borderRadius: round ? '50%' : 'var(--sw-radius)',
        background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,.55), transparent 42%), radial-gradient(circle at 70% 80%, rgba(0,0,0,.22), transparent 55%), ${tone}`,
        boxShadow: 'inset -4px -6px 10px rgba(0,0,0,.16), inset 3px 3px 6px rgba(255,255,255,.5)',
        fontSize: Math.max(11, size * 0.28),
        textShadow: '0 1px 2px rgba(0,0,0,.35)',
      }}
    >
      {size >= 56 ? initials : null}
    </span>
  );
}

/* ------------------------------------------------------------------ đếm ngược (tabular-nums để không "nhảy" — TC-TYPO-05) */
export function Countdown({ to, className, onDone }: { to: string; className?: string; onDone?: () => void }) {
  const now = useNow(1000);
  const left = Date.parse(to) - now;
  const fired = useRef(false);
  useEffect(() => {
    if (left <= 0 && !fired.current) {
      fired.current = true;
      onDone?.();
    }
  }, [left, onDone]);
  return (
    <time dateTime={to} className={cn('tabular', className)} aria-label={`Còn ${countdown(left)}`}>
      {countdown(left)}
    </time>
  );
}

/* ------------------------------------------------------------------ mã QR */
export function QrImage({ value, size = 160, label }: { value: string; size?: number; label: string }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: 'M' }).then(setSrc).catch(() => setSrc(''));
  }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt={label} className="rounded-lg bg-white" /> : <div style={{ width: size, height: size }} className="skeleton" />;
}

/* ------------------------------------------------------------------ markdown an toàn (không innerHTML) cho trang chính sách */
function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)|\*([^*]+)\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[2]) out.push(<strong key={`${key}-${i++}`}>{m[2]}</strong>);
    else if (m[3]) {
      const href = m[4];
      out.push(
        href.startsWith('/') ? (
          <Link key={`${key}-${i++}`} to={href} className="text-accent underline">
            {m[3]}
          </Link>
        ) : (
          <a key={`${key}-${i++}`} href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline">
            {m[3]}
          </a>
        ),
      );
    } else if (m[5]) out.push(<em key={`${key}-${i++}`}>{m[5]}</em>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r/g, '').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) {
      i++;
      continue;
    }
    if (l.startsWith('## ')) blocks.push(<h2 key={k++} className="mt-8 mb-3 text-xl font-bold">{inline(l.slice(3))}</h2>);
    else if (l.startsWith('### ')) blocks.push(<h3 key={k++} className="mt-6 mb-2 text-lg font-bold">{inline(l.slice(4))}</h3>);
    else if (l.startsWith('> ')) blocks.push(<blockquote key={k++} className="my-4 rounded-xl border-l-4 border-meter bg-amber-50 px-4 py-3">{inline(l.slice(2))}</blockquote>);
    else if (l.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        if (!/^\|[\s|:-]+\|$/.test(lines[i])) rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim()));
        i++;
      }
      blocks.push(
        <div key={k++} className="my-4 overflow-x-auto rounded-xl ring-1 ring-rule">
          <table className="w-full text-left text-sm">
            <thead className="bg-ink/5">
              <tr>{rows[0].map((c, j) => <th key={j} className="px-3 py-2 font-semibold">{inline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.slice(1).map((r, ri) => (
                <tr key={ri} className="border-t border-rule">
                  {r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{inline(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    } else if (/^(-|\d+\.) /.test(l)) {
      const ordered = /^\d+\./.test(l);
      const items: string[] = [];
      while (i < lines.length && /^(-|\d+\.) /.test(lines[i])) items.push(lines[i++].replace(/^(-|\d+\.) /, ''));
      const L = ordered ? 'ol' : 'ul';
      blocks.push(
        <L key={k++} className={cn('my-3 space-y-1.5 pl-6', ordered ? 'list-decimal' : 'list-disc')}>
          {items.map((t, j) => <li key={j}>{inline(t, j)}</li>)}
        </L>,
      );
      continue;
    } else blocks.push(<p key={k++} className="my-3">{inline(l)}</p>);
    i++;
  }
  return <div className="prose-vn">{blocks.map((b, j) => <Fragment key={j}>{b}</Fragment>)}</div>;
}

/* ------------------------------------------------------------------ toast + trạng thái máy chủ */
export function ToastHost() {
  const { toasts, dismiss } = useToastList();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+16px)] z-[90] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} role={t.kind === 'err' ? 'alert' : 'status'} className={cn('anim-fade pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-sm shadow-lg ring-1', t.kind === 'ok' && 'bg-emerald-50 text-emerald-950 ring-emerald-300', t.kind === 'err' && 'bg-red-50 text-red-900 ring-red-300', t.kind === 'info' && 'bg-white text-ink ring-rule')}>
          {t.kind === 'ok' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : t.kind === 'err' ? <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <Info className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <span className="flex-1">{t.text}</span>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Đóng thông báo" className="-m-1 grid size-7 place-items-center rounded-lg hover:bg-black/5">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Render free ngủ sau 15 phút: báo "Máy chủ đang khởi động…" thay vì để khách nghĩ web lỗi (27.5) */
export function ServerStatusBar() {
  const [st, setSt] = useState(serverStatus.get());
  useEffect(() => serverStatus.subscribe(setSt), []);
  if (st === 'ok') return null;
  return (
    <div role="status" className="no-print fixed inset-x-0 top-0 z-[95] bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-ink">
      {st === 'waking' ? 'Máy chủ đang khởi động (khoảng 1 phút)… trang sẽ tự tải lại dữ liệu.' : 'Không kết nối được máy chủ. Vui lòng thử lại sau ít phút.'}
    </div>
  );
}

/** Dải thông báo bắt buộc trên mọi trang (22.4) */
export function DemoStrip({ className }: { className?: string }) {
  return (
    <div className={cn('relative z-[2] bg-ink px-4 py-1.5 text-center text-xs font-medium text-white', className)}>
      Website demo phục vụ học tập — không giao dịch thật · Giá và hàng hóa là dữ liệu tham khảo
    </div>
  );
}

export function Breadcrumb({ items }: { items: { to?: string; label: string }[] }) {
  const back = [...items.slice(0, -1)].reverse().find((i) => i.to);
  return (
    <nav aria-label="Đường dẫn" className="text-sm text-ink-2">
      <ol className="hidden flex-wrap items-center gap-1.5 md:flex">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>›</span>}
            {it.to && i < items.length - 1 ? (
              <Link to={it.to} className="hover:text-ink hover:underline">
                {it.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined} className={i === items.length - 1 ? 'font-semibold text-ink' : ''}>
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      {back && (
        <Link to={back.to!} className="inline-flex h-11 items-center font-semibold md:hidden">
          ‹ {back.label}
        </Link>
      )}
    </nav>
  );
}
