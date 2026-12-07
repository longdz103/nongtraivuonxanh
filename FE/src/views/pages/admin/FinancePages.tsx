/**
 * 6. TIỀN (chương 20): sổ quỹ theo tài khoản (tiền mặt, ngân hàng, ví MockPay, COD ở shipper) — chỉ ghi thêm, hủy bằng bút toán đảo;
 * phiếu chi thủ công > 2.000.000 đ cần người khác duyệt (maker–checker); công nợ NCC; đối soát COD từ CSV;
 * xác nhận chuyển khoản VietQR (mã giao dịch duy nhất); khóa sổ tháng.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import { Upload } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { A, useAMutation, useAQuery } from '@/controllers/admin/useAdminData';
import { useAdminAuth } from '@/controllers/admin/useAdminAuth';
import { Card, DataTable, ExportButton, Money, PageHeader, StatCard, Tabs, Toolbar, type Column } from '../../components/admin/kit';
import { Badge, Button, Field, Input, Pagination, Select, Textarea } from '../../components/common/ui';
import { ConfirmDialog, Modal } from '../../components/common/overlay';
import { dateTime, money } from '@/lib/format';
import { downloadText, parseCsv } from '@/lib/csv';
import { cn } from '@/lib/cn';
import { ACCOUNT_LABEL, CASH_CATEGORY_LABEL, voucherSchema, type CashTransaction, type CodSettlement, type VoucherForm } from '@/models/admin';

const TABS = [
  { to: '/admin/tien', label: 'Sổ quỹ', end: true },
  { to: '/admin/tien/cong-no', label: 'Công nợ NCC' },
  { to: '/admin/tien/doi-soat-cod', label: 'Đối soát COD' },
  { to: '/admin/tien/vietqr', label: 'VietQR chờ xác nhận' },
  { to: '/admin/tien/khoa-so', label: 'Khóa sổ' },
];
const SALES_TABS = [{ to: '/admin/tien/vietqr', label: 'VietQR chờ xác nhận' }];

function useTabs() {
  const { me } = useAdminAuth();
  return me?.role === 'admin' ? TABS : SALES_TABS;
}

export function CashBookPage() {
  const accounts = useAQuery(['fin-accounts'], A.finance.accounts);
  const [f, setF] = useState({ account: '', category: '', from: '', to: '', page: 1 });
  const tx = useAQuery(['fin-tx', f], () => A.finance.transactions(f));
  const [voucher, setVoucher] = useState(false);
  const [rev, setRev] = useState<CashTransaction | null>(null);
  const [reason, setReason] = useState('');
  const reverse = useAMutation((v: { id: number; reason: string }) => A.finance.reverse(v.id, v.reason), 'Đã ghi bút toán đảo');
  const approve = useAMutation((v: { id: number; ok: boolean }) => A.finance.approveVoucher(v.id, v.ok), 'Đã xử lý phiếu chi');
  const create = useAMutation((v: VoucherForm) => A.finance.createVoucher(v), (t) => (t.status === 'PENDING_APPROVAL' ? 'Phiếu chi > 2.000.000 đ: chờ admin khác duyệt' : 'Đã ghi phiếu chi'));
  const { register, handleSubmit, reset, formState: { errors } } = useForm<VoucherForm>({ resolver: zodResolver(voucherSchema), defaultValues: { account: 'CASH', category: 'CHI_BAO_BI', amount: 0, note: '' } });
  const cols: Column<CashTransaction>[] = [
    { key: 'at', header: 'Thời điểm', render: (r) => dateTime(r.createdAt) },
    { key: 'acc', header: 'Tài khoản', render: (r) => ACCOUNT_LABEL[r.account] },
    { key: 'cat', header: 'Khoản', render: (r) => <>{CASH_CATEGORY_LABEL[r.category] ?? r.category}{r.reversalOf && <Badge className="ml-1">Đảo #{r.reversalOf}</Badge>}</> },
    { key: 'ref', header: 'Chứng từ', render: (r) => r.refLabel, mobileHidden: true },
    { key: 'amt', header: 'Số tiền', align: 'right', render: (r) => <Money v={r.direction === 'IN' ? r.amount : -r.amount} className={r.direction === 'IN' ? 'text-emerald-800' : ''} /> },
    { key: 'st', header: 'Trạng thái', render: (r) => (r.status === 'POSTED' ? '' : <Badge tone={r.status === 'PENDING_APPROVAL' ? 'warn' : 'bad'}>{r.status === 'PENDING_APPROVAL' ? 'Chờ duyệt' : 'Từ chối'}</Badge>), mobileHidden: true },
    { key: 'note', header: 'Ghi chú', render: (r) => <span className="text-ink-2">{r.note}</span>, mobileHidden: true },
    {
      key: 'act',
      header: '',
      render: (r) => (
        <span className="flex justify-end gap-1">
          {r.status === 'PENDING_APPROVAL' && (<><Button size="sm" onClick={() => approve.mutate({ id: r.id, ok: true })}>Duyệt</Button><Button size="sm" variant="danger" onClick={() => approve.mutate({ id: r.id, ok: false })}>Từ chối</Button></>)}
          {r.status === 'POSTED' && !r.reversalOf && r.category !== 'SO_DU_DAU_KY' && <Button size="sm" variant="ghost" onClick={() => { setRev(r); setReason(''); }}>Đảo</Button>}
        </span>
      ),
    },
  ];
  return (
    <>
      <PageHeader title="Tiền (sổ quỹ)" sub="Tiền chi nhập hàng KHÔNG phải chi phí ngay — chỉ thành giá vốn khi hàng bán (20.3)" actions={<Button onClick={() => { reset(); setVoucher(true); }}>Lập phiếu chi</Button>} />
      <Tabs items={useTabs()} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {accounts.data?.map((a) => <StatCard key={a.code} label={a.name} value={money(a.balance)} tone={a.balance < 0 ? 'bad' : 'neutral'} />)}
      </div>
      <Toolbar>
        <Select aria-label="Tài khoản" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value, page: 1 })}><option value="">Mọi tài khoản</option>{Object.entries(ACCOUNT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select aria-label="Khoản thu chi" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, page: 1 })}><option value="">Mọi khoản</option>{Object.entries(CASH_CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Input type="date" aria-label="Từ" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, page: 1 })} className="w-40" />
        <Input type="date" aria-label="Đến" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value, page: 1 })} className="w-40" />
        <ExportButton report="so-quy" rows={tx.data?.items as unknown as Record<string, unknown>[]} />
      </Toolbar>
      <DataTable rows={tx.data?.items} columns={cols} rowKey={(r) => r.id} loading={tx.isFetching} error={tx.error} />
      {tx.data && <Pagination page={tx.data.page} pageSize={tx.data.pageSize} total={tx.data.total} onChange={(page) => setF({ ...f, page })} />}
      <Modal open={voucher} onClose={() => setVoucher(false)} title="Phiếu chi thủ công" footer={<Button loading={create.isPending} onClick={handleSubmit((v) => create.mutate(v, { onSuccess: () => setVoucher(false) }))}>Ghi phiếu</Button>}>
        <div className="grid gap-3">
          <Field label="Chi từ" htmlFor="vc-a"><Select id="vc-a" {...register('account')}><option value="CASH">Tiền mặt</option><option value="BANK">Ngân hàng</option></Select></Field>
          <Field label="Khoản chi" htmlFor="vc-c" error={errors.category?.message}><Select id="vc-c" {...register('category')}>{['CHI_BAO_BI', 'CHI_MARKETING', 'CHI_HA_TANG', 'CHI_NHAN_CONG', 'CHI_VAN_CHUYEN', 'CHI_THUE'].map((k) => <option key={k} value={k}>{CASH_CATEGORY_LABEL[k]}</option>)}</Select></Field>
          <Field label="Số tiền (đồng)" htmlFor="vc-m" error={errors.amount?.message} hint="> 2.000.000 đ cần admin khác duyệt; tiền mặt không được âm"><Input id="vc-m" type="number" {...register('amount', { valueAsNumber: true })} /></Field>
          <Field label="Nội dung" htmlFor="vc-n" error={errors.note?.message}><Textarea id="vc-n" rows={2} {...register('note')} /></Field>
        </div>
      </Modal>
      <ConfirmDialog open={Boolean(rev)} onClose={() => setRev(null)} danger title="Ghi bút toán đảo?" confirmLabel="Đảo" loading={reverse.isPending} onConfirm={() => reason.trim() && reverse.mutate({ id: rev!.id, reason }, { onSuccess: () => setRev(null) })}>
        <p className="mb-2 text-sm">Không sửa/xóa giao dịch (BR-FIN-02). Hệ thống ghi một dòng ngược chiều {rev && money(rev.amount)} tham chiếu #{rev?.id}.</p>
        <Textarea aria-label="Lý do" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Lý do (bắt buộc)" />
      </ConfirmDialog>
    </>
  );
}

export function SupplierDebtsPage() {
  const q = useAQuery(['debts'], A.finance.supplierDebts);
  const pay = useAMutation((v: { id: number; amount: number; account: 'CASH' | 'BANK' }) => A.finance.paySupplier(v.id, v.amount, v.account), 'Đã ghi chi trả nợ NCC');
  const [sel, setSel] = useState<{ id: number; code: string; left: number } | null>(null);
  const [amount, setAmount] = useState(0);
  const [acc, setAcc] = useState<'CASH' | 'BANK'>('BANK');
  return (
    <>
      <PageHeader title="Công nợ nhà cung cấp" sub="Công nợ = tổng phiếu nhập − đã trả. Không phải tiền đang có, nhưng phải theo dõi (20.1)" />
      <Tabs items={useTabs()} />
      <div className="grid gap-3 lg:grid-cols-2">
        {q.data?.map((d) => (
          <Card key={d.supplierId} title={d.supplierName} actions={<b className={cn('tabular', d.debt > 0 && 'text-red-700')}>{money(d.debt)}</b>}>
            <p className="text-sm text-ink-2">Tổng nhập {money(d.totalAmount)} · đã trả {money(d.paidAmount)}</p>
            <ul className="mt-2 divide-y divide-rule text-sm">
              {d.receipts.map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-1.5">
                  <span className="flex-1">{r.code} · {dateTime(r.createdAt)}</span>
                  <span className="tabular">còn {money(r.total - r.paid)}</span>
                  <Button size="sm" variant="outline" onClick={() => { setSel({ id: r.id, code: r.code, left: r.total - r.paid }); setAmount(r.total - r.paid); }}>Trả</Button>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <Modal open={Boolean(sel)} onClose={() => setSel(null)} title={`Trả nợ ${sel?.code}`} footer={<Button loading={pay.isPending} onClick={() => pay.mutate({ id: sel!.id, amount, account: acc }, { onSuccess: () => setSel(null) })}>Ghi chi</Button>}>
        <div className="grid gap-3">
          <Field label={`Số tiền (còn nợ ${money(sel?.left ?? 0)})`} htmlFor="db-a"><Input id="db-a" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
          <Field label="Chi từ" htmlFor="db-acc"><Select id="db-acc" value={acc} onChange={(e) => setAcc(e.target.value as 'BANK')}><option value="BANK">Ngân hàng</option><option value="CASH">Tiền mặt</option></Select></Field>
        </div>
      </Modal>
    </>
  );
}

const COD_TEMPLATE = 'ma_don,tien_thu_ho,cuoc,phi_cod,thuc_chuyen\nDH0001,135000,18000,1350,115650\n';

export function CodSettlementsPage() {
  const q = useAQuery(['cod'], A.finance.codSettlements);
  const upload = useAMutation((rows: Record<string, string>[]) => A.finance.uploadCod(rows, 'Hãng giao demo'), (s) => `Đã tạo ${s.code}: ${s.lines.length} dòng`);
  const close = useAMutation((v: { id: number; note: string }) => A.finance.closeCod(v.id, v.note), 'Đã đóng phiên đối soát, ghi tiền về ngân hàng');
  const [sel, setSel] = useState<CodSettlement | null>(null);
  const [note, setNote] = useState('');
  return (
    <>
      <PageHeader
        title="Đối soát COD"
        sub="Tải file CSV của hãng → so với số phải nhận → MATCHED / SHORT / OVER / MISSING. Có chênh lệch phải ghi chú trước khi đóng (US-FIN-02)"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => downloadText('mau-doi-soat-cod.csv', COD_TEMPLATE)}>Tải file mẫu</Button>
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-accent px-3 text-sm font-semibold text-white">
              <Upload className="size-4" aria-hidden /> Tải CSV đối soát
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) upload.mutate(parseCsv(await f.text())); e.target.value = ''; }} />
            </label>
          </>
        }
      />
      <Tabs items={useTabs()} />
      <div className="space-y-2">
        {q.data?.map((s) => (
          <Card key={s.id} title={`${s.code} · ${s.carrier} · ${s.periodLabel}`} actions={<span className="flex items-center gap-2"><Badge tone={s.status === 'CLOSED' ? 'ok' : s.actualTotal !== s.expectedTotal ? 'bad' : 'warn'}>{s.status === 'CLOSED' ? 'Đã đóng' : 'Đang mở'}</Badge><Button size="sm" variant="outline" onClick={() => { setSel(s); setNote(s.note ?? ''); }}>Chi tiết</Button></span>}>
            <p className="text-sm tabular">Phải nhận {money(s.expectedTotal)} · thực nhận {money(s.actualTotal)} · <b className={cn(s.actualTotal !== s.expectedTotal && 'text-red-700')}>chênh {money(s.actualTotal - s.expectedTotal)}</b></p>
            {s.note && <p className="text-sm text-ink-2">Ghi chú: {s.note}</p>}
          </Card>
        ))}
      </div>
      <Modal open={Boolean(sel)} wide onClose={() => setSel(null)} title={`Phiên ${sel?.code}`} footer={sel?.status === 'OPEN' && <Button loading={close.isPending} onClick={() => close.mutate({ id: sel!.id, note }, { onSuccess: () => setSel(null) })}>Đóng phiên</Button>}>
        {sel && (
          <>
            <div className="max-h-[50vh] overflow-auto">
              <table className="w-full text-sm tabular">
                <thead className="text-left text-ink-2"><tr><th>Đơn</th><th className="text-right">Thu hộ</th><th className="text-right">Cước</th><th className="text-right">Phí COD</th><th className="text-right">Phải nhận</th><th className="text-right">Thực nhận</th><th>KQ</th></tr></thead>
                <tbody>
                  {sel.lines.map((l) => (
                    <tr key={l.orderId} className="border-t border-rule">
                      <td><Link className="underline" to={`/admin/don-hang/${l.orderCode}`}>{l.orderCode}</Link></td>
                      <td className="text-right">{money(l.codAmount)}</td><td className="text-right">{money(l.freight)}</td><td className="text-right">{money(l.codFee)}</td>
                      <td className="text-right">{money(l.expectedNet)}</td><td className="text-right">{money(l.actualNet)}</td>
                      <td><Badge tone={l.status === 'MATCHED' ? 'ok' : 'bad'}>{l.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sel.status === 'OPEN' && <Field label="Ghi chú (bắt buộc khi có chênh lệch)" htmlFor="cod-n" className="mt-3"><Textarea id="cod-n" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
          </>
        )}
      </Modal>
    </>
  );
}

export function VietQrPage() {
  const q = useAQuery(['pending-transfers'], A.finance.pendingTransfers, { refetchInterval: 20_000 });
  const confirm = useAMutation((v: { code: string; txn: string }) => A.finance.confirmTransfer(v.code, v.txn), 'Đã xác nhận nhận tiền — đơn chuyển Đã xác nhận');
  const [txn, setTxn] = useState<Record<string, string>>({});
  return (
    <>
      <PageHeader title="Chuyển khoản VietQR chờ xác nhận" sub="Khách chuyển với nội dung là mã đơn. Mã giao dịch ngân hàng là duy nhất — dùng lại sẽ bị từ chối (TC-PAY-07)" />
      <Tabs items={useTabs()} />
      <div className="space-y-2">
        {q.data?.map((p) => (
          <Card key={p.orderCode} title={<Link to={`/admin/don-hang/${p.orderCode}`} className="underline">{p.orderCode}</Link>} actions={<b className="tabular">{money(p.total)}</b>}>
            <p className="text-sm text-ink-2">{p.receiverName} · {dateTime(p.createdAt)} · giữ hàng 15 phút</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Input aria-label={`Mã giao dịch ngân hàng cho ${p.orderCode}`} placeholder="Mã giao dịch ngân hàng" className="h-10 w-60" value={txn[p.orderCode] ?? ''} onChange={(e) => setTxn({ ...txn, [p.orderCode]: e.target.value })} />
              <Button size="sm" disabled={!txn[p.orderCode]} loading={confirm.isPending} onClick={() => confirm.mutate({ code: p.orderCode, txn: txn[p.orderCode] })}>Đã nhận tiền</Button>
            </div>
          </Card>
        ))}
        {q.data && !q.data.length && <p className="text-sm text-ink-2">Không có đơn chuyển khoản nào đang chờ.</p>}
      </div>
    </>
  );
}

export function PeriodsPage() {
  const q = useAQuery(['periods'], A.finance.periods);
  const close = useAMutation((id: number) => A.finance.closePeriod(id), 'Đã khóa sổ tháng — giao dịch trong kỳ không sửa được');
  return (
    <>
      <PageHeader title="Khóa sổ tháng" sub="Sau khi đối soát xong mới khóa; điều chỉnh của kỳ đã khóa ghi vào kỳ sau (BR-FIN-07)" />
      <Tabs items={useTabs()} />
      <DataTable rows={q.data} rowKey={(r) => r.id} columns={[
        { key: 'label', header: 'Kỳ', render: (r) => <b>{r.label}</b> },
        { key: 'status', header: 'Trạng thái', render: (r) => <Badge tone={r.status === 'CLOSED' ? 'ok' : 'warn'}>{r.status === 'CLOSED' ? 'Đã khóa' : 'Đang mở'}</Badge> },
        { key: 'at', header: 'Khóa lúc', render: (r) => (r.closedAt ? dateTime(r.closedAt) : '—') },
        { key: 'act', header: '', render: (r) => r.status === 'OPEN' && <Button size="sm" variant="outline" onClick={() => close.mutate(r.id)}>Khóa sổ</Button> },
      ]} />
    </>
  );
}
