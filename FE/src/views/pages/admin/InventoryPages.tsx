/**
 * 5. KHO (chương 19): số dư tồn (on_hand, reserved, damaged, available, giá vốn BQ, giá trị, số ngày đủ bán),
 * thẻ kho theo SKU (sổ chỉ ghi thêm), lô & HSD, phiếu nhập (duyệt mới ghi sổ), phiếu hủy (lý do + ảnh, > 500.000đ cần duyệt),
 * kiểm kê (lệch > 5% cần duyệt). Nhân viên kho dùng được trên điện thoại.
 */
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { A, useAMutation, useAQuery } from '@/controllers/admin/useAdminData';
import { useAdminAuth } from '@/controllers/admin/useAdminAuth';
import { Card, DataTable, ExportButton, Money, PageHeader, Tabs, Toolbar, type Column } from '../../components/admin/kit';
import { Badge, Button, ErrorBox, Field, Input, Select, Spinner, Textarea } from '../../components/common/ui';
import { Modal } from '../../components/common/overlay';
import { date, dateTime, money } from '@/lib/format';
import { compressImage } from '@/lib/image';
import { newIdempotencyKey } from '@/lib/id';
import { cn } from '@/lib/cn';
import { disposalSchema, goodsReceiptSchema, MOVEMENT_LABEL, type ApprovalStatus, type Batch, type DisposalForm, type GoodsReceiptForm, type InventoryBalance, type LedgerRow } from '@/models/admin';

