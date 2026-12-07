/**
 * 3. ĐƠN HÀNG (18.15): danh sách lọc theo trạng thái/ngày/kênh/kiểu giao; đổi trạng thái theo state machine kèm lý do;
 * xem SĐT đầy đủ (ghi audit); đánh dấu đơn ảo; thay món khi hết hàng; duyệt trả hàng; tạo đơn hộ khách gọi hotline;
 * phiếu bán hàng: in, in lại, hủy & phát hành lại, số lần in.
 */
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Eye, Printer, ShieldBan } from 'lucide-react';
import { A, useAMutation, useAQuery } from '@/controllers/admin/useAdminData';
import { useAdminAuth } from '@/controllers/admin/useAdminAuth';
import { Card, DataTable, ExportButton, Money, PageHeader, Tabs, Toolbar, type Column } from '../../components/admin/kit';
import { Badge, Button, ErrorBox, Field, Input, Pagination, Select, Spinner, Textarea } from '../../components/common/ui';
import { ConfirmDialog, Modal } from '../../components/common/overlay';
import { OrderStatusBadge, OrderTimeline } from '../../components/store/bits';
import { dateTime, money } from '@/lib/format';
import { newIdempotencyKey } from '@/lib/id';
import { cn } from '@/lib/cn';
import { CHANNEL_LABEL, ORDER_STATUS_LABEL, ORDER_TRANSITIONS, OUT_OF_STOCK_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, RETURN_REASON_LABEL, type OrderStatus } from '@/models/order';
import { DELIVERY_TYPE_LABEL } from '@/models/delivery';
import type { AdminOrderRow, AdminReturnRow, ReceiptRow } from '@/models/admin';

export const ORDER_TABS = [
  { to: '/admin/don-hang', label: 'Đơn hàng', end: true },
  { to: '/admin/don-hang/tra-hang', label: 'Trả hàng' },
  { to: '/admin/don-hang/phieu', label: 'Phiếu bán hàng' },
  { to: '/admin/don-hang/tao-don', label: 'Tạo đơn hộ' },
];

