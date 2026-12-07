/**
 * 10. BÁO CÁO & XUẤT DỮ LIỆU (20.4, 21, 30): lãi gộp, dòng tiền, thuế tạm tính, đối chiếu Đơn ↔ Phiếu ↔ Tiền ↔ Kho, KPI,
 * nhập–xuất–tồn, flash sale; xuất CSV (mỗi lần xuất ghi log).
 * 11. HỆ THỐNG: tạo nhân viên, gán vai trò, khóa; audit log trước/sau; cấu hình cửa hàng, tax profile, giờ mở cửa.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { A, useAMutation, useAQuery } from '@/controllers/admin/useAdminData';
import { useAdminAuth } from '@/controllers/admin/useAdminAuth';
import { BarChart, Card, DataTable, ExportButton, Money, PageHeader, StatCard, Tabs, Toolbar, type Column } from '../../components/admin/kit';
import { Badge, Button, Field, Input, Pagination, Select, Spinner } from '../../components/common/ui';
import { Modal } from '../../components/common/overlay';
import { dateTime, money, pct } from '@/lib/format';
import { cn } from '@/lib/cn';
import { ROLE_LABEL } from '@/models/user';
import { staffSchema, type AuditLog, type KpiRow, type ReconcileIssue, type StaffForm, type StaffRow, type StockSummaryRow, type SystemSettings } from '@/models/admin';

const RTABS = [
  { to: '/admin/bao-cao', label: 'Lãi gộp', end: true },
  { to: '/admin/bao-cao/dong-tien', label: 'Dòng tiền' },
  { to: '/admin/bao-cao/doi-chieu', label: 'Đối chiếu' },
  { to: '/admin/bao-cao/thue', label: 'Thuế' },
  { to: '/admin/bao-cao/kpi', label: 'KPI' },
  { to: '/admin/bao-cao/nhap-xuat-ton', label: 'Nhập – Xuất – Tồn' },
  { to: '/admin/bao-cao/flash-sale', label: 'Flash sale' },
];
const iso = (d: Date) => d.toISOString().slice(0, 10);
function useRange(days = 30) {
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - (days - 1) * 86_400_000)));
  const [to, setTo] = useState(() => iso(new Date()));
  const ui = (
    <>
      <Input type="date" aria-label="Từ ngày" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
      <Input type="date" aria-label="Đến ngày" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
    </>
  );
  return { from, to, ui };
}

export function GrossProfitPage() {
  const r = useRange(30);
  const q = useAQuery(['gp', r.from, r.to], () => A.reports.grossProfit(r.from, r.to));
  const t = q.data?.totals;
  return (
    <>
      <PageHeader title="Báo cáo & xuất CSV" sub="Doanh thu ghi nhận khi đơn Đã giao; giảm giá flash sale là giảm doanh thu, không phải chi phí marketing (BR-FS-07). QA đối chiếu với câu SQL ở DA/sql (30.4)" />
      <Tabs items={RTABS} />
      <Toolbar>{r.ui}<ExportButton report="lai-gop" rows={q.data?.rows as unknown as Record<string, unknown>[]} /></Toolbar>
      {!t ? <Spinner /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Doanh thu hàng hóa thuần" value={money(t.netRevenue)} hint={`đã trừ hoàn tiền ${money(t.refunds)}`} />
            <StatCard label="Giá vốn (COGS)" value={money(t.cogs)} />
            <StatCard label="Lãi gộp" value={money(t.grossProfit)} hint={`Biên ${pct(t.grossMargin)}`} tone={t.grossMargin < 0.15 ? 'warn' : 'ok'} />
            <StatCard label="Lợi nhuận quản trị trước thuế" value={money(t.profitBeforeTax)} tone={t.profitBeforeTax < 0 ? 'bad' : 'neutral'} />
            <StatCard label="Thu phí giao" value={money(t.shippingIncome)} />
            <StatCard label="Chi phí vận hành (gồm hao hụt)" value={money(t.operatingExpenses)} />
            <StatCard label="Hao hụt" value={money(t.shrinkage)} />
            <StatCard label="Giảm giá flash sale" value={money(t.flashSaleDiscount)} hint="Ghi giảm doanh thu" />
          </div>
          <Card title="Theo ngày"><BarChart label="Doanh thu và lãi gộp theo ngày" data={q.data!.rows.map((x) => ({ x: x.date.slice(5).split('-').reverse().join('/'), a: x.revenue, b: x.grossProfit }))} /></Card>
          <DataTable rows={q.data!.rows.filter((x) => x.orders)} rowKey={(x) => x.date} columns={[
            { key: 'd', header: 'Ngày', render: (x) => x.date },
            { key: 'o', header: 'Đơn', align: 'right', render: (x) => x.orders },
            { key: 'r', header: 'Doanh thu', align: 'right', render: (x) => <Money v={x.revenue} /> },
            { key: 'c', header: 'Giá vốn', align: 'right', render: (x) => <Money v={x.cogs} /> },
            { key: 'g', header: 'Lãi gộp', align: 'right', render: (x) => <Money v={x.grossProfit} /> },
          ]} />
        </div>
      )}
    </>
  );
}

export function CashflowPage() {
  const r = useRange(30);
  const q = useAQuery(['cf', r.from, r.to], () => A.reports.cashflow(r.from, r.to));
  return (
    <>
      <PageHeader title="Dòng tiền" sub="Số dư cuối kỳ = đầu kỳ + thu − chi; dòng tiền thuần không tính tài khoản COD ở shipper (20.4)" />
      <Tabs items={RTABS} />
      <Toolbar>{r.ui}<ExportButton report="dong-tien" rows={q.data?.byCategory as unknown as Record<string, unknown>[]} /></Toolbar>
      {!q.data ? <Spinner /> : (
        <div className="space-y-4">
          <DataTable rows={q.data.accounts} rowKey={(a) => a.code} columns={[
            { key: 'n', header: 'Tài khoản', render: (a) => <b>{a.name}</b> },
            { key: 'o', header: 'Đầu kỳ', align: 'right', render: (a) => <Money v={a.opening} /> },
            { key: 'i', header: 'Thu', align: 'right', render: (a) => <Money v={a.inflow} /> },
            { key: 'u', header: 'Chi', align: 'right', render: (a) => <Money v={-a.outflow} /> },
            { key: 'c', header: 'Cuối kỳ', align: 'right', render: (a) => <b><Money v={a.closing} /></b> },
          ]} />
          <StatCard label="Dòng tiền thuần trong kỳ" value={money(q.data.netCashflow)} tone={q.data.netCashflow < 0 ? 'warn' : 'ok'} hint="Tiền chi nhập hàng làm quỹ giảm nhưng không có nghĩa là lỗ" />
          <Card title="Theo khoản">
            <ul className="divide-y divide-rule text-sm">{q.data.byCategory.map((c) => <li key={`${c.category}${c.direction}`} className="flex justify-between py-1.5"><span>{c.label}</span><Money v={c.direction === 'IN' ? c.amount : -c.amount} /></li>)}</ul>
          </Card>
        </div>
      )}
    </>
  );
}

const CHECK_LABEL: Record<ReconcileIssue['check'], string> = { ORDER_RECEIPT: 'Đơn ↔ Phiếu', ORDER_CASH: 'Đơn ↔ Tiền', ORDER_STOCK: 'Đơn ↔ Kho', RECEIPT_ANOMALY: 'Phiếu bất thường', BALANCE_LEDGER: 'Số dư ↔ Sổ kho' };
export function ReconciliationPage() {
  const q = useAQuery(['reconcile'], A.reports.reconciliation);
  return (
    <>
      <PageHeader title="Đối chiếu Đơn ↔ Phiếu ↔ Tiền ↔ Kho" sub="Chỉ liệt kê bản ghi lệch để admin xử lý; chạy mỗi đêm và theo yêu cầu (18.14)" actions={<Button variant="outline" size="sm" onClick={() => q.refetch()}>Chạy lại</Button>} />
      <Tabs items={RTABS} />
      <Toolbar><ExportButton report="doi-chieu" rows={q.data as unknown as Record<string, unknown>[]} /></Toolbar>
      <DataTable rows={q.data} rowKey={(r) => `${r.check}${r.orderCode}${r.receiptNo}${r.productName}${r.detail}`} loading={q.isFetching} error={q.error} empty="Không có bản ghi lệch" columns={[
        { key: 'c', header: 'Kiểm tra', render: (r) => <Badge tone="warn">{CHECK_LABEL[r.check]}</Badge> },
        { key: 'o', header: 'Đơn', render: (r) => (r.orderCode ? <Link className="underline" to={`/admin/don-hang/${r.orderCode}`}>{r.orderCode}</Link> : '—') },
        { key: 'r', header: 'Phiếu', render: (r) => r.receiptNo ?? '—' },
        { key: 'p', header: 'Sản phẩm', render: (r) => r.productName ?? '—', mobileHidden: true },
        { key: 'd', header: 'Chi tiết', render: (r) => r.detail },
      ]} />
    </>
  );
}

export function TaxReportPage() {
  const q = useAQuery(['tax'], () => A.reports.tax());
  const d = q.data;
  return (
    <>
      <PageHeader title="Thuế tạm tính" sub="Đọc thuế snapshot trên dòng đơn, không đọc cấu hình hiện tại (21.2). Không phải tư vấn thuế." />
      <Tabs items={RTABS} />
      {!d ? <Spinner /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard label="Tax profile đang dùng" value={<span className="text-xl">{d.profile}</span>} />
            <StatCard label="Lũy kế năm" value={money(d.cumulativeYear)} hint={`${pct(d.ratio)} ngưỡng ${money(d.threshold)}`} tone={d.ratio >= 0.8 ? 'bad' : 'neutral'} />
            <StatCard label="Kỳ" value={d.quarter} />
          </div>
          <DataTable rows={d.byCategory} rowKey={(c) => c.taxCategory} columns={[
            { key: 't', header: 'Nhóm thuế', render: (c) => c.taxCategory },
            { key: 'r', header: 'Doanh thu', align: 'right', render: (c) => <Money v={c.revenue} /> },
            { key: 'p', header: 'Thuế suất', align: 'right', render: (c) => `${c.rate}%` },
            { key: 'v', header: 'Thuế đầu ra tạm tính', align: 'right', render: (c) => <Money v={c.vat} /> },
          ]} />
        </div>
      )}
    </>
  );
}

export function KpiPage() {
  const [days, setDays] = useState(7);
  const q = useAQuery(['kpi', days], () => A.reports.kpi(days));
  const cols: Column<KpiRow>[] = [
    { key: 'l', header: 'KPI', render: (r) => <b>{r.label}</b> },
    { key: 'v', header: 'Giá trị', align: 'right', render: (r) => <span className={cn('font-semibold', r.status === 'danger' && 'text-red-700', r.status === 'warn' && 'text-amber-700')}>{r.value}</span> },
    { key: 's', header: 'Trạng thái', render: (r) => <Badge tone={r.status === 'ok' ? 'ok' : r.status === 'warn' ? 'warn' : 'bad'}>{r.status === 'ok' ? 'Ổn' : 'Cảnh báo'}</Badge> },
    { key: 't', header: 'Ngưỡng', render: (r) => r.threshold ?? '—', mobileHidden: true },
    { key: 'f', header: 'Công thức', render: (r) => <span className="text-ink-2">{r.formula}</span>, mobileHidden: true },
  ];
  return (
    <>
      <PageHeader title="KPI (từ điển 30.1)" sub="Chuyển đổi checkout chỉ có số liệu khi khách đồng ý cookie phân tích" actions={<Select aria-label="Kỳ" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 w-auto">{[7, 14, 30].map((n) => <option key={n} value={n}>{n} ngày</option>)}</Select>} />
      <Tabs items={RTABS} />
      <DataTable rows={q.data} columns={cols} rowKey={(r) => r.key} loading={q.isFetching} error={q.error} />
    </>
  );
}

export function StockSummaryPage() {
  const r = useRange(30);
  const q = useAQuery(['nxt', r.from, r.to], () => A.reports.stockSummary(r.from, r.to));
  const sum = (k: keyof StockSummaryRow) => q.data?.reduce((a, x) => a + Number(x[k]), 0) ?? 0;
  return (
    <>
      <PageHeader title="Nhập – Xuất – Tồn" sub="Tồn đầu + nhập − xuất = tồn cuối (số lượng và giá trị); tổng phải khớp sổ kho (TC-INV-10)" />
      <Tabs items={RTABS} />
      <Toolbar>{r.ui}<ExportButton report="nhap-xuat-ton" rows={q.data as unknown as Record<string, unknown>[]} /></Toolbar>
      {q.data && <p className="mb-2 text-sm tabular">Tổng: đầu {sum('openingQty')} + nhập {sum('inQty')} − xuất {sum('outQty')} = cuối <b>{sum('closingQty')}</b> · giá trị cuối {money(sum('closingValue'))}</p>}
      <DataTable rows={q.data?.filter((x) => x.openingQty || x.inQty || x.outQty)} rowKey={(x) => x.productId} loading={q.isFetching} error={q.error} columns={[
        { key: 'n', header: 'Sản phẩm', render: (x) => <Link className="underline" to={`/admin/kho/the-kho/${x.productId}`}>{x.name}</Link> },
        { key: 'o', header: 'Tồn đầu', align: 'right', render: (x) => x.openingQty },
        { key: 'i', header: 'Nhập', align: 'right', render: (x) => x.inQty },
        { key: 'u', header: 'Xuất', align: 'right', render: (x) => x.outQty },
        { key: 'c', header: 'Tồn cuối', align: 'right', render: (x) => <b>{x.closingQty}</b> },
        { key: 'cv', header: 'Giá trị cuối', align: 'right', render: (x) => <Money v={x.closingValue} />, mobileHidden: true },
      ]} />
    </>
  );
}

export function FlashReportPage() {
  const q = useAQuery(['flash-report'], A.reports.flashSales);
  return (
    <>
      <PageHeader title="Báo cáo flash sale" sub="Tỷ lệ bán hết suất (cảnh báo < 50%); doanh thu trong phiên" />
      <Tabs items={RTABS} />
      <Toolbar><ExportButton report="flash-sale" rows={q.data as unknown as Record<string, unknown>[]} /></Toolbar>
      <DataTable rows={q.data} rowKey={(x) => `${x.session}${x.date}`} loading={q.isFetching} columns={[
        { key: 'd', header: 'Ngày', render: (x) => x.date },
        { key: 's', header: 'Phiên', render: (x) => x.session },
        { key: 'q', header: 'Suất', align: 'right', render: (x) => `${x.sold}/${x.quota}` },
        { key: 't', header: 'Bán hết', align: 'right', render: (x) => <span className={cn(x.sellThrough < 0.5 && 'text-amber-700')}>{pct(x.sellThrough)}</span> },
        { key: 'r', header: 'Doanh thu', align: 'right', render: (x) => <Money v={x.revenue} /> },
      ]} />
    </>
  );
}

/* =================================================================== hệ thống */
const STABS = [
  { to: '/admin/he-thong', label: 'Nhân viên', end: true },
  { to: '/admin/he-thong/audit', label: 'Audit log' },
  { to: '/admin/he-thong/cau-hinh', label: 'Cấu hình' },
];