const TABS = [
  { to: '/admin/kho', label: 'Tồn kho', end: true },
  { to: '/admin/kho/lo', label: 'Lô & HSD' },
  { to: '/admin/kho/phieu-nhap', label: 'Phiếu nhập' },
  { to: '/admin/kho/phieu-huy', label: 'Phiếu hủy' },
  { to: '/admin/kho/kiem-ke', label: 'Kiểm kê' },
];
const APPROVAL: Record<ApprovalStatus, { label: string; tone: 'ok' | 'warn' | 'bad' | 'neutral' }> = {
  DRAFT: { label: 'Nháp', tone: 'neutral' },
  PENDING_APPROVAL: { label: 'Chờ duyệt', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt', tone: 'ok' },
  RECEIVED: { label: 'Đã nhập kho', tone: 'ok' },
  REJECTED: { label: 'Từ chối', tone: 'bad' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};

export function BalancesPage() {
  const [p, setP] = useSearchParams();
  const filter = (p.get('filter') ?? '') as '' | 'low' | 'near-expiry' | 'out';
  const [q, setQ] = useState('');
  const list = useAQuery(['balances', filter, q], () => A.inventory.balances({ q, filter }));
  const total = list.data?.reduce((a, r) => a + r.stockValue, 0) ?? 0;
  const cols: Column<InventoryBalance>[] = [
    { key: 'name', header: 'Sản phẩm', render: (r) => <Link to={`/admin/kho/the-kho/${r.productId}`} className="font-semibold underline">{r.name}<span className="block text-xs font-normal text-ink-2 no-underline">{r.sku} · {r.packLabel}</span></Link> },
    { key: 'onHand', header: 'Tồn', align: 'right', render: (r) => r.onHand },
    { key: 'reserved', header: 'Đang giữ', align: 'right', render: (r) => r.reserved, mobileHidden: true },
    { key: 'damaged', header: 'Chờ hủy', align: 'right', render: (r) => r.damaged, mobileHidden: true },
    { key: 'available', header: 'Khả dụng', align: 'right', render: (r) => <b className={cn(r.available <= r.reorderPoint && 'text-red-700')}>{r.available}</b> },
    { key: 'avg', header: 'Giá vốn BQ', align: 'right', render: (r) => <Money v={r.avgCost} />, mobileHidden: true },
    { key: 'value', header: 'Giá trị tồn', align: 'right', render: (r) => <Money v={r.stockValue} /> },
    { key: 'cover', header: 'Đủ bán (ngày)', align: 'right', render: (r) => r.daysOfCover ?? '—', mobileHidden: true },
    { key: 'exp', header: 'HSD gần nhất', render: (r) => (r.nearestExpiry ? <>{date(r.nearestExpiry)}{r.nearExpiryQty > 0 && <Badge tone="bad" className="ml-1">{r.nearExpiryQty} sắp hết hạn</Badge>}</> : '—') },
  ];
  return (
    <>
      <PageHeader title="Kho" sub={`Khả dụng = tồn − đang giữ − chờ hủy · Tổng giá trị tồn ${money(total)}`} actions={<ExportButton report="ton-kho" rows={list.data as unknown as Record<string, unknown>[]} />} />
      <Tabs items={TABS} />
      <Toolbar>
        <Input aria-label="Tìm" placeholder="Tên / SKU" value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
        {[['', 'Tất cả'], ['low', 'Sắp hết (≤ điểm đặt lại)'], ['near-expiry', 'Sắp hết hạn'], ['out', 'Hết hàng']].map(([v, l]) => (
          <Button key={v} size="sm" variant={filter === v ? 'primary' : 'outline'} onClick={() => setP(v ? { filter: v } : {})}>{l}</Button>
        ))}
      </Toolbar>
      <DataTable rows={list.data} columns={cols} rowKey={(r) => r.productId} loading={list.isFetching} error={list.error} />
    </>
  );
}

export function LedgerPage() {
  const { pid = '' } = useParams();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const q = useAQuery(['ledger', pid, from, to], () => A.inventory.ledger(Number(pid), from || undefined, to || undefined));
  const cols: Column<LedgerRow>[] = [
    { key: 'at', header: 'Thời điểm', render: (r) => dateTime(r.createdAt) },
    { key: 'type', header: 'Nghiệp vụ', render: (r) => MOVEMENT_LABEL[r.type] },
    { key: 'ref', header: 'Chứng từ', render: (r) => r.refLabel },
    { key: 'batch', header: 'Lô', render: (r) => r.batchCode ?? '—', mobileHidden: true },
    { key: 'in', header: 'Nhập', align: 'right', render: (r) => (r.qtyIn ? `+${r.qtyIn}` : '') },
    { key: 'out', header: 'Xuất', align: 'right', render: (r) => (r.qtyOut ? `−${r.qtyOut}` : '') },
    { key: 'bal', header: 'Tồn sau', align: 'right', render: (r) => <b>{r.balanceAfter}</b> },
    { key: 'cost', header: 'Đơn giá', align: 'right', render: (r) => (r.unitCost ? money(r.unitCost) : '—'), mobileHidden: true },
    { key: 'by', header: 'Người thao tác', render: (r) => r.createdBy, mobileHidden: true },
  ];
  return (
    <>
      <PageHeader title={`Thẻ kho · ${q.data?.product.name ?? ''}`} sub="Sổ kho chỉ ghi thêm: sai thì tạo bút toán điều chỉnh có lý do (BR-INV-01)" actions={<Link to="/admin/kho" className="inline-flex h-10 items-center rounded-xl px-3 text-sm ring-1 ring-rule">‹ Tồn kho</Link>} />
      <Toolbar>
        <Input type="date" aria-label="Từ ngày" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        <Input type="date" aria-label="Đến ngày" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
        <ExportButton report={`the-kho-${pid}`} rows={q.data?.rows as unknown as Record<string, unknown>[]} />
      </Toolbar>
      <DataTable rows={q.data?.rows} columns={cols} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} />
    </>
  );
}

export function BatchesPage() {
  const q = useAQuery(['batches'], () => A.inventory.batches());
  const cols: Column<Batch>[] = [
    { key: 'p', header: 'Sản phẩm', render: (r) => <b>{r.productName}</b> },
    { key: 'b', header: 'Lô', render: (r) => r.batchCode },
    { key: 'recv', header: 'Nhập', render: (r) => date(r.receivedAt), mobileHidden: true },
    { key: 'exp', header: 'HSD', render: (r) => date(r.expiryDate) },
    { key: 'left', header: 'Còn (ngày)', align: 'right', render: (r) => <Badge tone={r.daysLeft < 0 ? 'bad' : r.daysLeft <= 2 ? 'warn' : 'ok'}>{r.daysLeft < 0 ? 'Hết hạn' : `${r.daysLeft} ngày`}</Badge> },
    { key: 'qty', header: 'Còn lại', align: 'right', render: (r) => `${r.qtyRemaining}/${r.qtyReceived}` },
    { key: 'cost', header: 'Giá nhập', align: 'right', render: (r) => <Money v={r.unitCost} />, mobileHidden: true },
  ];
  return (
    <>
      <PageHeader title="Lô & hạn dùng" sub="Xuất theo FEFO; lô còn ≤ 2 ngày hiện cảnh báo, gợi ý đưa vào chợ tối muộn (BR-INV-06)" />
      <Tabs items={TABS} />
      <DataTable rows={q.data} columns={cols} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} />
    </>
  );
}

