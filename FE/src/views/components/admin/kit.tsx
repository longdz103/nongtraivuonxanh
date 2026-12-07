/** VIEW — bộ thành phần back-office (giao diện phẳng, bảng dày, 14px, số căn phải, tabular-nums — 26.9) */
import { type ReactNode } from 'react';
import { NavLink } from 'react-router';
import { Download } from 'lucide-react';
import { Button, EmptyState, ErrorBox, Skeleton } from '../common/ui';
import { cn } from '@/lib/cn';
import { downloadText, toCsv } from '@/lib/csv';
import { money } from '@/lib/format';
import { adminService } from '@/services/admin.service';
import { useMedia } from '@/controllers/useUi';

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-ink-2">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs({ items }: { items: { to: string; label: string; end?: boolean }[] }) {
  return (
    <nav className="no-scrollbar -mx-1 mb-4 flex gap-1 overflow-x-auto border-b border-rule px-1" aria-label="Mục con">
      {items.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cn('flex h-11 shrink-0 items-center border-b-2 px-3 text-sm font-semibold', isActive ? 'border-accent text-accent' : 'border-transparent text-ink-2 hover:text-ink')}>
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl bg-white p-4 ring-1 ring-rule', className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, tone = 'neutral' }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'neutral' | 'ok' | 'warn' | 'bad' }) {
  return (
    <div className={cn('rounded-2xl bg-white p-4 ring-1', tone === 'ok' ? 'ring-emerald-200' : tone === 'warn' ? 'ring-amber-300' : tone === 'bad' ? 'ring-red-300' : 'ring-rule')}>
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight tabular [overflow-wrap:anywhere] xl:text-[26px]">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-2">{hint}</p>}
    </div>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  /** Ẩn cột khi hiển thị dạng thẻ trên điện thoại */
  mobileHidden?: boolean;
}

/** Bảng dữ liệu: PC = bảng đầy đủ; tablet = cuộn ngang trong khung; điện thoại = thẻ (26.10, TC-RWD-06) */
export function DataTable<T>({ rows, columns, rowKey, loading, error, empty = 'Không có dữ liệu', onRow, onRetry }: { rows?: T[]; columns: Column<T>[]; rowKey: (r: T) => string | number; loading?: boolean; error?: unknown; empty?: string; onRow?: (r: T) => void; onRetry?: () => void }) {
  const phone = useMedia('(max-width: 767px)');
  if (error) return <ErrorBox error={error} onRetry={onRetry} />;
  if (loading && !rows) return <Skeleton className="h-48" />;
  if (!rows?.length) return <EmptyState title={empty} />;
  const cell = (c: Column<T>, r: T) => (c.render ? c.render(r) : String((r as Record<string, unknown>)[c.key] ?? ''));
  if (phone)
    return (
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={rowKey(r)}>
            <div role={onRow ? 'button' : undefined} tabIndex={onRow ? 0 : undefined} onClick={() => onRow?.(r)} onKeyDown={(e) => e.key === 'Enter' && onRow?.(r)} className={cn('rounded-2xl bg-white p-3 text-sm ring-1 ring-rule', onRow && 'cursor-pointer hover:ring-ink/30')}>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                {columns.filter((c) => !c.mobileHidden).map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="text-ink-2">{c.header}</dt>
                    <dd className="min-w-0 text-right tabular">{cell(c, r)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </li>
        ))}
      </ul>
    );
  return (
    <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-rule">
      <table className="w-full text-sm leading-[1.4]">
        <thead className="sticky top-0 bg-ink/[0.03] text-left text-ink-2">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn('whitespace-nowrap px-3 py-2.5 font-semibold', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={cn(loading && 'opacity-60')}>
          {rows.map((r) => (
            <tr key={rowKey(r)} onClick={() => onRow?.(r)} className={cn('border-t border-rule', onRow && 'cursor-pointer hover:bg-day')}>
              {columns.map((c) => (
                <td key={c.key} className={cn('px-3 py-2.5 align-top tabular', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.className)}>
                  {cell(c, r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Money = ({ v, className }: { v: number; className?: string }) => <span className={cn('tabular whitespace-nowrap', v < 0 && 'text-red-700', className)}>{money(v)}</span>;

/** Xuất CSV — mỗi lần xuất ghi audit log phía máy chủ (FR-28, TC-AD-03) */
export function ExportButton({ report, rows, columns }: { report: string; rows?: Record<string, unknown>[]; columns?: { key: string; label: string }[] }) {
  return (
    <Button
      variant="outline"
      size="sm"
      icon={<Download className="size-4" aria-hidden />}
      disabled={!rows?.length}
      onClick={async () => {
        await adminService.reports.logExport(report, rows!.length).catch(() => {});
        downloadText(`${report}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows!, columns));
      }}
    >
      Xuất CSV
    </Button>
  );
}

/** Biểu đồ cột đơn giản bằng SVG (không cần thư viện) — doanh thu & lãi gộp theo ngày */
export function BarChart({ data, height = 180, label }: { data: { x: string; a: number; b?: number }[]; height?: number; label: string }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b ?? 0)));
  const w = 100 / Math.max(1, data.length);
  return (
    <figure>
      <svg viewBox={`0 0 100 ${height / 3}`} preserveAspectRatio="none" className="h-[180px] w-full" role="img" aria-label={label}>
        {data.map((d, i) => {
          const h1 = (d.a / max) * (height / 3 - 2);
          const h2 = ((d.b ?? 0) / max) * (height / 3 - 2);
          return (
            <g key={d.x}>
              <rect x={i * w + w * 0.12} y={height / 3 - h1} width={w * 0.38} height={h1} fill="var(--accent)" rx="0.4">
                <title>{`${d.x}: ${money(d.a)}`}</title>
              </rect>
              {d.b != null && (
                <rect x={i * w + w * 0.52} y={height / 3 - Math.max(0, h2)} width={w * 0.38} height={Math.max(0, h2)} fill="var(--meter)" rx="0.4">
                  <title>{`${d.x}: lãi gộp ${money(d.b)}`}</title>
                </rect>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-ink-2 tabular">
        <span>{data[0]?.x}</span>
        <span className="flex gap-3"><span><i className="mr-1 inline-block size-2 rounded-sm bg-accent" />Doanh thu</span>{data.some((d) => d.b != null) && <span><i className="mr-1 inline-block size-2 rounded-sm bg-meter" />Lãi gộp</span>}</span>
        <span>{data.at(-1)?.x}</span>
      </figcaption>
    </figure>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-3 flex flex-wrap items-end gap-2 [&_input]:h-10 [&_select]:h-10 [&_select]:w-auto">{children}</div>;
}