export function StaffPage() {
  const { me } = useAdminAuth();
  const q = useAQuery(['staff'], A.system.staff);
  const create = useAMutation((v: StaffForm) => A.system.createStaff(v), (s) => `Đã tạo tài khoản ${s.username ?? s.fullName}`);
  const setStatus = useAMutation((v: { id: number; s: 'active' | 'blocked' }) => A.system.setStaffStatus(v.id, v.s), 'Đã cập nhật — tài khoản khóa nhận 403 ở request kế tiếp (TC-AUTH-S07)');
  const setRole = useAMutation((v: { id: number; role: string }) => A.system.setStaffRole(v.id, v.role), 'Đã đổi vai trò');
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<StaffForm>({ resolver: zodResolver(staffSchema), defaultValues: { fullName: '', username: '', phone: '', role: 'sales', tempPassword: '' } });
  const cols: Column<StaffRow>[] = [
    { key: 'n', header: 'Nhân viên', render: (r) => <><b>{r.fullName}</b><span className="block text-xs text-ink-2">{r.username ?? r.email ?? ''}{r.phone ? ` · ${r.phone}` : ''}</span></> },
    { key: 'r', header: 'Vai trò', render: (r) => (r.id === me?.id ? ROLE_LABEL[r.role] : <Select aria-label="Vai trò" value={r.role} onChange={(e) => setRole.mutate({ id: r.id, role: e.target.value })} className="h-9 w-auto"><option value="sales">{ROLE_LABEL.sales}</option><option value="warehouse">{ROLE_LABEL.warehouse}</option><option value="admin">{ROLE_LABEL.admin}</option></Select>) },
    { key: 's', header: 'Trạng thái', render: (r) => <Badge tone={r.status === 'active' ? 'ok' : 'bad'}>{r.status === 'active' ? 'Hoạt động' : 'Đã khóa'}</Badge> },
    { key: 'a', header: '', render: (r) => r.id !== me?.id && <Button size="sm" variant={r.status === 'active' ? 'danger' : 'outline'} onClick={() => setStatus.mutate({ id: r.id, s: r.status === 'active' ? 'blocked' : 'active' })}>{r.status === 'active' ? 'Khóa' : 'Mở'}</Button> },
  ];
  return (
    <>
      <PageHeader title="Hệ thống & phân quyền" sub="Chỉ admin tạo tài khoản nhân viên (tên tài khoản + SĐT + mật khẩu tạm). Nhân viên đăng nhập rồi tự đổi mật khẩu." actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => { reset(); setOpen(true); }}>Tạo nhân viên</Button>} />
      <Tabs items={STABS} />
      <DataTable rows={q.data} columns={cols} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} />
      <Modal open={open} onClose={() => setOpen(false)} title="Tạo tài khoản nhân viên" footer={<Button loading={create.isPending} onClick={handleSubmit((v) => create.mutate(v, { onSuccess: () => setOpen(false) }))}>Tạo</Button>}>
        <div className="grid gap-3">
          <Field label="Tên tài khoản" htmlFor="sf-u" error={errors.username?.message} required><Input id="sf-u" autoCapitalize="none" {...register('username')} /></Field>
          <Field label="Số điện thoại" htmlFor="sf-ph" error={errors.phone?.message} required><Input id="sf-ph" type="tel" {...register('phone')} /></Field>
          <Field label="Họ tên" htmlFor="sf-n" error={errors.fullName?.message} required><Input id="sf-n" {...register('fullName')} /></Field>
          <Field label="Vai trò" htmlFor="sf-r"><Select id="sf-r" {...register('role')}><option value="sales">{ROLE_LABEL.sales}</option><option value="warehouse">{ROLE_LABEL.warehouse}</option><option value="admin">{ROLE_LABEL.admin}</option></Select></Field>
          <Field label="Mật khẩu tạm" htmlFor="sf-p" error={errors.tempPassword?.message} hint="Nhân viên đổi ở lần đăng nhập đầu"><Input id="sf-p" type="password" autoComplete="new-password" {...register('tempPassword')} /></Field>
        </div>
      </Modal>
    </>
  );
}