function GoodsReceiptForm_({ onClose }: { onClose: () => void }) {
  const sups = useAQuery(['suppliers'], A.catalog.suppliers);
  const prods = useAQuery(['products-all'], () => A.catalog.products({ page: 1 }));
  const [key] = useState(newIdempotencyKey);
  const create = useAMutation((v: GoodsReceiptForm) => A.inventory.createGoodsReceipt(v, key), (g) => `Đã tạo ${g.code} — chờ Admin duyệt mới ghi sổ kho`);
  const { register, control, handleSubmit, formState: { errors } } = useForm<GoodsReceiptForm>({
    resolver: zodResolver(goodsReceiptSchema),
    defaultValues: { supplierId: 0, payNow: true, items: [{ productId: 0, batchCode: '', qty: 1, unitCost: 0, expiryDate: '' }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  return (
    <Modal open onClose={onClose} title="Phiếu nhập theo lô" wide footer={<Button loading={create.isPending} onClick={handleSubmit((v) => create.mutate(v, { onSuccess: onClose }))}>Lưu phiếu</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nhà cung cấp" htmlFor="gr-s" error={errors.supplierId?.message} required>
          <Select id="gr-s" {...register('supplierId', { valueAsNumber: true })}><option value={0}>— Chọn —</option>{sups.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        </Field>
        <label className="flex min-h-11 items-center gap-3 self-end"><input type="checkbox" className="size-5" {...register('payNow')} /> Trả ngay (bỏ chọn = mua nợ, ghi công nợ NCC)</label>
      </div>
      <div className="mt-4 space-y-2">
        {fields.map((f, i) => (
          <div key={f.id} className="grid items-end gap-2 rounded-xl bg-day p-2 sm:grid-cols-[2fr_1fr_80px_1fr_1fr_auto]">
            <Field label="Sản phẩm" htmlFor={`gr-p${i}`} error={errors.items?.[i]?.productId?.message}>
              <Select id={`gr-p${i}`} {...register(`items.${i}.productId`, { valueAsNumber: true })}><option value={0}>—</option>{prods.data?.items.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.packLabel})</option>)}</Select>
            </Field>
            <Field label="Mã lô" htmlFor={`gr-b${i}`} error={errors.items?.[i]?.batchCode?.message}><Input id={`gr-b${i}`} {...register(`items.${i}.batchCode`)} /></Field>
            <Field label="SL" htmlFor={`gr-q${i}`} error={errors.items?.[i]?.qty?.message}><Input id={`gr-q${i}`} type="number" step="any" {...register(`items.${i}.qty`, { valueAsNumber: true })} /></Field>
            <Field label="Giá nhập" htmlFor={`gr-c${i}`} error={errors.items?.[i]?.unitCost?.message}><Input id={`gr-c${i}`} type="number" {...register(`items.${i}.unitCost`, { valueAsNumber: true })} /></Field>
            <Field label="HSD" htmlFor={`gr-e${i}`} error={errors.items?.[i]?.expiryDate?.message}><Input id={`gr-e${i}`} type="date" {...register(`items.${i}.expiryDate`)} /></Field>
            <Button variant="ghost" aria-label="Xóa dòng" onClick={() => remove(i)} disabled={fields.length === 1}><Trash2 className="size-4" aria-hidden /></Button>
          </div>
        ))}
        {errors.items?.message && <p className="text-sm text-red-700">{errors.items.message}</p>}
        <Button variant="outline" size="sm" icon={<Plus className="size-4" aria-hidden />} onClick={() => append({ productId: 0, batchCode: '', qty: 1, unitCost: 0, expiryDate: '' })}>Thêm dòng</Button>
        <p className="text-xs text-ink-2">Số lượng là số nguyên theo đơn vị đóng gói (nhập 2,5 túi bị từ chối — BR-INV-08). Hàng tươi bắt buộc HSD.</p>
      </div>
    </Modal>
  );
}

export function GoodsReceiptsPage() {
  const { me } = useAdminAuth();
  const q = useAQuery(['goods-receipts'], A.inventory.goodsReceipts);
  const approve = useAMutation((id: number) => A.inventory.approveGoodsReceipt(id), (g) => `Đã duyệt ${g.code}: ghi sổ NHAP_MUA, cập nhật giá vốn BQ`);
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageHeader title="Phiếu nhập" sub="DRAFT → chờ duyệt → Admin duyệt mới ghi sổ kho; giá vốn bình quân gia quyền di động (BR-INV-09)" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setOpen(true)}>Tạo phiếu nhập</Button>} />
      <Tabs items={TABS} />
      {q.error && <ErrorBox error={q.error} />}
      <div className="space-y-2">
        {q.data?.slice(0, 60).map((g) => (
          <Card key={g.id} title={<>{g.code} · {g.supplierName}</>} actions={<span className="flex items-center gap-2"><Badge tone={APPROVAL[g.status].tone}>{APPROVAL[g.status].label}</Badge>{g.status === 'PENDING_APPROVAL' && me?.role === 'admin' && <Button size="sm" loading={approve.isPending} onClick={() => approve.mutate(g.id)}>Duyệt & nhập kho</Button>}</span>}>
            <p className="text-sm text-ink-2">{dateTime(g.createdAt)} · tạo bởi {g.createdBy}{g.approvedBy ? ` · duyệt ${g.approvedBy}` : ''} · tổng <b className="text-ink">{money(g.totalAmount)}</b> · đã trả {money(g.paidAmount)}{g.totalAmount > g.paidAmount && <Badge tone="warn" className="ml-1">Nợ {money(g.totalAmount - g.paidAmount)}</Badge>}</p>
            <ul className="mt-1 text-sm">{g.items.map((i, k) => <li key={k}>{i.productName} · lô {i.batchCode} · {i.qty} × {money(i.unitCost)} · HSD {date(i.expiryDate)}</li>)}</ul>
          </Card>
        ))}
      </div>
      {open && <GoodsReceiptForm_ onClose={() => setOpen(false)} />}
    </>
  );
}

