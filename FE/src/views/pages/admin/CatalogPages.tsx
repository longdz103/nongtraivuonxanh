/**
 * 2. SẢN PHẨM & DANH MỤC (18.15): ngành hàng → quầy (admin thêm quầy là menu tự có — TC-NAV-03), thuộc tính, đơn vị bán,
 * nhóm thuế; tạo/sửa/ẩn/ngừng bán (không xóa sản phẩm đã có đơn/sổ kho); nhà cung cấp, nhà nhập khẩu.
 * 4. GIAO HÀNG: khung giờ, sức chứa, giờ chốt, giao nhanh, phí, ngưỡng miễn phí, vùng phục vụ.
 */
import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { A, useAMutation, useAQuery } from '@/controllers/admin/useAdminData';
import { Card, DataTable, Money, PageHeader, Tabs, Toolbar, type Column } from '../../components/admin/kit';
import { Badge, Button, Field, Input, Pagination, Select, Spinner, Textarea } from '../../components/common/ui';
import { Modal } from '../../components/common/overlay';
import { ProductThumb } from '../../components/common/misc';
import { STOCK_LABEL, type Category } from '@/models/catalog';
import { productFormSchema, type AdminProductRow, type DeliveryConfig, type ProductFormValues, type Supplier } from '@/models/admin';

const TABS = [
  { to: '/admin/san-pham', label: 'Sản phẩm', end: true },
  { to: '/admin/san-pham/quay', label: 'Ngành hàng & quầy' },
  { to: '/admin/san-pham/nha-cung-cap', label: 'Nhà cung cấp' },
];
const STATUS_LABEL = { DRAFT: 'Nháp', ACTIVE: 'Đang bán', HIDDEN: 'Ẩn', DISCONTINUED: 'Ngừng bán' } as const;
const EMPTY: ProductFormValues = { name: '', sku: '', shortDescription: '', categoryId: 0, supplierId: 0, packSize: 1, packUnit: 'kg', sellUnit: 'túi', price: 0, origin: '', importer: '', shelfLifeText: '', storage: '', certifications: '', taxCategory: 'NONG_SAN_TUOI', tone: '#4fae34', reorderPoint: 6, status: 'DRAFT' };

