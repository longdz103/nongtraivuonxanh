/** 1. DASHBOARD (18.15): doanh thu, số đơn, AOV, tỷ lệ hủy, biên lãi gộp, hao hụt; cảnh báo; flash sale đang chạy */
import { useState } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, Info, Siren } from 'lucide-react';
import { A, useAQuery } from '@/controllers/admin/useAdminData';
import { useAdminAuth } from '@/controllers/admin/useAdminAuth';
import { BarChart, Card, PageHeader, StatCard } from '../../components/admin/kit';
import { Countdown } from '../../components/common/misc';
import { ErrorBox, Select, Skeleton } from '../../components/common/ui';
import { money, pct } from '@/lib/format';
import { cn } from '@/lib/cn';

export default function DashboardPage() {
  const [days, setDays] = useState(14);
  const { can } = useAdminAuth();
  const q = useAQuery(['dashboard', days], () => A.dashboard(days), { refetchInterval: 30_000 });
  const d = q.data;
  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={d ? `${d.range.from} → ${d.range.to} · doanh thu ghi nhận khi đơn Đã giao (BR-FIN-06)` : undefined}
        actions={
          <Select aria-label="Khoảng thời gian" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 w-auto">
            {[7, 14, 30, 60].map((n) => <option key={n} value={n}>{n} ngày</option>)}
          </Select>
        }
      />
      {q.error && <ErrorBox error={q.error} onRetry={() => q.refetch()} />}
      {!d ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
            <StatCard label="Doanh thu thuần" value={money(d.revenue)} />
            <StatCard label="Đơn đã giao" value={d.orders} />
            <StatCard label="AOV" value={money(d.aov)} hint="Doanh thu ÷ số đơn đã giao" />
            <StatCard label="Tỷ lệ hủy" value={pct(d.cancelRate)} tone={d.cancelRate > 0.15 ? 'bad' : 'neutral'} hint="Cảnh báo > 15%" />
            <StatCard label="Biên lãi gộp" value={pct(d.grossMargin)} tone={d.grossMargin < 0.15 ? 'warn' : 'ok'} hint="Cảnh báo < 15%" />
            <StatCard label="Tỷ lệ hao hụt" value={pct(d.shrinkageRate)} tone={d.shrinkageRate > 0.05 ? 'warn' : 'neutral'} hint="Hủy + thiếu kiểm kê ÷ giá vốn" />
          </div>
          <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <Card title="Doanh thu & lãi gộp theo ngày">
              <BarChart label="Doanh thu và lãi gộp theo ngày" data={d.revenueByDay.map((r) => ({ x: r.date.slice(5).split('-').reverse().join('/'), a: r.revenue, b: r.grossProfit }))} />
            </Card>
            <Card title={`Cảnh báo (${d.alerts.length})`}>
              {d.alerts.length ? (
                <ul className="space-y-2">
                  {d.alerts.map((a, i) => (
                    <li key={i} className={cn('flex gap-2 rounded-xl p-2.5 text-sm', a.level === 'danger' ? 'bg-red-50' : a.level === 'warn' ? 'bg-amber-50' : 'bg-sky-50')}>
                      {a.level === 'danger' ? <Siren className="mt-0.5 size-4 shrink-0 text-red-700" aria-hidden /> : a.level === 'warn' ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden /> : <Info className="mt-0.5 size-4 shrink-0 text-sky-700" aria-hidden />}
                      <span className="min-w-0 flex-1">
                        <b>{a.title}</b>
                        <span className="block text-ink-2">{a.detail}</span>
                      </span>
                      {a.link && <Link to={a.link} className="shrink-0 self-center text-xs font-semibold underline">Xem</Link>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-2">Không có cảnh báo.</p>
              )}
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Flash sale đang chạy">
              {d.runningFlashSale ? (
                <>
                  <p className="text-sm">{d.runningFlashSale.name} · còn <Countdown to={d.runningFlashSale.endsAt} className="font-semibold" /></p>
                  <ul className="mt-2 space-y-2">
                    {d.runningFlashSale.items.map((i) => (
                      <li key={i.name} className="text-sm">
                        <div className="flex justify-between"><span>{i.name}</span><span className="tabular">{i.sold}/{i.quota}</span></div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-rule"><i className="block h-full bg-hot" style={{ width: `${(i.sold / i.quota) * 100}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-sm text-ink-2">Không có phiên nào đang chạy.</p>
              )}
            </Card>
            <Card title="Ngưỡng thuế năm (500 triệu)">
              <p className="text-2xl font-extrabold tabular">{money(d.taxThreshold.cumulative)}</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-rule"><i className={cn('block h-full', d.taxThreshold.ratio >= 0.8 ? 'bg-hot' : 'bg-accent')} style={{ width: `${Math.min(100, d.taxThreshold.ratio * 100)}%` }} /></div>
              <p className="mt-1 text-xs text-ink-2">{pct(d.taxThreshold.ratio)} ngưỡng · cảnh báo khi đạt 80% (TC-TAX-04)</p>
            </Card>
            <Card title="Công nợ nhà cung cấp">
              <p className="text-2xl font-extrabold tabular">{money(d.supplierDebt)}</p>
              {can('finance') && <Link to="/admin/tien/cong-no" className="mt-2 inline-block text-sm font-semibold underline">Xem công nợ</Link>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