export function AuditPage() {
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const q = useAQuery(['audit', actor, action, page], () => A.system.audit({ actor, action, page }));
  const [sel, setSel] = useState<AuditLog | null>(null);
  return (
    <>
      <PageHeader title="Audit log" sub="Ai, làm gì, lúc nào, dữ liệu trước/sau; không chứa mật khẩu, token, SĐT đầy đủ (BR11)" />
      <Tabs items={STABS} />
      <Toolbar>
        <Input aria-label="Người thao tác" placeholder="Người thao tác" value={actor} onChange={(e) => { setActor(e.target.value); setPage(1); }} className="w-48" />
        <Input aria-label="Hành động" placeholder="Hành động (vd: order.status)" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="w-56" />
      </Toolbar>
      <DataTable rows={q.data?.items} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} onRow={setSel} empty="Chưa có thao tác nào — thử đổi trạng thái một đơn" columns={[
        { key: 'at', header: 'Lúc', render: (r) => dateTime(r.at) },
        { key: 'ac', header: 'Người', render: (r) => <>{r.actor}<span className="block text-xs text-ink-2">{ROLE_LABEL[r.role]}</span></> },
        { key: 'a', header: 'Hành động', render: (r) => <code className="text-xs">{r.action}</code> },
        { key: 'o', header: 'Đối tượng', render: (r) => `${r.objectType} #${r.objectId}` },
        { key: 't', header: 'Trace', render: (r) => <code className="text-xs">{r.traceId}</code>, mobileHidden: true },
      ]} />
      {q.data && <Pagination page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onChange={setPage} />}
      <Modal open={Boolean(sel)} onClose={() => setSel(null)} title={sel?.action ?? ''} wide>
        <div className="grid gap-3 md:grid-cols-2">
          <div><p className="mb-1 font-semibold">Trước</p><pre className="overflow-auto rounded-xl bg-day p-3 text-xs">{JSON.stringify(sel?.before ?? null, null, 2)}</pre></div>
          <div><p className="mb-1 font-semibold">Sau</p><pre className="overflow-auto rounded-xl bg-day p-3 text-xs">{JSON.stringify(sel?.after ?? null, null, 2)}</pre></div>
        </div>
      </Modal>
    </>
  );
}