function ProductForm({ id, onClose }: { id: number | null; onClose: () => void }) {
  const cats = useAQuery(['categories'], A.catalog.categories);
  const sups = useAQuery(['suppliers'], A.catalog.suppliers);
  const detail = useAQuery(['product', id], () => A.catalog.product(id!), { enabled: Boolean(id) });
  const save = useAMutation((v: ProductFormValues) => (id ? A.catalog.updateProduct(id, v) : A.catalog.createProduct(v)), 'Đã lưu sản phẩm (audit log ghi giá trước/sau)');
  const { register, handleSubmit, reset, control, setError, formState: { errors } } = useForm<ProductFormValues>({ resolver: zodResolver(productFormSchema), defaultValues: EMPTY });
  useEffect(() => {
    if (detail.data) reset({ ...EMPTY, ...detail.data, importer: detail.data.importer ?? '' });
  }, [detail.data, reset]);
  const quays = (cats.data ?? []).flatMap((c) => (c.children ?? []).map((q) => ({ ...q, parentName: c.name })));
  const onSubmit = handleSubmit((v) =>
    save.mutate(v, {
      onSuccess: onClose,
      onError: (e) => Object.entries((e as { fieldErrors?: Record<string, string> }).fieldErrors ?? {}).forEach(([k, m]) => setError(k as keyof ProductFormValues, { message: m })),
    }),
  );
  return (
    <Modal open onClose={onClose} title={id ? 'Sửa sản phẩm' : 'Thêm sản phẩm'} wide footer={<Button loading={save.isPending} onClick={onSubmit}>Lưu</Button>}>
      {id && detail.isLoading ? <Spinner /> : (
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={onSubmit} noValidate>
          <Field label="Tên sản phẩm" htmlFor="pf-name" error={errors.name?.message} required><Input id="pf-name" {...register('name')} /></Field>
          <Field label="SKU (duy nhất)" htmlFor="pf-sku" error={errors.sku?.message} required><Input id="pf-sku" {...register('sku')} /></Field>
          <Field label="Mô tả ngắn" htmlFor="pf-sd" className="sm:col-span-2"><Input id="pf-sd" {...register('shortDescription')} /></Field>
          <Field label="Quầy" htmlFor="pf-cat" error={errors.categoryId?.message} required>
            <Select id="pf-cat" {...register('categoryId', { valueAsNumber: true })}>
              <option value={0}>— Chọn quầy —</option>
              {quays.map((q) => <option key={q.id} value={q.id}>{q.parentName} › {q.name}</option>)}
            </Select>
          </Field>
          <Field label="Nhà cung cấp" htmlFor="pf-sup" error={errors.supplierId?.message} required>
            <Select id="pf-sup" {...register('supplierId', { valueAsNumber: true })}>
              <option value={0}>— Chọn —</option>
              {sups.data?.map((s) => <option key={s.id} value={s.id}>{s.name}{s.isImporter ? ' (nhập khẩu)' : ''}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <Field label="Quy cách" htmlFor="pf-ps" error={errors.packSize?.message} required><Input id="pf-ps" type="number" step="any" {...register('packSize', { valueAsNumber: true })} /></Field>
            <Field label="Đơn vị quy cách" htmlFor="pf-pu"><Select id="pf-pu" {...register('packUnit')}>{['kg', 'g', 'l', 'ml', 'quả', 'trái'].map((u) => <option key={u}>{u}</option>)}</Select></Field>
            <Field label="Đơn vị bán" htmlFor="pf-su"><Select id="pf-su" {...register('sellUnit')}>{['túi', 'khay', 'bó', 'chai', 'gói', 'hộp', 'vỉ', 'quả', 'nải', 'cây', 'bắp', 'hũ', 'cái'].map((u) => <option key={u}>{u}</option>)}</Select></Field>
          </div>
          <Field label="Giá bán (đã gồm thuế, đồng)" htmlFor="pf-price" error={errors.price?.message} required><Input id="pf-price" type="number" step={100} {...register('price', { valueAsNumber: true })} /></Field>
          <Field label="Nhóm thuế" htmlFor="pf-tax"><Select id="pf-tax" {...register('taxCategory')}>{['NONG_SAN_TUOI', 'NONG_SAN_SO_CHE', 'CHE_BIEN', 'KHAC'].map((t) => <option key={t}>{t}</option>)}</Select></Field>
          <Field label="Xuất xứ" htmlFor="pf-or" error={errors.origin?.message} required><Input id="pf-or" {...register('origin')} /></Field>
          <Field label="Nhà nhập khẩu (hàng nhập)" htmlFor="pf-im" error={errors.importer?.message}><Input id="pf-im" {...register('importer')} /></Field>
          <Field label="Hạn dùng / số ngày nên dùng" htmlFor="pf-sl" error={errors.shelfLifeText?.message} required><Input id="pf-sl" {...register('shelfLifeText')} /></Field>
          <Field label="Chứng nhận (phân tách dấu phẩy)" htmlFor="pf-cert"><Input id="pf-cert" {...register('certifications')} /></Field>
          <Field label="Hướng dẫn bảo quản" htmlFor="pf-st" error={errors.storage?.message} className="sm:col-span-2" required><Textarea id="pf-st" rows={2} {...register('storage')} /></Field>
          <Field label="Màu món (con trỏ, giọt kính)" htmlFor="pf-tone" error={errors.tone?.message}>
            <Controller control={control} name="tone" render={({ field }) => (
              <div className="flex items-center gap-2"><input id="pf-tone" type="color" value={field.value} onChange={field.onChange} className="h-11 w-16 rounded-lg" /><Input value={field.value} onChange={field.onChange} aria-label="Mã màu" /></div>
            )} />
          </Field>
          <Field label="Điểm đặt hàng lại" htmlFor="pf-rp"><Input id="pf-rp" type="number" {...register('reorderPoint', { valueAsNumber: true })} /></Field>
          <Field label="Trạng thái" htmlFor="pf-status" hint="Thiếu trường bắt buộc (22.3) thì không chuyển được sang Đang bán">
            <Select id="pf-status" {...register('status')}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </Field>
        </form>
      )}
    </Modal>
  );
}

export function ProductsAdminPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<number | null | undefined>(undefined);
  const list = useAQuery(['products', q, status, page], () => A.catalog.products({ q, status, page }));
  const cols: Column<AdminProductRow>[] = [
    { key: 'name', header: 'Sản phẩm', render: (r) => <span className="flex items-center gap-2"><ProductThumb tone={r.tone} name={r.name} size={28} src={(r as { imageUrl?: string | null }).imageUrl} /><span><b>{r.name}</b><span className="block text-xs text-ink-2">{r.sku} · {r.packLabel}</span></span></span> },
    { key: 'cat', header: 'Quầy', render: (r) => r.categoryName, mobileHidden: true },
    { key: 'price', header: 'Giá bán', align: 'right', render: (r) => <Money v={r.price} /> },
    { key: 'cost', header: 'Giá vốn BQ', align: 'right', render: (r) => <Money v={r.avgCost} />, mobileHidden: true },
    { key: 'avail', header: 'Khả dụng', align: 'right', render: (r) => <>{r.available} <Badge tone={r.stockStatus === 'OUT' ? 'bad' : r.stockStatus === 'LOW' ? 'warn' : 'ok'}>{STOCK_LABEL[r.stockStatus]}</Badge></> },
    { key: 'status', header: 'Trạng thái', render: (r) => <Badge tone={r.status === 'ACTIVE' ? 'ok' : 'neutral'}>{STATUS_LABEL[r.status]}</Badge> },
  ];
  return (
    <>
      <PageHeader title="Sản phẩm & quầy" sub="Không xóa sản phẩm đã có đơn hoặc sổ kho — chuyển “Ngừng bán” (BR-INV-11)" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setEditing(null)}>Thêm sản phẩm</Button>} />
      <Tabs items={TABS} />
      <Toolbar>
        <Input aria-label="Tìm tên hoặc SKU" placeholder="Tên / SKU" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="w-56" />
        <Select aria-label="Trạng thái" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">Mọi trạng thái</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Toolbar>
      <DataTable rows={list.data?.items} columns={cols} rowKey={(r) => r.id} loading={list.isFetching} error={list.error} onRow={(r) => setEditing(r.id)} />
      {list.data && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onChange={setPage} />}
      {editing !== undefined && <ProductForm id={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

export function CategoriesAdminPage() {
  const q = useAQuery(['categories'], A.catalog.categories);
  const save = useAMutation((c: Partial<Category>) => A.catalog.saveCategory(c), 'Đã lưu — menu cửa hàng cập nhật theo dữ liệu');
  const [form, setForm] = useState<Partial<Category> | null>(null);
  return (
    <>
      <PageHeader title="Ngành hàng & quầy" sub="Cây danh mục 2 cấp trong DB; code không chứa tên quầy (DEC-20)" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setForm({ name: '', parentId: q.data?.[0]?.id ?? null, trackExpiry: true, minDaysLeft: 1, taxCategory: 'NONG_SAN_TUOI' })}>Thêm quầy</Button>} />
      <Tabs items={TABS} />
      <div className="grid gap-3 md:grid-cols-2">
        {q.data?.map((c) => (
          <Card key={c.id} title={<>{c.name} {c.status === 'HIDDEN' && <Badge>Ẩn</Badge>}</>} actions={<Button size="sm" variant="ghost" onClick={() => setForm(c)}>Sửa</Button>}>
            <ul className="divide-y divide-rule text-sm">
              {c.children?.map((x) => (
                <li key={x.id} className="flex items-center gap-2 py-2">
                  <span className="flex-1"><b>{x.name}</b> <span className="text-ink-2">· {x.slug} · HSD {x.trackExpiry ? `có (tối thiểu ${x.minDaysLeft} ngày)` : 'không'} · {x.taxCategory}</span></span>
                  {x.status === 'HIDDEN' && <Badge>Ẩn</Badge>}
                  <Button size="sm" variant="ghost" onClick={() => setForm(x)}>Sửa</Button>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      {form && (
        <Modal open onClose={() => setForm(null)} title={form.id ? 'Sửa' : 'Thêm quầy'} footer={<Button loading={save.isPending} onClick={() => save.mutate(form, { onSuccess: () => setForm(null) })}>Lưu</Button>}>
          <div className="grid gap-3">
            <Field label="Tên" htmlFor="ct-n"><Input id="ct-n" value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            {!form.id && (
              <Field label="Thuộc ngành hàng" htmlFor="ct-p">
                <Select id="ct-p" value={form.parentId ?? ''} onChange={(e) => setForm({ ...form, parentId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">(Ngành hàng mới — cấp 1)</option>
                  {q.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Ghi chú hiển thị" htmlFor="ct-note"><Input id="ct-note" value={form.note ?? ''} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={Boolean(form.trackExpiry)} onChange={(e) => setForm({ ...form, trackExpiry: e.target.checked })} /> Theo dõi hạn dùng (FEFO)</label>
            <Field label="Số ngày còn hạn tối thiểu khi xuất (BR-INV-05)" htmlFor="ct-md"><Input id="ct-md" type="number" value={form.minDaysLeft ?? 1} onChange={(e) => setForm({ ...form, minDaysLeft: Number(e.target.value) })} /></Field>
            <Field label="Trạng thái" htmlFor="ct-st"><Select id="ct-st" value={form.status ?? 'ACTIVE'} onChange={(e) => setForm({ ...form, status: e.target.value as 'ACTIVE' })}><option value="ACTIVE">Hiện</option><option value="HIDDEN">Ẩn</option></Select></Field>
          </div>
        </Modal>
      )}
    </>
  );
}

export function SuppliersAdminPage() {
  const q = useAQuery(['suppliers'], A.catalog.suppliers);
  const save = useAMutation((s: Partial<Supplier>) => A.catalog.saveSupplier(s), 'Đã lưu nhà cung cấp');
  const [form, setForm] = useState<Partial<Supplier> | null>(null);
  const cols: Column<Supplier>[] = [
    { key: 'code', header: 'Mã' },
    { key: 'name', header: 'Tên', render: (r) => <b>{r.name}</b> },
    { key: 'address', header: 'Địa chỉ', mobileHidden: true },
    { key: 'imp', header: 'Nhập khẩu', render: (r) => (r.isImporter ? 'Có' : '—') },
    { key: 'lead', header: 'Giao (ngày)', align: 'right', render: (r) => r.leadTimeDays },
    { key: 'debt', header: 'Công nợ', align: 'right', render: (r) => <Money v={r.debt ?? 0} /> },
  ];
  return (
    <>
      <PageHeader title="Nhà cung cấp" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setForm({ name: '', address: '', isImporter: false, leadTimeDays: 2, phone: '' })}>Thêm</Button>} />
      <Tabs items={TABS} />
      <DataTable rows={q.data} columns={cols} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} onRow={setForm} />
      {form && (
        <Modal open onClose={() => setForm(null)} title={form.id ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp'} footer={<Button loading={save.isPending} onClick={() => save.mutate(form, { onSuccess: () => setForm(null) })}>Lưu</Button>}>
          <div className="grid gap-3">
            <Field label="Tên" htmlFor="sp-n"><Input id="sp-n" value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Địa chỉ" htmlFor="sp-a"><Input id="sp-a" value={form.address ?? ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <Field label="Điện thoại" htmlFor="sp-p"><Input id="sp-p" value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Thời gian giao (ngày)" htmlFor="sp-l"><Input id="sp-l" type="number" value={form.leadTimeDays ?? 2} onChange={(e) => setForm({ ...form, leadTimeDays: Number(e.target.value) })} /></Field>
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={Boolean(form.isImporter)} onChange={(e) => setForm({ ...form, isImporter: e.target.checked })} /> Là nhà nhập khẩu</label>
          </div>
        </Modal>
      )}
    </>
  );
}

export function DeliveryAdminPage() {
  const cfg = useAQuery(['delivery-config'], A.delivery.config);
  const load = useAQuery(['slot-load'], () => A.delivery.load(), { refetchInterval: 30_000 });
  const save = useAMutation((c: DeliveryConfig) => A.delivery.saveConfig(c), 'Đã lưu cấu hình giao hàng');
  const [c, setC] = useState<DeliveryConfig | null>(null);
  useEffect(() => {
    if (cfg.data) setC(structuredClone(cfg.data));
  }, [cfg.data]);
  if (!c) return <Spinner />;
  return (
    <>
      <PageHeader title="Giao hàng" sub="Khung giờ có sức chứa — đầy thì ẩn; giờ chốt: đặt trước giờ chốt giao chiều nay" actions={<Button loading={save.isPending} onClick={() => save.mutate(c)}>Lưu cấu hình</Button>} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Phí và quy tắc">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Phí giao khung giờ (đ)" htmlFor="dc-f"><Input id="dc-f" type="number" value={c.slotFee} onChange={(e) => setC({ ...c, slotFee: Number(e.target.value) })} /></Field>
            <Field label="Miễn phí từ (đ)" htmlFor="dc-t"><Input id="dc-t" type="number" value={c.freeThreshold} onChange={(e) => setC({ ...c, freeThreshold: Number(e.target.value) })} /></Field>
            <Field label="Phí giao nhanh 2 giờ (đ)" htmlFor="dc-e"><Input id="dc-e" type="number" value={c.expressFee} onChange={(e) => setC({ ...c, expressFee: Number(e.target.value) })} /></Field>
            <Field label="Giờ chốt đơn (giờ)" htmlFor="dc-c"><Input id="dc-c" type="number" min={0} max={23} value={c.cutoffHour} onChange={(e) => setC({ ...c, cutoffHour: Number(e.target.value) })} /></Field>
            <Field label="Giữ đơn nhận tại cửa hàng (giờ)" htmlFor="dc-p"><Input id="dc-p" type="number" value={c.pickupHoldHours} onChange={(e) => setC({ ...c, pickupHoldHours: Number(e.target.value) })} /></Field>
            <label className="flex min-h-11 items-center gap-3 self-end"><input type="checkbox" className="size-5" checked={c.expressEnabled} onChange={(e) => setC({ ...c, expressEnabled: e.target.checked })} /> Bật giao nhanh 2 giờ</label>
          </div>
        </Card>
        <Card title="Khung giờ & sức chứa">
          <ul className="divide-y divide-rule text-sm">
            {c.slots.map((s, i) => (
              <li key={s.code} className="flex items-center gap-3 py-2">
                <b className="w-20">{s.label}</b>
                <label className="flex items-center gap-2">Sức chứa <Input type="number" className="h-9 w-20" value={s.capacity} onChange={(e) => { const slots = [...c.slots]; slots[i] = { ...s, capacity: Number(e.target.value) }; setC({ ...c, slots }); }} /></label>
                <span className="ml-auto text-ink-2 tabular">
                  {load.data?.filter((l) => l.code === s.code).map((l) => `${l.date.slice(8)}/${l.date.slice(5, 7)}: ${l.booked}/${l.capacity}`).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Vùng phục vụ (tỉnh/thành → phường/xã)" className="xl:col-span-2">
          {c.areas.map((a, ai) => (
            <div key={a.code} className="mb-3">
              <p className="mb-1 font-semibold">{a.name}</p>
              <div className="flex flex-wrap gap-2">
                {a.wards.map((w, wi) => (
                  <label key={w.code} className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm ring-1 ring-rule">
                    <input type="checkbox" checked={w.served} onChange={(e) => { const areas = structuredClone(c.areas); areas[ai].wards[wi].served = e.target.checked; setC({ ...c, areas }); }} />
                    {w.name}
                    <span className="text-xs text-ink-2"><input type="checkbox" className="mr-1" checked={w.express} onChange={(e) => { const areas = structuredClone(c.areas); areas[ai].wards[wi].express = e.target.checked; setC({ ...c, areas }); }} aria-label={`Giao nhanh ${w.name}`} />nhanh</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