export function OrdersListPage() {
  const nav = useNavigate();
  const { me } = useAdminAuth();
  const [p, setP] = useSearchParams();
  const get = (k: string) => p.get(k) ?? '';
  const query = { q: get('q'), status: get('status') as OrderStatus | '', channel: get('channel') as AdminOrderRow['channel'] | '', deliveryType: get('deliveryType') as AdminOrderRow['deliveryType'] | '', from: get('from'), to: get('to'), page: Number(get('page') || 1), pageSize: 20 };
  const q = useAQuery(['orders', query], () => A.orders.list(query), { refetchInterval: 20_000 });
  const set = (k: string, v: string) => setP((cur) => { const n = new URLSearchParams(cur); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); return n; });
  const cols: Column<AdminOrderRow>[] = [
    { key: 'code', header: 'Mã đơn', render: (r) => <b>{r.code}</b> },
    { key: 'createdAt', header: 'Đặt lúc', render: (r) => dateTime(r.createdAt) },
    { key: 'receiver', header: 'Người nhận', render: (r) => <>{r.receiverName}<span className="block text-xs text-ink-2">{r.phoneMasked}{r.isFirstOrderOfPhone && r.paymentMethod === 'COD' && <Badge tone="warn" className="ml-1">SĐT mới — gọi xác nhận</Badge>}</span></>, mobileHidden: true },
    { key: 'status', header: 'Trạng thái', render: (r) => <OrderStatusBadge status={r.status} /> },
    { key: 'delivery', header: 'Giao', render: (r) => r.deliveryLabel },
    { key: 'pay', header: 'Thanh toán', render: (r) => <>{r.paymentMethod}<span className="block text-xs text-ink-2">{PAYMENT_STATUS_LABEL[r.paymentStatus]}</span></>, mobileHidden: true },
    { key: 'channel', header: 'Kênh', render: (r) => CHANNEL_LABEL[r.channel], mobileHidden: true },
    { key: 'total', header: 'Tổng', align: 'right', render: (r) => <Money v={r.total} /> },
  ];
  return (
    <>
      <PageHeader title="Đơn hàng & phiếu" sub="Tự làm mới mỗi 20 giây" actions={me?.role === 'admin' && <ExportButton report="don-hang" rows={q.data?.items as unknown as Record<string, unknown>[]} />} />
      <Tabs items={ORDER_TABS} />
      <Toolbar>
        <Input aria-label="Tìm mã đơn, tên, 3 số cuối SĐT" placeholder="Mã đơn / tên / SĐT" defaultValue={query.q} onKeyDown={(e) => e.key === 'Enter' && set('q', (e.target as HTMLInputElement).value)} className="w-56" />
        <Select aria-label="Trạng thái" value={query.status} onChange={(e) => set('status', e.target.value)}>
          <option value="">Mọi trạng thái</option>
          {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select aria-label="Kênh" value={query.channel} onChange={(e) => set('channel', e.target.value)}>
          <option value="">Mọi kênh</option>
          {Object.entries(CHANNEL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select aria-label="Kiểu giao" value={query.deliveryType} onChange={(e) => set('deliveryType', e.target.value)}>
          <option value="">Mọi kiểu giao</option>
          {Object.entries(DELIVERY_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Input type="date" aria-label="Từ ngày" value={query.from} onChange={(e) => set('from', e.target.value)} className="w-40" />
        <Input type="date" aria-label="Đến ngày" value={query.to} onChange={(e) => set('to', e.target.value)} className="w-40" />
      </Toolbar>
      <DataTable rows={q.data?.items} columns={cols} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} onRow={(r) => nav(`/admin/don-hang/${r.code}`)} onRetry={() => q.refetch()} />
      {q.data && <Pagination page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onChange={(n) => set('page', String(n))} />}
    </>
  );
}

const NEEDS_REASON: OrderStatus[] = ['CANCELLED', 'RETURN_APPROVED', 'RETURN_REJECTED', 'DELIVERY_FAILED'];

export function OrderAdminDetailPage() {
  const { code = '' } = useParams();
  const { me } = useAdminAuth();
  const q = useAQuery(['order', code], () => A.orders.detail(code), { refetchInterval: 15_000 });
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const [reason, setReason] = useState('');
  const [phone, setPhone] = useState<string | null>(null);
  const [fake, setFake] = useState(false);
  const [replace, setReplace] = useState<{ productId: number; name: string } | null>(null);
  const [replacement, setReplacement] = useState('');
  const change = useAMutation((v: { to: OrderStatus; reason?: string }) => A.orders.changeStatus(code, v), (o) => `Đơn ${o.code}: ${ORDER_STATUS_LABEL[o.status]}`);
  const reveal = useAMutation(() => A.orders.revealPhone(code));
  const markFake = useAMutation((r: string) => A.orders.markFake(code, r), 'Đã đánh dấu đơn ảo và chặn SĐT');
  const repl = useAMutation((v: { productId: number; replacementId: number | null }) => A.orders.replaceItem(code, v.productId, v.replacementId), 'Đã cập nhật món');
  const receipt = useAQuery(['receipt-of', code], () => A.receipts.byOrder(code), { enabled: Boolean(q.data?.receiptNo) });
  const print = useAMutation((id: number) => A.receipts.print(id, 'KHO'), 'Đã ghi log in phiếu');
  const products = useAQuery(['products-lite'], () => A.catalog.products({ page: 1 }), { enabled: Boolean(replace) });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorBox error={q.error} />;
  const o = q.data;
  let nexts = ORDER_TRANSITIONS[o.status].filter((s) => (o.deliveryType === 'PICKUP' ? s !== 'SHIPPING' : s !== 'READY_FOR_PICKUP'));
  if (me?.role === 'warehouse') nexts = nexts.filter((s) => ['PREPARING', 'READY_FOR_PICKUP', 'SHIPPING'].includes(s));
  if (me?.role !== 'admin') nexts = nexts.filter((s) => !['RETURN_APPROVED', 'RETURN_REJECTED'].includes(s));
  return (
    <>
      <PageHeader
        title={`Đơn ${o.code}`}
        sub={<>{dateTime(o.createdAt)} · {CHANNEL_LABEL[o.channel]} · <OrderStatusBadge status={o.status} /></>}
        actions={<Link to="/admin/don-hang" className="inline-flex h-10 items-center rounded-xl px-3 text-sm ring-1 ring-rule">‹ Danh sách</Link>}
      />
      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <Card title="Chuyển trạng thái (theo state machine 5.2)">
            {nexts.length ? (
              <div className="flex flex-wrap gap-2">
                {nexts.map((s) => (
                  <Button key={s} variant={s === 'CANCELLED' || s === 'RETURN_REJECTED' || s === 'DELIVERY_FAILED' ? 'danger' : 'primary'} size="sm" onClick={() => { setTarget(s); setReason(''); }}>
                    → {ORDER_STATUS_LABEL[s]}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-2">Trạng thái kết thúc hoặc bạn không có quyền chuyển tiếp.</p>
            )}
            {o.status === 'PENDING_PAYMENT' && o.paymentMethod === 'VIETQR' && <p className="mt-2 text-sm">Chờ chuyển khoản — xác nhận ở <Link to="/admin/tien/vietqr" className="underline">Tiền › VietQR</Link>.</p>}
            {o.status === 'PREPARING' && <p className="mt-2 text-sm text-ink-2">Đã xuất kho FEFO và phát hành phiếu bán hàng khi chuyển sang Đang chuẩn bị.</p>}
          </Card>
          <Card title={`Hàng (${o.items.length} dòng) · Khi hết hàng: ${OUT_OF_STOCK_LABEL[o.outOfStockOption].title}`}>
            <ul className="divide-y divide-rule text-sm">
              {o.items.map((i) => (
                <li key={i.productId} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="min-w-0 flex-1">
                    <b>{i.name}</b> <span className="text-ink-2">({i.packLabel})</span>
                    {i.isFlashSale && <Badge tone="hot" className="ml-1">Flash</Badge>}
                    {i.replacedBy && <span className="block text-xs text-amber-800">{i.replacedBy}</span>}
                  </span>
                  <span className="tabular">{i.qty} × {money(i.unitPrice)} = <b>{money(i.lineTotal)}</b></span>
                  {['PENDING_CONFIRMATION', 'CONFIRMED'].includes(o.status) && (
                    <Button size="sm" variant="ghost" onClick={() => { setReplace({ productId: i.productId, name: i.name }); setReplacement(''); }}>Hết hàng?</Button>
                  )}
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-0.5 border-t border-rule pt-2 text-sm tabular">
              <div className="flex justify-between"><dt>Tạm tính</dt><dd>{money(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Phí giao</dt><dd>{money(o.shippingFee)}</dd></div>
              <div className="flex justify-between"><dt>Thuế (đã gồm)</dt><dd>{money(o.vatAmount)}</dd></div>
              <div className="flex justify-between text-base font-bold"><dt>Tổng</dt><dd>{money(o.total)}</dd></div>
            </dl>
          </Card>
          <Card title="Dòng thời gian">
            <OrderTimeline entries={o.timeline} />
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Người nhận">
            <p className="font-semibold">{o.receiverName}</p>
            <p className="flex items-center gap-2 text-sm tabular">
              {phone ?? o.phoneMasked}
              {!phone && me?.role !== 'warehouse' && (
                <Button size="sm" variant="ghost" icon={<Eye className="size-4" aria-hidden />} onClick={() => reveal.mutate(undefined, { onSuccess: (r) => setPhone(r.phone) })}>Xem đầy đủ</Button>
              )}
            </p>
            {phone && <p className="text-xs text-ink-2">Lượt xem đã ghi audit log (TC-AD-02).</p>}
            <p className="mt-1 text-sm">{o.address}</p>
            <p className="mt-1 text-sm"><b>Giao:</b> {o.deliveryLabel}</p>
            {o.note && <p className="mt-1 text-sm"><b>Ghi chú:</b> {o.note}</p>}
            {me?.role !== 'warehouse' && ['PENDING_CONFIRMATION', 'CONFIRMED'].includes(o.status) && o.paymentMethod === 'COD' && (
              <Button className="mt-3" size="sm" variant="danger" icon={<ShieldBan className="size-4" aria-hidden />} onClick={() => setFake(true)}>Báo đơn ảo</Button>
            )}
          </Card>
          <Card title="Thanh toán">
            <p className="text-sm">{PAYMENT_METHOD_LABEL[o.paymentMethod]}</p>
            <p className="text-sm"><b>{PAYMENT_STATUS_LABEL[o.paymentStatus]}</b>{o.paymentRef ? ` · ${o.paymentRef}` : ''}</p>
          </Card>
          <Card title="Phiếu bán hàng">
            {receipt.data ? (
              <>
                <p className="text-sm"><b>{receipt.data.receiptNo}</b> · lần in: {receipt.data.printCount}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" icon={<Printer className="size-4" aria-hidden />} onClick={() => print.mutate(receipt.data!.id, { onSuccess: () => window.open(`/admin/in-phieu/${o.code}`, '_blank') })}>In phiếu</Button>
                  <Link to="/admin/don-hang/phieu" className="inline-flex h-9 items-center rounded-xl px-3 text-sm ring-1 ring-rule">Quản lý phiếu</Link>
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-2">Phát hành khi đơn chuyển “Đang chuẩn bị hàng”.</p>
            )}
          </Card>
          {o.returnRequest && (
            <Card title="Yêu cầu trả hàng">
              <p className="text-sm">{RETURN_REASON_LABEL[o.returnRequest.reason]} · {o.returnRequest.resolution === 'REFUND' ? 'Hoàn tiền' : 'Đổi hàng'}</p>
              <p className="text-sm">{o.returnRequest.description}</p>
              <div className="mt-2 flex gap-2">{o.returnRequest.photos.map((src, i) => <img key={i} src={src} alt={`Ảnh trả hàng ${i + 1}`} className="size-20 rounded-lg object-cover ring-1 ring-rule" />)}</div>
              <Link to="/admin/don-hang/tra-hang" className="mt-2 inline-block text-sm font-semibold underline">Duyệt ở mục Trả hàng</Link>
            </Card>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={`Chuyển sang “${target ? ORDER_STATUS_LABEL[target] : ''}”?`}
        danger={target === 'CANCELLED'}
        loading={change.isPending}
        onConfirm={() => change.mutate({ to: target!, reason: reason || undefined }, { onSuccess: () => setTarget(null) })}
      >
        {target === 'PREPARING' && <p className="mb-3 text-sm">Hệ thống sẽ xuất kho theo FEFO, ghi giá vốn và phát hành phiếu bán hàng.</p>}
        {target === 'DELIVERED' && o.paymentMethod === 'COD' && <p className="mb-3 text-sm">Ghi nhận doanh thu; tiền COD vào tài khoản “COD ở shipper” chờ đối soát.</p>}
        <Field label={target && NEEDS_REASON.includes(target) ? 'Lý do (bắt buộc)' : 'Ghi chú (không bắt buộc)'} htmlFor="st-reason">
          <Textarea id="st-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog open={fake} onClose={() => setFake(false)} danger title="Báo đơn ảo?" confirmLabel="Báo đơn ảo & chặn SĐT" loading={markFake.isPending} onConfirm={() => markFake.mutate(reason || 'Không liên lạc được, nghi đơn ảo', { onSuccess: () => setFake(false) })}>
        <p className="mb-2 text-sm">Đơn sẽ bị hủy (nhả hàng đúng một lần) và SĐT vào danh sách chặn. Thao tác ghi audit log.</p>
        <Textarea aria-label="Lý do" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Lý do" />
      </ConfirmDialog>
      <Modal open={Boolean(replace)} onClose={() => setReplace(null)} title={`Xử lý hết hàng: ${replace?.name}`} footer={
        <>
          <Button variant="danger" loading={repl.isPending} onClick={() => repl.mutate({ productId: replace!.productId, replacementId: null }, { onSuccess: () => setReplace(null) })}>Bỏ món</Button>
          <Button disabled={!replacement} loading={repl.isPending} onClick={() => repl.mutate({ productId: replace!.productId, replacementId: Number(replacement) }, { onSuccess: () => setReplace(null) })}>Thay bằng món đã chọn</Button>
        </>
      }>
        <p className="mb-3 text-sm">Khách chọn: <b>{OUT_OF_STOCK_LABEL[o.outOfStockOption].title}</b>. Món thay phải cùng quầy, giá ≤ giá cũ + 10%.</p>
        <Select aria-label="Sản phẩm thay thế" value={replacement} onChange={(e) => setReplacement(e.target.value)}>
          <option value="">— Chọn sản phẩm thay thế —</option>
          {products.data?.items.filter((p) => p.available > 0).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.packLabel} · {money(p.price)} · còn {p.available}</option>)}
        </Select>
      </Modal>
    </>
  );
}

export function ReturnsPage() {
  const [status, setStatus] = useState('REQUESTED');
  const q = useAQuery(['returns', status], () => A.orders.returns(status || undefined));
  const [sel, setSel] = useState<{ r: AdminReturnRow; approve: boolean } | null>(null);
  const [note, setNote] = useState('');
  const decide = useAMutation((v: { id: number; approve: boolean; note: string }) => A.orders.decideReturn(v.id, v.approve, v.note), 'Đã xử lý yêu cầu trả hàng');
  const { me } = useAdminAuth();
  return (
    <>
      <PageHeader title="Trả hàng" sub="Trong 24 giờ sau khi giao, bắt buộc ảnh. Duyệt hoàn tiền → ghi CHI_HOAN_TIEN, hủy và phát hành lại phiếu." />
      <Tabs items={ORDER_TABS} />
      <Toolbar>
        <Select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="REQUESTED">Chờ duyệt</option>
          <option value="APPROVED">Đã duyệt</option>
          <option value="REJECTED">Từ chối</option>
          <option value="">Tất cả</option>
        </Select>
      </Toolbar>
      <div className="grid gap-3 lg:grid-cols-2">
        {q.data?.map((r) => (
          <Card key={r.id} title={<Link to={`/admin/don-hang/${r.orderCode}`} className="underline">{r.orderCode}</Link>} actions={<Badge tone={r.status === 'APPROVED' ? 'ok' : r.status === 'REJECTED' ? 'bad' : 'warn'}>{r.status === 'REQUESTED' ? 'Chờ duyệt' : r.status === 'APPROVED' ? 'Đã duyệt' : 'Từ chối'}</Badge>}>
            <p className="text-sm">{r.customerName} · {dateTime(r.createdAt)} · đơn {money(r.orderTotal)}</p>
            <p className="mt-1 text-sm"><b>{RETURN_REASON_LABEL[r.reason]}</b> · muốn {r.resolution === 'REFUND' ? 'hoàn tiền' : 'đổi hàng mới'} — {r.description}</p>
            <div className="mt-2 flex gap-2">{r.photos.map((src, i) => <img key={i} src={src} alt={`Ảnh ${i + 1}`} className="size-20 rounded-lg object-cover ring-1 ring-rule" />)}</div>
            {r.status === 'REQUESTED' && me?.role === 'admin' && (
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => { setSel({ r, approve: true }); setNote(''); }}>Duyệt</Button>
                <Button size="sm" variant="danger" onClick={() => { setSel({ r, approve: false }); setNote(''); }}>Từ chối</Button>
              </div>
            )}
            {r.decisionNote && <p className="mt-2 text-sm text-ink-2">Ghi chú: {r.decisionNote}</p>}
          </Card>
        ))}
      </div>
      {q.data && !q.data.length && <p className="text-sm text-ink-2">Không có yêu cầu.</p>}
      <ConfirmDialog open={Boolean(sel)} onClose={() => setSel(null)} title={sel?.approve ? 'Duyệt trả hàng?' : 'Từ chối trả hàng?'} danger={!sel?.approve} loading={decide.isPending}
        onConfirm={() => decide.mutate({ id: sel!.r.id, approve: sel!.approve, note }, { onSuccess: () => setSel(null) })}>
        <Textarea aria-label="Ghi chú cho khách" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú cho khách" />
      </ConfirmDialog>
    </>
  );
}

export function ReceiptsPage() {
  const { me } = useAdminAuth();
  const [status, setStatus] = useState('');
  const [minPrints, setMinPrints] = useState('');
  const q = useAQuery(['receipts', status, minPrints], () => A.receipts.list({ status: status || undefined, minPrints: minPrints ? Number(minPrints) : undefined }));
  const [voiding, setVoiding] = useState<ReceiptRow | null>(null);
  const [reason, setReason] = useState('');
  const voidM = useAMutation((v: { id: number; reason: string }) => A.receipts.void(v.id, v.reason), (r) => `Đã hủy phiếu cũ, phát hành ${r.receiptNo}`);
  const print = useAMutation((v: { id: number; code: string }) => A.receipts.print(v.id, 'QUAY').then(() => window.open(`/admin/in-phieu/${v.code}`, '_blank')));
  const cols: Column<ReceiptRow>[] = [
    { key: 'receiptNo', header: 'Số phiếu', render: (r) => <b className={cn(r.status === 'VOIDED' && 'line-through')}>{r.receiptNo}</b> },
    { key: 'orderCode', header: 'Đơn', render: (r) => <Link className="underline" to={`/admin/don-hang/${r.orderCode}`}>{r.orderCode}</Link> },
    { key: 'v', header: 'Phiên bản', align: 'center', render: (r) => r.version, mobileHidden: true },
    { key: 'issuedAt', header: 'Phát hành', render: (r) => dateTime(r.issuedAt) },
    { key: 'status', header: 'Trạng thái', render: (r) => (r.status === 'ISSUED' ? <Badge tone="ok">Hiệu lực</Badge> : <Badge tone="bad">Đã hủy</Badge>) },
    { key: 'prints', header: 'Lần in', align: 'right', render: (r) => <span className={cn(r.printCount > 3 && 'font-bold text-red-700')}>{r.printCount}</span> },
    { key: 'total', header: 'Tổng', align: 'right', render: (r) => <Money v={r.grandTotal} /> },
    {
      key: 'act',
      header: '',
      render: (r) =>
        r.status === 'ISSUED' && (
          <span className="flex justify-end gap-1">
            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); print.mutate({ id: r.id, code: r.orderCode }); }}>In</Button>
            {me?.role === 'admin' && <Button size="sm" variant="danger" onClick={(e) => { e.stopPropagation(); setVoiding(r); setReason(''); }}>Hủy & phát hành lại</Button>}
          </span>
        ),
    },
  ];
  return (
    <>
      <PageHeader title="Phiếu bán hàng" sub="Số phiếu liên tục PBH-YYYYMMDD-NNNN; không sửa được — chỉ hủy (có lý do) và phát hành lại" />
      <Tabs items={ORDER_TABS} />
      <Toolbar>
        <Select aria-label="Trạng thái phiếu" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Mọi trạng thái</option>
          <option value="ISSUED">Hiệu lực</option>
          <option value="VOIDED">Đã hủy</option>
        </Select>
        <Select aria-label="Số lần in" value={minPrints} onChange={(e) => setMinPrints(e.target.value)}>
          <option value="">Mọi số lần in</option>
          <option value="4">In lại &gt; 3 lần</option>
        </Select>
      </Toolbar>
      <DataTable rows={q.data} columns={cols} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} empty="Chưa có phiếu nào — phiếu phát hành khi đơn chuyển Đang chuẩn bị" />
      <ConfirmDialog open={Boolean(voiding)} onClose={() => setVoiding(null)} danger title={`Hủy phiếu ${voiding?.receiptNo}?`} confirmLabel="Hủy & phát hành lại" loading={voidM.isPending}
        onConfirm={() => reason.trim() && voidM.mutate({ id: voiding!.id, reason }, { onSuccess: () => setVoiding(null) })}>
        <Field label="Lý do (bắt buộc)" htmlFor="vd-r"><Textarea id="vd-r" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </ConfirmDialog>
    </>
  );
}

/** Nhân viên tạo đơn hộ khách gọi hotline — nguồn PHONE, áp dụng đúng giá/flash sale/giới hạn như đơn web (18.12) */
export function PhoneOrderPage() {
  const nav = useNavigate();
  const products = useAQuery(['products-all'], () => A.catalog.products({ page: 1 }));
  const [lines, setLines] = useState<{ productId: number; qty: number }[]>([]);
  const [f, setF] = useState({ receiverName: '', phone: '', provinceCode: 'HN', wardCode: 'cau-giay', street: '', deliveryType: 'PICKUP' as 'SLOT' | 'PICKUP' | 'EXPRESS', pickupTime: 'Hôm nay 18:00', paymentMethod: 'COD' as const, outOfStockOption: 'CALL' as const, note: '' });
  const [key] = useState(newIdempotencyKey);
  const create = useAMutation(() => A.orders.createPhoneOrder({ ...f, items: lines }, key), (o) => `Đã tạo đơn ${o.code}`);
  const [pid, setPid] = useState('');
  return (
    <>
      <PageHeader title="Tạo đơn hộ khách" sub="Khách gọi hotline → nhân viên tạo đơn; giá và tồn do máy chủ tính lại" />
      <Tabs items={ORDER_TABS} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Khách hàng">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tên" htmlFor="po-n" required><Input id="po-n" value={f.receiverName} onChange={(e) => setF({ ...f, receiverName: e.target.value })} /></Field>
            <Field label="SĐT" htmlFor="po-p" required><Input id="po-p" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Kiểu giao" htmlFor="po-t">
              <Select id="po-t" value={f.deliveryType} onChange={(e) => setF({ ...f, deliveryType: e.target.value as 'PICKUP' })}>
                <option value="PICKUP">Nhận tại cửa hàng</option>
                <option value="EXPRESS">Giao nhanh 2 giờ</option>
              </Select>
            </Field>
            <Field label="Phường (Hà Nội)" htmlFor="po-w"><Select id="po-w" value={f.wardCode} onChange={(e) => setF({ ...f, wardCode: e.target.value })}><option value="cau-giay">Cầu Giấy</option><option value="nghia-do">Nghĩa Đô</option><option value="yen-hoa">Yên Hòa</option></Select></Field>
            <Field label="Địa chỉ" htmlFor="po-s" className="sm:col-span-2"><Input id="po-s" value={f.street} onChange={(e) => setF({ ...f, street: e.target.value })} placeholder="Bắt buộc với giao nhanh" /></Field>
            <Field label="Ghi chú" htmlFor="po-note" className="sm:col-span-2"><Input id="po-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          </div>
        </Card>
        <Card title="Hàng">
          <div className="flex gap-2">
            <Select aria-label="Sản phẩm" value={pid} onChange={(e) => setPid(e.target.value)}>
              <option value="">— Chọn sản phẩm —</option>
              {products.data?.items.filter((p) => p.status === 'ACTIVE' && p.available > 0).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.packLabel} · {money(p.price)}</option>)}
            </Select>
            <Button disabled={!pid} onClick={() => { setLines([...lines.filter((l) => l.productId !== Number(pid)), { productId: Number(pid), qty: (lines.find((l) => l.productId === Number(pid))?.qty ?? 0) + 1 }]); }}>Thêm</Button>
          </div>
          <ul className="mt-3 divide-y divide-rule text-sm">
            {lines.map((l) => {
              const p = products.data?.items.find((x) => x.id === l.productId);
              return (
                <li key={l.productId} className="flex items-center gap-2 py-2">
                  <span className="flex-1">{p?.name}</span>
                  <Input type="number" min={1} value={l.qty} aria-label="Số lượng" className="h-9 w-20" onChange={(e) => setLines(lines.map((x) => (x.productId === l.productId ? { ...x, qty: Math.max(1, Math.floor(Number(e.target.value))) } : x)))} />
                  <Button size="sm" variant="ghost" onClick={() => setLines(lines.filter((x) => x.productId !== l.productId))}>Xóa</Button>
                </li>
              );
            })}
          </ul>
          <Button className="mt-3" block disabled={!lines.length || !f.receiverName || !f.phone} loading={create.isPending} onClick={() => create.mutate(undefined, { onSuccess: (o) => nav(`/admin/don-hang/${o.code}`) })}>Tạo đơn</Button>
        </Card>
      </div>
    </>
  );
}

/** Trang in phiếu cho kho/quầy (mở tab mới) */
export function AdminReceiptPrintPage() {
  const { code = '' } = useParams();
  const q = useAQuery(['receipt-print', code], () => A.receipts.byOrder(code));
  if (!q.data) return q.error ? <ErrorBox error={q.error} /> : <Spinner />;
  const r = q.data;
  return (
    <div className="mx-auto max-w-[560px] bg-white p-6 text-sm print-sheet">
      <div className="no-print mb-4 flex gap-2"><Button onClick={() => window.print()} icon={<Printer className="size-4" aria-hidden />}>In</Button></div>
      <p className="text-center font-heading text-2xl font-extrabold uppercase">{r.store.name}</p>
      <p className="text-center">PHIẾU BÁN HÀNG · <b className="text-red-700">DEMO — KHÔNG PHẢI HÓA ĐƠN GTGT</b></p>
      <p className="text-center tabular">{r.receiptNo} · {r.orderCode} · {dateTime(r.issuedAt)}</p>
      <p className="mt-2">{r.receiverName} · {r.phoneMasked}</p>
      <p>{r.address}</p>
      <table className="mt-2 w-full tabular"><tbody>{r.lines.map((l, i) => <tr key={i} className="border-b border-dotted"><td className="py-1">{l.name} ({l.packLabel})</td><td className="text-right">{l.qty}</td><td className="text-right">{money(l.lineTotal)}</td></tr>)}</tbody></table>
      <p className="mt-2 text-right">Phí giao {money(r.shippingFee)}</p>
      <p className="text-right text-lg font-bold">TỔNG {money(r.grandTotal)}</p>
      <p className="text-right">{PAYMENT_METHOD_LABEL[r.paymentMethod]} · {r.paymentMethod === 'COD' && r.paymentStatus !== 'PAID' ? 'COD còn thu' : PAYMENT_STATUS_LABEL[r.paymentStatus]}</p>
    </div>
  );
}