export function DisposalsPage() {
  const { me } = useAdminAuth();
  const q = useAQuery(['disposals'], A.inventory.disposals);
  const batches = useAQuery(['batches'], () => A.inventory.batches());
  const create = useAMutation((v: DisposalForm) => A.inventory.createDisposal(v), (d) => (d.status === 'APPROVED' ? `Đã hủy ${d.code} và ghi sổ` : `Đã tạo ${d.code} — chờ Admin duyệt`));
  const decide = useAMutation((v: { id: number; ok: boolean }) => A.inventory.approveDisposal(v.id, v.ok), 'Đã xử lý phiếu hủy');
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<DisposalForm>({ resolver: zodResolver(disposalSchema), defaultValues: { productId: 0, batchId: 0, qty: 1, reason: '', photo: '' } });
  const batchId = watch('batchId');
  const photo = watch('photo');
  return (
    <>
      <PageHeader title="Phiếu hủy hàng" sub="Bắt buộc lý do + ảnh; giá trị > 500.000 đ cần Admin duyệt (BR-INV-07) · ghi chi phí hao hụt" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setOpen(true)}>Tạo phiếu hủy</Button>} />
      <Tabs items={TABS} />
      <div className="space-y-2">
        {q.data?.map((d) => (
          <Card key={d.id} title={`${d.code} · ${d.productName} · lô ${d.batchCode}`} actions={<span className="flex items-center gap-2"><Badge tone={APPROVAL[d.status].tone}>{APPROVAL[d.status].label}</Badge>{d.status === 'PENDING_APPROVAL' && me?.role === 'admin' && (<><Button size="sm" onClick={() => decide.mutate({ id: d.id, ok: true })}>Duyệt</Button><Button size="sm" variant="danger" onClick={() => decide.mutate({ id: d.id, ok: false })}>Từ chối</Button></>)}</span>}>
            <p className="text-sm">{d.qty} đơn vị · giá trị {money(d.value)} · {d.reason} · {dateTime(d.createdAt)} · {d.createdBy}</p>
          </Card>
        ))}
        {q.data && !q.data.length && <p className="text-sm text-ink-2">Chưa có phiếu hủy.</p>}
      </div>
      {open && (
        <Modal open onClose={() => setOpen(false)} title="Phiếu hủy hàng" footer={<Button loading={create.isPending} onClick={handleSubmit((v) => create.mutate(v, { onSuccess: () => setOpen(false) }))}>Lưu</Button>}>
          <div className="grid gap-3">
            <Field label="Lô hàng" htmlFor="ds-b" error={errors.batchId?.message} required>
              <Select id="ds-b" value={batchId} onChange={(e) => { const b = batches.data?.find((x) => x.id === Number(e.target.value)); setValue('batchId', Number(e.target.value)); if (b) setValue('productId', b.productId); }}>
                <option value={0}>— Chọn lô —</option>
                {batches.data?.map((b) => <option key={b.id} value={b.id}>{b.productName} · {b.batchCode} · còn {b.qtyRemaining} · HSD {date(b.expiryDate)}</option>)}
              </Select>
            </Field>
            <Field label="Số lượng" htmlFor="ds-q" error={errors.qty?.message} required><Input id="ds-q" type="number" {...register('qty', { valueAsNumber: true })} /></Field>
            <Field label="Lý do" htmlFor="ds-r" error={errors.reason?.message} required><Textarea id="ds-r" rows={2} {...register('reason')} placeholder="Dập nát khi vận chuyển, hết hạn…" /></Field>
            <Field label="Ảnh" htmlFor="ds-p" error={errors.photo?.message} required>
              <input id="ds-p" type="file" accept="image/*" className="text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setValue('photo', await compressImage(f), { shouldValidate: true }); }} />
              {photo && <img src={photo} alt="Ảnh hàng hủy" className="size-24 rounded-lg object-cover" />}
            </Field>
          </div>
        </Modal>
      )}
    </>
  );
}