export function SettingsPage() {
  const q = useAQuery(['settings'], A.system.settings);
  const profiles = useAQuery(['tax-profiles'], A.system.taxProfiles);
  const save = useAMutation((s: SystemSettings) => A.system.saveSettings(s), 'Đã lưu — đổi tax profile chỉ áp dụng cho đơn tạo sau thời điểm đổi (TC-TAX-03)');
  const [s, setS] = useState<SystemSettings | null>(null);
  useEffect(() => { if (q.data) setS(q.data); }, [q.data]);
  if (!s) return <Spinner />;
  const f = (k: keyof SystemSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setS({ ...s, [k]: e.target.value });
  return (
    <>
      <PageHeader title="Cấu hình" actions={<Button loading={save.isPending} onClick={() => save.mutate(s)}>Lưu</Button>} />
      <Tabs items={STABS} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Cửa hàng (hiện ở khối liên hệ, phiếu bán hàng)">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tên cửa hàng" htmlFor="st-n"><Input id="st-n" value={s.storeName} onChange={f('storeName')} /></Field>
            <Field label="Hotline" htmlFor="st-h"><Input id="st-h" value={s.hotline} onChange={f('hotline')} /></Field>
            <Field label="Zalo OA" htmlFor="st-z"><Input id="st-z" value={s.zaloUrl} onChange={f('zaloUrl')} /></Field>
            <Field label="Messenger" htmlFor="st-m"><Input id="st-m" value={s.messengerUrl} onChange={f('messengerUrl')} /></Field>
            <Field label="Email" htmlFor="st-e"><Input id="st-e" value={s.email} onChange={f('email')} /></Field>
            <Field label="Giờ hỗ trợ" htmlFor="st-sh"><Input id="st-sh" value={s.supportHours} onChange={f('supportHours')} /></Field>
            <Field label="Địa chỉ" htmlFor="st-a" className="sm:col-span-2"><Input id="st-a" value={s.address} onChange={f('address')} /></Field>
            <Field label="Mở cửa" htmlFor="st-o"><Input id="st-o" type="time" value={s.openHours.open} onChange={(e) => setS({ ...s, openHours: { ...s.openHours, open: e.target.value } })} /></Field>
            <Field label="Đóng cửa" htmlFor="st-c"><Input id="st-c" type="time" value={s.openHours.close} onChange={(e) => setS({ ...s, openHours: { ...s.openHours, close: e.target.value } })} /></Field>
          </div>
        </Card>
        <Card title="Thuế (chương 21)">
          <Field label="Tax profile" htmlFor="st-t" hint="Mặc định demo: HO_KD_DUOI_NGUONG (thuế 0). Giá hiển thị đã gồm thuế.">
            <Select id="st-t" value={s.taxProfile} onChange={f('taxProfile')}>{profiles.data?.map((p) => <option key={p.code} value={p.code}>{p.code} — {p.name}</option>)}</Select>
          </Field>
          <ul className="mt-3 space-y-1 text-sm">{profiles.data?.find((p) => p.code === s.taxProfile) && Object.entries(profiles.data.find((p) => p.code === s.taxProfile)!.rates).map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><span>{v}%</span></li>)}</ul>
          <label className="mt-4 flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={s.aiFreeAskEnabled} onChange={(e) => setS({ ...s, aiFreeAskEnabled: e.target.checked })} /> Bật “Hỏi tự do” bằng AI</label>
        </Card>
      </div>
    </>
  );
}
