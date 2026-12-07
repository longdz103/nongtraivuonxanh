/** VIEW — bộ thành phần cơ bản (UI kit, mục 6.2). Chỉ hiển thị, không gọi API. */
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Loader2, Star, AlertTriangle, Inbox } from 'lucide-react';
import { cn } from '@/lib/cn';

/* ------------------------------------------------------------------ nút */
type Variant = 'primary' | 'hot' | 'ghost' | 'outline' | 'danger' | 'link';
const VARIANT: Record<Variant, string> = {
  primary: 'fx-shine bg-accent text-on-accent shadow-sm hover:bg-accent-dark hover:shadow-md hover:-translate-y-0.5',
  hot: 'fx-shine bg-hot text-on-hot shadow-sm hover:brightness-110 hover:shadow-md hover:-translate-y-0.5',
  ghost: 'bg-transparent text-ink hover:bg-accent/10 hover:text-accent',
  outline: 'bg-white text-ink ring-1 ring-rule hover:bg-accent/5 hover:text-accent hover:ring-accent hover:-translate-y-0.5 hover:shadow-sm',
  danger: 'bg-white text-hot ring-1 ring-hot/40 hover:bg-hot hover:text-white',
  link: 'bg-transparent text-accent underline underline-offset-4 hover:text-ink px-0! h-auto!',
};
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, block, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' && 'h-9 px-3 text-sm',
        size === 'md' && 'h-11 px-4 text-base',
        size === 'lg' && 'h-13 px-6 text-lg',
        VARIANT[variant],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cn('inline-grid size-11 place-items-center rounded-xl text-ink hover:bg-accent/10 hover:text-accent', className)} {...rest}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ nhãn trạng thái (luôn có chữ) */
const TONE = {
  neutral: 'bg-ink/5 text-ink ring-ink/15',
  info: 'bg-sky-50 text-sky-900 ring-sky-300',
  warn: 'bg-amber-50 text-amber-900 ring-amber-300',
  ok: 'bg-emerald-50 text-emerald-900 ring-emerald-300',
  bad: 'bg-red-50 text-red-800 ring-red-300',
  hot: 'bg-hot text-on-hot ring-hot',
} as const;
export function Badge({ tone = 'neutral', children, className }: { tone?: keyof typeof TONE; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', TONE[tone], className)}>{children}</span>;
}

/* ------------------------------------------------------------------ form */
export function Field({ label, error, hint, htmlFor, required, children, className }: { label: string; error?: string; hint?: ReactNode; htmlFor?: string; required?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
        {required && <span className="text-hot" aria-hidden> *</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="flex items-center gap-1 text-sm text-red-700">
          <AlertTriangle className="size-3.5" aria-hidden /> {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-2">{hint}</p>
      ) : null}
    </div>
  );
}
const fieldCls = 'h-12 w-full rounded-xl border border-rule bg-white/90 px-3.5 text-base text-ink placeholder:text-ink-2/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 aria-[invalid=true]:border-red-500';
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn(fieldCls, className)} {...p} />;
});
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...p }, ref) {
  return (
    <select ref={ref} className={cn(fieldCls, 'appearance-auto pr-8', className)} {...p}>
      {children}
    </select>
  );
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn(fieldCls, 'h-auto min-h-24 py-3', className)} {...p} />;
});

/** Ô chọn dạng thẻ (kiểu giao, phương thức thanh toán, khung giờ) — radio thật để dùng bàn phím */
export function ChoiceCard({ name, value, checked, onChange, disabled, title, hint, right, compact }: { name: string; value: string; checked: boolean; onChange: (v: string) => void; disabled?: boolean; title: ReactNode; hint?: ReactNode; right?: ReactNode; compact?: boolean }) {
  return (
    <label className={cn('relative flex cursor-pointer items-start gap-3 rounded-xl border bg-white/80 transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-hot', compact ? 'p-2.5' : 'p-3.5', checked ? 'border-ink ring-1 ring-ink' : 'border-rule hover:border-ink/40', disabled && 'cursor-not-allowed opacity-50')}>
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={() => onChange(value)} className="mt-1 size-4 accent-[var(--ink)]" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">{title}</span>
        {hint && <span className="mt-0.5 block text-sm text-ink-2">{hint}</span>}
      </span>
      {right && <span className="shrink-0 text-sm font-semibold tabular">{right}</span>}
    </label>
  );
}

/* ------------------------------------------------------------------ trạng thái tải / rỗng / lỗi (mục 6.2) */
export function Spinner({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-10 text-ink-2">
      <Loader2 className="size-5 animate-spin" aria-hidden /> <span>{label}</span>
    </div>
  );
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />;
}
export function EmptyState({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-rule bg-white/50 px-6 py-12 text-center">
      <div className="text-ink-2">{icon ?? <Inbox className="size-8" aria-hidden />}</div>
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="max-w-md text-ink-2">{children}</div>}
      {action}
    </div>
  );
}
export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Có lỗi xảy ra.';
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900">
      <p className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="size-4" aria-hidden /> {msg}
      </p>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return (
    <nav aria-label="Phân trang" className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
      <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ‹ Trước
      </Button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-ink-2">…</span>}
          <Button size="sm" variant={n === page ? 'primary' : 'outline'} aria-current={n === page ? 'page' : undefined} onClick={() => onChange(n)} className="min-w-9">
            {n}
          </Button>
        </span>
      ))}
      <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Sau ›
      </Button>
    </nav>
  );
}

export function Stars({ value, size = 16, label }: { value: number; size?: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={label ?? `${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} width={size} height={size} className={i <= Math.round(value) ? 'fill-amber-400 text-amber-500' : 'text-ink/20'} aria-hidden />
      ))}
    </span>
  );
}

export function SectionTitle({ children, sub, action, as: As = 'h2' }: { children: ReactNode; sub?: ReactNode; action?: ReactNode; as?: 'h1' | 'h2' | 'h3' }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <As className="font-heading text-2xl font-extrabold uppercase tracking-tight md:text-3xl">{children}</As>
        {sub && <p className="mt-1 text-sm text-ink-2">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
