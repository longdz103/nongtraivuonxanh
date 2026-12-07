/** VIEW — mảnh nhỏ của cửa hàng: nút đăng nhập, nút Google, nhãn trạng thái đơn, khối liên hệ, dòng thời gian, thẻ công thức */
import { Link } from 'react-router';
import { Clock, MessageCircle, Phone, Mail, MapPin, Leaf, Timer, ChefHat } from 'lucide-react';
import { Badge } from '../common/ui';
import { cn } from '@/lib/cn';
import { dateTime } from '@/lib/format';
import { useStoreInfo } from '@/controllers/useContent';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type OrderStatus, type TimelineEntry } from '@/models/order';
import { DISH_TYPE_LABEL, type RecipeSummary } from '@/models/recipe';

/** Nút "Đăng nhập" → trang /dang-nhap, quay lại `next` sau khi đăng nhập */
export function LoginButton({ next, label = 'Đăng nhập', className }: { next?: string; label?: string; className?: string }) {
  const to = next ? `/dang-nhap?next=${encodeURIComponent(next)}` : '/dang-nhap';
  return (
    <Link to={to} className={cn('inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent hover:brightness-110', className)}>
      {label}
    </Link>
  );
}

/** Nút theo hướng dẫn thương hiệu Google: đúng nhãn + biểu tượng, không phủ kính lên logo (26.3) */
export function GoogleButton({ onClick, loading, label = 'Đăng nhập bằng Google', className }: { onClick: () => void; loading?: boolean; label?: string; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={loading} className={cn('inline-flex h-11 items-center gap-3 rounded-full border border-[#747775] bg-white px-4 text-sm font-medium text-[#1f1f1f] hover:bg-[#f8f9fa] disabled:opacity-60', className)} data-no-fx>
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      {loading ? 'Đang chuyển…' : label}
    </button>
  );
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={ORDER_STATUS_TONE[status]}>{ORDER_STATUS_LABEL[status]}</Badge>;
}

/** Khối liên hệ: đầu/chân trang, trang đơn, trang cảm ơn (18.12, TC-SUP-01) */
export function ContactBlock({ compact, className }: { compact?: boolean; className?: string }) {
  const { data: s } = useStoreInfo();
  if (!s) return null;
  const tel = s.hotline.replace(/\s/g, '');
  return (
    <div className={cn('rounded-2xl bg-white/75 p-4 ring-1 ring-rule', className)}>
      {!compact && <p className="mb-2 font-bold">Cần hỗ trợ đơn hàng?</p>}
      <div className={cn('flex flex-wrap gap-2', compact && 'gap-1.5')}>
        <a href={`tel:${tel}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-3.5 text-sm font-semibold text-on-accent">
          <Phone className="size-4" aria-hidden /> Hotline {s.hotline}
        </a>
        <a href={s.zaloUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0068ff] px-3.5 text-sm font-semibold text-white">
          <MessageCircle className="size-4" aria-hidden /> Zalo
        </a>
        <a href={s.messengerUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-3.5 text-sm font-semibold ring-1 ring-rule">
          <MessageCircle className="size-4" aria-hidden /> Messenger
        </a>
      </div>
      {!compact && (
        <ul className="mt-3 space-y-1 text-sm text-ink-2">
          <li className="flex items-center gap-2"><Clock className="size-4" aria-hidden /> Hỗ trợ {s.supportHours} hằng ngày (số demo)</li>
          <li className="flex items-center gap-2"><Mail className="size-4" aria-hidden /> {s.email}</li>
          <li className="flex items-center gap-2"><MapPin className="size-4" aria-hidden /> {s.address}</li>
        </ul>
      )}
    </div>
  );
}

/** Dòng thời gian trạng thái đọc từ OrderStatusHistory (18.10) */
export function OrderTimeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="relative space-y-4 border-l-2 border-rule pl-5">
      {entries.map((e, i) => {
        const last = i === entries.length - 1;
        return (
          <li key={i} className="relative">
            <span aria-hidden className={cn('absolute -left-[27px] top-1 size-3.5 rounded-full ring-4 ring-white', last ? 'bg-accent' : 'bg-ink/30')} />
            <p className={cn('font-semibold', last && 'text-accent')}>{ORDER_STATUS_LABEL[e.status]}</p>
            <p className="text-sm text-ink-2 tabular">{dateTime(e.at)}</p>
            {e.note && <p className="text-sm">{e.note}</p>}
          </li>
        );
      })}
    </ol>
  );
}

export function RecipeCard({ r, compact }: { r: RecipeSummary; compact?: boolean }) {
  return (
    <Link to={`/cong-thuc/${r.slug}`} data-tilt className="group flex h-full flex-col overflow-hidden rounded-lg bg-white ring-1 ring-rule transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:ring-accent" data-tone={r.tone}>
      <div className="relative aspect-[4/3] overflow-hidden" style={{ background: `linear-gradient(135deg, ${r.tone}, ${r.tone}aa)` }}>
        {r.imageUrl ? (
          <img src={r.imageUrl} alt={r.name} loading="lazy" decoding="async" className="size-full object-cover transition duration-300 group-hover:scale-105" />
        ) : (
          <ChefHat className="absolute bottom-3 right-3 size-8 text-white/80" aria-hidden />
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {r.isVegetarian && <Badge tone="ok"><Leaf className="size-3" aria-hidden /> Chay</Badge>}
          {r.fullBuy ? <Badge tone="neutral" className="bg-white/90">Mua đủ ở cửa hàng</Badge> : <Badge tone="warn" className="bg-white/90">Cần mua thêm</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <h3 className="text-base font-semibold leading-snug group-hover:text-accent md:text-lg">{r.name}</h3>
        {!compact && <p className="line-clamp-2 text-sm text-ink-2">{r.description}</p>}
        <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-0.5 pt-2 text-xs text-ink-2 md:text-sm">
          <span className="inline-flex items-center gap-1"><Timer className="size-4" aria-hidden /> {r.cookMinutes} phút</span>
          <span>{DISH_TYPE_LABEL[r.dishType]}</span>
          <span>{r.difficulty}</span>
        </p>
        {!r.fullBuy && r.missingNotSold.length > 0 && <p className="text-xs text-amber-800">Cửa hàng không bán: {r.missingNotSold.join(', ')}</p>}
      </div>
    </Link>
  );
}