export function StocktakesPage() {
  const { me } = useAdminAuth();
  const q = useAQuery(['stocktakes'], A.inventory.stocktakes);
  const bal = useAQuery(['balances', '', ''], () => A.inventory.balances({}));
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [note, setNote] = useState('');
  const create = useAMutation(() => A.inventory.createStocktake(Object.entries(counts).filter(([, v]) => v !== '').map(([k, v]) => ({ productId: Number(k), countedQty: Number(v) })), note), (t) => (t.status === 'APPROVED' ? `${t.code}: lệch ≤ 5%, đã ghi sổ` : `${t.code}: có dòng lệch > 5%, chờ Admin duyệt`));
  const approve = useAMutation((id: number) => A.inventory.approveStocktake(id), 'Đã duyệt kiểm kê và ghi bút toán chênh lệch');
  return (
    <>
      <PageHeader title="Kiểm kê" sub="Nhập số đếm thực tế → hệ thống tự sinh dòng KIEM_KE_TANG/GIAM; lệch > 5% cần Admin duyệt (BR-INV-10)" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => { setCounts({}); setOpen(true); }}>Phiên kiểm kê mới</Button>} />
      <Tabs items={TABS} />
      <div className="space-y-2">
        {q.data?.map((t) => (
          <Card key={t.id} title={`${t.code} · ${dateTime(t.createdAt)} · ${t.createdBy}`} actions={<span className="flex items-center gap-2"><Badge tone={APPROVAL[t.status].tone}>{APPROVAL[t.status].label}</Badge>{t.status === 'PENDING_APPROVAL' && me?.role === 'admin' && <Button size="sm" onClick={() => approve.mutate(t.id)}>Duyệt</Button>}</span>}>
            <ul className="text-sm">{t.lines.map((l) => <li key={l.productId} className={cn(l.diffPct > 0.05 && 'font-semibold text-red-700')}>{l.productName}: hệ thống {l.systemQty} · đếm {l.countedQty} · lệch {l.diff > 0 ? '+' : ''}{l.diff} ({(l.diffPct * 100).toFixed(1)}%) · {money(l.diffValue)}</li>)}</ul>
            {t.note && <p className="text-sm text-ink-2">{t.note}</p>}
          </Card>
        ))}
        {q.data && !q.data.length && <p className="text-sm text-ink-2">Chưa có phiên kiểm kê.</p>}
      </div>
      {open && (
        <Modal open wide onClose={() => setOpen(false)} title="Phiên kiểm kê" footer={<Button loading={create.isPending} disabled={!Object.values(counts).some((v) => v !== '')} onClick={() => create.mutate(undefined, { onSuccess: () => setOpen(false) })}>Gửi kết quả</Button>}>
          {!bal.data ? <Spinner /> : (
            <>
              <Field label="Ghi chú" htmlFor="st-n" className="mb-3"><Input id="st-n" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Kiểm kê cuối ngày quầy rau" /></Field>
              <ul className="max-h-[50vh] divide-y divide-rule overflow-y-auto text-sm">
                {bal.data.filter((b) => b.onHand > 0).map((b) => (
                  <li key={b.productId} className="flex items-center gap-3 py-1.5">
                    <span className="flex-1">{b.name} <span className="text-ink-2">· sổ {b.onHand}</span></span>
                    <Input type="number" min={0} aria-label={`Số đếm ${b.name}`} className="h-9 w-24" value={counts[b.productId] ?? ''} onChange={(e) => setCounts({ ...counts, [b.productId]: e.target.value })} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
