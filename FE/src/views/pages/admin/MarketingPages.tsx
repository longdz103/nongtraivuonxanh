/**
 * 7. FLASH SALE PHIÊN CHỢ (18.11): tạo phiên sáng/chiều/tối muộn (sản phẩm, giá sale, số suất, giới hạn/khách), gợi ý lô cận hạn,
 * duyệt giá dưới giá vốn (chỉ chợ tối muộn), dừng phiên khẩn cấp, theo dõi suất đã bán thời gian thực.
 * 8. CÔNG THỨC & AI (25): thêm/sửa/ẩn công thức, định lượng, vai trò nguyên liệu; báo cáo độ phủ; log AI, bật/tắt hỏi tự do.
 */
import { stepText } from '@/models/recipe';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { A, useAMutation, useAQuery } from '@/controllers/admin/useAdminData';
import { Card, DataTable, PageHeader, StatCard, Tabs, type Column } from '../../components/admin/kit';
import { Badge, Button, ErrorBox, Field, Input, Select, Spinner, Textarea } from '../../components/common/ui';
import { Modal, ConfirmDialog } from '../../components/common/overlay';
import { Countdown } from '../../components/common/misc';
import { date, dateTime, money, pct } from '@/lib/format';
import { cn } from '@/lib/cn';
import { DISH_TYPE_LABEL, type DishType, type Recipe } from '@/models/recipe';
import { flashSessionSchema, type AdminRecipeRow, type AiLog, type FlashSessionForm } from '@/models/admin';

/* =================================================================== flash sale */
function NewSession({ onClose }: { onClose: () => void }) {
  const prods = useAQuery(['products-all'], () => A.catalog.products({ page: 1, status: 'ACTIVE' }));
  const near = useAQuery(['near-expiry'], A.flashSales.nearExpirySuggestions);
  const create = useAMutation((v: FlashSessionForm) => A.flashSales.create(v), 'Đã tạo phiên flash sale');
  const today = new Date().toISOString().slice(0, 10);
  const { register, control, handleSubmit, watch, setValue, setError, formState: { errors } } = useForm<FlashSessionForm>({
    resolver: zodResolver(flashSessionSchema),
    defaultValues: { slot: 'LATE', date: today, items: [] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const slot = watch('slot');
  const items = watch('items');
  useEffect(() => {
    if (slot === 'LATE' && !fields.length && near.data?.length) {
      near.data.slice(0, 4).forEach((b) => {
        const p = prods.data?.items.find((x) => x.id === b.productId);
        if (p) append({ productId: p.id, salePrice: Math.round((p.price * 0.6) / 100) * 100, quota: Math.min(20, b.qtyRemaining), perCustomerLimit: 2 });
      });
    }
  }, [slot, near.data, prods.data, fields.length, append]);
  return (
    <Modal open wide onClose={onClose} title="Tạo phiên flash sale" footer={<Button loading={create.isPending} onClick={handleSubmit((v) => create.mutate(v, { onSuccess: onClose, onError: (e) => Object.entries((e as { fieldErrors?: Record<string, string> }).fieldErrors ?? {}).forEach(([k, m]) => setError(k as 'items', { message: m })) }))}>Tạo phiên</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phiên" htmlFor="fs-slot"><Select id="fs-slot" {...register('slot')}><option value="MORNING">Chợ sáng 06:00–09:00</option><option value="AFTERNOON">Chợ chiều 15:00–18:00</option><option value="LATE">Chợ tối muộn 20:00–22:00</option></Select></Field>
        <Field label="Ngày" htmlFor="fs-date" error={errors.date?.message}><Input id="fs-date" type="date" {...register('date')} /></Field>
      </div>
      {slot === 'LATE' && near.data && near.data.length > 0 && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm">Gợi ý sẵn {near.data.length} lô còn ≤ 2 ngày hạn để giảm hao hụt. Giảm sâu hơn 50% chỉ cho phép ở phiên này (BR-FS-04).</p>}
      <div className="mt-3 space-y-2">
        {fields.map((f, i) => {
          const p = prods.data?.items.find((x) => x.id === items[i]?.productId);
          const disc = p && items[i]?.salePrice ? 1 - items[i].salePrice / p.price : 0;
          const below = p && items[i]?.salePrice < p.avgCost;
          return (
            <div key={f.id} className="grid items-end gap-2 rounded-xl bg-day p-2 sm:grid-cols-[2fr_1fr_80px_80px_auto]">
              <Field label="Sản phẩm" htmlFor={`fs-p${i}`} error={(errors as Record<string, { message?: string }>)[`items.${i}.productId`]?.message}>
                <Select id={`fs-p${i}`} {...register(`items.${i}.productId`, { valueAsNumber: true })} onChange={(e) => { const np = prods.data?.items.find((x) => x.id === Number(e.target.value)); setValue(`items.${i}.productId`, Number(e.target.value)); if (np) setValue(`items.${i}.salePrice`, Math.round((np.price * 0.85) / 100) * 100); }}>
                  <option value={0}>—</option>
                  {prods.data?.items.map((x) => <option key={x.id} value={x.id}>{x.name} · {money(x.price)} · vốn {money(x.avgCost)}</option>)}
                </Select>
              </Field>
              <Field label={`Giá sale${disc ? ` (−${Math.round(disc * 100)}%)` : ''}`} htmlFor={`fs-s${i}`} error={(errors as Record<string, { message?: string }>)[`items.${i}.salePrice`]?.message}>
                <Input id={`fs-s${i}`} type="number" step={100} {...register(`items.${i}.salePrice`, { valueAsNumber: true })} className={cn(below && 'border-red-500')} />
              </Field>
              <Field label="Số suất" htmlFor={`fs-q${i}`}><Input id={`fs-q${i}`} type="number" {...register(`items.${i}.quota`, { valueAsNumber: true })} /></Field>
              <Field label="Tối đa/khách" htmlFor={`fs-l${i}`}><Input id={`fs-l${i}`} type="number" {...register(`items.${i}.perCustomerLimit`, { valueAsNumber: true })} /></Field>
              <Button variant="ghost" aria-label="Xóa" onClick={() => remove(i)}><Trash2 className="size-4" aria-hidden /></Button>
              {below && <p className="text-xs text-red-700 sm:col-span-5">Giá dưới giá vốn — chỉ chợ tối muộn và cần Admin duyệt (BR-FS-06)</p>}
            </div>
          );
        })}
        {errors.items?.message && <p className="text-sm text-red-700">{errors.items.message}</p>}
        <Button variant="outline" size="sm" icon={<Plus className="size-4" aria-hidden />} onClick={() => append({ productId: 0, salePrice: 0, quota: 20, perCustomerLimit: 2 })}>Thêm sản phẩm</Button>
      </div>
    </Modal>
  );
}

export function FlashSalesAdminPage() {
  const q = useAQuery(['flash'], A.flashSales.list, { refetchInterval: 10_000 });
  const stop = useAMutation((id: number) => A.flashSales.stop(id), 'Đã dừng phiên');
  const approve = useAMutation((v: { id: number; pid: number }) => A.flashSales.approveBelowCost(v.id, v.pid), 'Đã duyệt giá dưới giá vốn');
  const [open, setOpen] = useState(false);
  const [stopping, setStopping] = useState<number | null>(null);
  return (
    <>
      <PageHeader title="Flash sale phiên chợ" sub="Không có mã giảm giá (DEC-21). Suất trừ bằng UPDATE có điều kiện trong transaction tạo đơn; đơn hủy trả suất nếu phiên còn chạy" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setOpen(true)}>Tạo phiên</Button>} />
      {q.error && <ErrorBox error={q.error} />}
      <div className="space-y-3">
        {q.data?.map((f) => (
          <Card
            key={f.id}
            title={<>{f.name} · {date(f.startAt)} {new Date(f.startAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}–{new Date(f.endAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</>}
            actions={
              <span className="flex items-center gap-2">
                <Badge tone={f.status === 'RUNNING' ? 'hot' : f.status === 'SCHEDULED' ? 'info' : 'neutral'}>{f.status === 'RUNNING' ? <>Đang chạy · <Countdown to={f.endAt} /></> : f.status === 'SCHEDULED' ? 'Sắp diễn ra' : f.status === 'STOPPED' ? 'Đã dừng' : 'Đã kết thúc'}</Badge>
                {(f.status === 'RUNNING' || f.status === 'SCHEDULED') && <Button size="sm" variant="danger" onClick={() => setStopping(f.id)}>Dừng khẩn cấp</Button>}
              </span>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular">
                <thead className="text-left text-ink-2"><tr><th className="py-1">Sản phẩm</th><th className="text-right">Giá thường</th><th className="text-right">Giá sale</th><th className="text-right">Giá vốn</th><th className="text-right">Đã bán / suất</th><th className="text-right">Tối đa/khách</th><th /></tr></thead>
                <tbody>
                  {f.items.map((i) => (
                    <tr key={i.productId} className="border-t border-rule">
                      <td className="py-1.5">{i.productName}</td>
                      <td className="text-right">{money(i.regularPrice)}</td>
                      <td className="text-right font-semibold text-hot">{money(i.salePrice)}</td>
                      <td className={cn('text-right', i.salePrice < i.avgCost && 'font-semibold text-red-700')}>{money(i.avgCost)}</td>
                      <td className="text-right">{i.sold}/{i.quota}</td>
                      <td className="text-right">{i.perCustomerLimit}</td>
                      <td className="text-right">{i.salePrice < i.avgCost && f.slot === 'LATE' && !i.belowCostApproved && <Button size="sm" variant="outline" onClick={() => approve.mutate({ id: f.id, pid: i.productId })}>Duyệt dưới vốn</Button>}{i.belowCostApproved && i.salePrice < i.avgCost && <Badge tone="warn">Đã duyệt dưới vốn</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))}
      </div>
      {open && <NewSession onClose={() => setOpen(false)} />}
      <ConfirmDialog open={stopping != null} onClose={() => setStopping(null)} danger title="Dừng phiên ngay?" confirmLabel="Dừng" onConfirm={() => stop.mutate(stopping!, { onSuccess: () => setStopping(null) })}>
        Giá trong giỏ của khách tự về giá thường; đơn đã đặt giữ giá snapshot.
      </ConfirmDialog>
    </>
  );
}

/* =================================================================== công thức & AI */
const RTABS = [
  { to: '/admin/cong-thuc', label: 'Công thức', end: true },
  { to: '/admin/cong-thuc/do-phu', label: 'Độ phủ' },
  { to: '/admin/cong-thuc/ai', label: 'AI gợi ý' },
];

export function RecipesAdminPage() {
  const q = useAQuery(['recipes'], A.recipes.list);
  const nav = useNavigate();
  const status = useAMutation((v: { id: number; s: 'PUBLISHED' | 'HIDDEN' }) => A.recipes.setStatus(v.id, v.s), 'Đã cập nhật trạng thái');
  const cols: Column<AdminRecipeRow>[] = [
    { key: 'name', header: 'Món', render: (r) => <b>{r.name}</b> },
    { key: 'type', header: 'Loại', render: (r) => DISH_TYPE_LABEL[r.dishType as DishType] ?? r.dishType },
    { key: 'veg', header: 'Chay', render: (r) => (r.isVegetarian ? 'Có' : '—'), mobileHidden: true },
    { key: 'ing', header: 'Nguyên liệu', align: 'right', render: (r) => r.ingredientCount, mobileHidden: true },
    { key: 'sold', header: 'sold_ratio', align: 'right', render: (r) => <span className={cn(r.soldRatio < 0.7 && 'font-bold text-red-700')}>{r.soldRatio.toFixed(2)}</span> },
    { key: 'st', header: 'Trạng thái', render: (r) => <>{r.status === 'PUBLISHED' ? <Badge tone="ok">Đã xuất bản</Badge> : <Badge>{r.status === 'DRAFT' ? 'Nháp' : 'Ẩn'}</Badge>}{r.autoHidden && <Badge tone="warn" className="ml-1">Tự ẩn (&lt; 0,7)</Badge>}</> },
    { key: 'act', header: '', render: (r) => <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); status.mutate({ id: r.id, s: r.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED' }); }}>{r.status === 'PUBLISHED' ? 'Ẩn' : 'Xuất bản'}</Button> },
  ];
  return (
    <>
      <PageHeader title="Công thức & AI" sub="30–40 công thức gắn sản phẩm thật; công thức có sold_ratio < 0,7 tự ẩn khỏi gợi ý (FR-22)" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => nav('/admin/cong-thuc/moi')}>Thêm công thức</Button>} />
      <Tabs items={RTABS} />
      <DataTable rows={q.data} columns={cols} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} onRow={(r) => nav(`/admin/cong-thuc/${r.id}`)} />
    </>
  );
}

type Ing = { id: number; productId: number | null; displayName: string; qtyPerServing: number; baseUnit: string; displayText: string; role: 'MAIN' | 'SIDE' | 'SEASONING'; isOptional: boolean; isPantry: boolean; substituteProductIds: number[] };

export function RecipeEditorPage() {
  const { id = 'moi' } = useParams();
  const nav = useNavigate();
  const isNew = id === 'moi';
  const q = useAQuery(['recipe', id], () => A.recipes.detail(Number(id)), { enabled: !isNew });
  const prods = useAQuery(['products-all'], () => A.catalog.products({ page: 1 }));
  const save = useAMutation((r: Partial<Recipe> & { ingredients?: unknown }) => A.recipes.save(r), 'Đã lưu công thức');
  const [r, setR] = useState<{ id?: number; name: string; description: string; dishType: DishType; isVegetarian: boolean; cookMinutes: number; difficulty: string; defaultServings: number; tags: string; steps: string; ingredients: Ing[] } | null>(isNew ? { name: '', description: '', dishType: 'xao', isVegetarian: false, cookMinutes: 20, difficulty: 'Dễ', defaultServings: 2, tags: '', steps: '', ingredients: [] } : null);
  useEffect(() => {
    const d = q.data as (Recipe & { rawIngredients?: Ing[] }) | undefined;
    if (d) setR({ id: d.id, name: d.name, description: d.description, dishType: d.dishType, isVegetarian: d.isVegetarian, cookMinutes: d.cookMinutes, difficulty: d.difficulty, defaultServings: d.defaultServings, tags: d.tags.join(', '), steps: d.steps.map(stepText).join('\n'), ingredients: d.rawIngredients ?? [] });
  }, [q.data]);
  if (!r) return <Spinner />;
  const upd = (i: number, patch: Partial<Ing>) => setR({ ...r, ingredients: r.ingredients.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  return (
    <>
      <PageHeader title={isNew ? 'Công thức mới' : `Sửa: ${r.name}`} sub="Nhóm tự viết các bước — không chép nguyên văn từ website/sách (25.7)" actions={<><Link to="/admin/cong-thuc" className="inline-flex h-10 items-center rounded-xl px-3 text-sm ring-1 ring-rule">‹ Danh sách</Link><Button loading={save.isPending} onClick={() => save.mutate({ ...(r.id ? { id: r.id } : {}), name: r.name, description: r.description, dishType: r.dishType, isVegetarian: r.isVegetarian, cookMinutes: r.cookMinutes, difficulty: r.difficulty, defaultServings: r.defaultServings, tags: r.tags.split(',').map((t) => t.trim()).filter(Boolean), steps: r.steps.split('\n').map((s) => s.trim()).filter(Boolean), ingredients: r.ingredients } as unknown as Partial<Recipe>, { onSuccess: () => nav('/admin/cong-thuc') })}>Lưu</Button></>} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Thông tin">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tên món" htmlFor="re-n" className="sm:col-span-2"><Input id="re-n" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} /></Field>
            <Field label="Mô tả" htmlFor="re-d" className="sm:col-span-2"><Textarea id="re-d" rows={2} value={r.description} onChange={(e) => setR({ ...r, description: e.target.value })} /></Field>
            <Field label="Loại món" htmlFor="re-t"><Select id="re-t" value={r.dishType} onChange={(e) => setR({ ...r, dishType: e.target.value as DishType })}>{Object.entries(DISH_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Thời gian (phút)" htmlFor="re-m"><Input id="re-m" type="number" value={r.cookMinutes} onChange={(e) => setR({ ...r, cookMinutes: Number(e.target.value) })} /></Field>
            <Field label="Độ khó" htmlFor="re-k"><Select id="re-k" value={r.difficulty} onChange={(e) => setR({ ...r, difficulty: e.target.value })}>{['Dễ', 'Vừa', 'Khó'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
            <Field label="Số người mặc định" htmlFor="re-s"><Input id="re-s" type="number" value={r.defaultServings} onChange={(e) => setR({ ...r, defaultServings: Number(e.target.value) })} /></Field>
            <Field label="Thẻ (phân tách dấu phẩy)" htmlFor="re-tg"><Input id="re-tg" value={r.tags} onChange={(e) => setR({ ...r, tags: e.target.value })} /></Field>
            <label className="flex min-h-11 items-center gap-3 self-end"><input type="checkbox" className="size-5" checked={r.isVegetarian} onChange={(e) => setR({ ...r, isVegetarian: e.target.checked })} /> Món chay</label>
            <Field label="Các bước (mỗi dòng một bước)" htmlFor="re-st" className="sm:col-span-2"><Textarea id="re-st" rows={6} value={r.steps} onChange={(e) => setR({ ...r, steps: e.target.value })} /></Field>
          </div>
        </Card>
        <Card title="Nguyên liệu (định lượng cho 1 người)" actions={<Button size="sm" variant="outline" icon={<Plus className="size-4" aria-hidden />} onClick={() => setR({ ...r, ingredients: [...r.ingredients, { id: Date.now(), productId: null, displayName: '', qtyPerServing: 100, baseUnit: 'g', displayText: '100 g', role: 'MAIN', isOptional: false, isPantry: false, substituteProductIds: [] }] })}>Thêm</Button>}>
          <ul className="space-y-2">
            {r.ingredients.map((i, k) => (
              <li key={i.id} className="grid gap-2 rounded-xl bg-day p-2 text-sm sm:grid-cols-[2fr_1fr]">
                <Select aria-label="Sản phẩm" value={i.productId ?? ''} onChange={(e) => { const p = prods.data?.items.find((x) => x.id === Number(e.target.value)); upd(k, { productId: e.target.value ? Number(e.target.value) : null, displayName: p?.name ?? i.displayName }); }}>
                  <option value="">(Cửa hàng không bán — thịt, cá…)</option>
                  {prods.data?.items.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.packLabel})</option>)}
                </Select>
                <Input aria-label="Tên hiển thị" value={i.displayName} onChange={(e) => upd(k, { displayName: e.target.value })} placeholder="Tên hiển thị" />
                <div className="flex gap-2">
                  <Input aria-label="Lượng/người" type="number" value={i.qtyPerServing} onChange={(e) => upd(k, { qtyPerServing: Number(e.target.value) })} className="w-24" />
                  <Select aria-label="Đơn vị" value={i.baseUnit} onChange={(e) => upd(k, { baseUnit: e.target.value })} className="w-24">{['g', 'ml', 'quả', 'trái'].map((u) => <option key={u}>{u}</option>)}</Select>
                  <Input aria-label="Cách ghi" value={i.displayText} onChange={(e) => upd(k, { displayText: e.target.value })} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select aria-label="Vai trò" value={i.role} onChange={(e) => upd(k, { role: e.target.value as Ing['role'] })} className="w-32"><option value="MAIN">Chính</option><option value="SIDE">Phụ</option><option value="SEASONING">Gia vị</option></Select>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={i.isOptional} onChange={(e) => upd(k, { isOptional: e.target.checked })} /> Tùy chọn</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={i.isPantry} onChange={(e) => upd(k, { isPantry: e.target.checked })} /> Đồ nhà có sẵn</label>
                  <Button size="sm" variant="ghost" aria-label="Xóa nguyên liệu" onClick={() => setR({ ...r, ingredients: r.ingredients.filter((_, x) => x !== k) })}><Trash2 className="size-4" aria-hidden /></Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

export function RecipeCoveragePage() {
  const q = useAQuery(['coverage'], A.recipes.coverage);
  const d = q.data;
  return (
    <>
      <PageHeader title="Độ phủ công thức" sub="Mỗi sản phẩm tươi xuất hiện trong ≥ 2 công thức; mỗi công thức ≥ 70% nguyên liệu bắt buộc mua được (25.7)" />
      <Tabs items={RTABS} />
      {!d ? <Spinner /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Công thức đã xuất bản" value={d.recipeCount} hint="Mục tiêu 30–40" tone={d.recipeCount >= 30 ? 'ok' : 'warn'} />
            <StatCard label="Tỷ lệ món chay" value={pct(d.vegetarianRatio)} hint="Mục tiêu ≈ 40%" />
            <StatCard label="SP tươi có ≥ 2 công thức" value={`${d.freshCovered}/${d.freshProducts}`} tone={d.freshCovered / Math.max(1, d.freshProducts) >= 0.9 ? 'ok' : 'warn'} hint="Cảnh báo < 90%" />
            <StatCard label="Công thức sold_ratio < 0,7" value={d.lowSoldRatio.length} tone={d.lowSoldRatio.length ? 'warn' : 'ok'} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Sản phẩm tươi chưa đủ công thức">
              <ul className="text-sm">{d.uncoveredProducts.map((p) => <li key={p.id} className="flex justify-between border-t border-rule py-1.5"><span>{p.name}</span><span>{p.recipeCount} công thức</span></li>)}</ul>
            </Card>
            <Card title="Công thức tự ẩn (sold_ratio < 0,7)">
              {d.lowSoldRatio.length ? <ul className="text-sm">{d.lowSoldRatio.map((r) => <li key={r.id} className="flex justify-between border-t border-rule py-1.5"><span>{r.name}</span><span>{r.soldRatio}</span></li>)}</ul> : <p className="text-sm text-ink-2">Không có.</p>}
            </Card>
          </div>
        </>
      )}
    </>
  );
}

export function AiLogsPage() {
  const q = useAQuery(['ai-logs'], A.recipes.aiLogs);
  const toggle = useAMutation((v: boolean) => A.recipes.toggleAi(v), 'Đã cập nhật');
  const cols: Column<AiLog>[] = [
    { key: 'at', header: 'Thời điểm', render: (r) => dateTime(r.createdAt) },
    { key: 'ep', header: 'Điểm chạm', render: (r) => r.entryPoint },
    { key: 'lat', header: 'Độ trễ', align: 'right', render: (r) => `${r.latencyMs} ms` },
    { key: 'llm', header: 'Gọi LLM', render: (r) => (r.usedLlm ? 'Có' : 'Không') },
    { key: 'fb', header: 'Fallback', render: (r) => (r.fallback ? <Badge tone="warn">Quy tắc</Badge> : '—') },
    { key: 'ids', header: 'Món hiển thị', render: (r) => r.recipeIdsShown.join(', '), mobileHidden: true },
    { key: 'add', header: 'Thêm giỏ', render: (r) => (r.addedToCart ? 'Có' : '—') },
  ];
  return (
    <>
      <PageHeader title="AI gợi ý món" sub="Log không lưu câu hỏi gốc có thông tin cá nhân (25.2). Gemini chỉ gọi từ BE; lỗi/hết hạn mức → kết quả quy tắc" actions={q.data && <Button variant={q.data.enabled ? 'danger' : 'primary'} onClick={() => toggle.mutate(!q.data!.enabled)}>{q.data.enabled ? 'Tắt hỏi tự do' : 'Bật hỏi tự do'}</Button>} />
      <Tabs items={RTABS} />
      {q.data && <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Tỷ lệ quay về quy tắc" value={pct(q.data.fallbackRate)} tone={q.data.fallbackRate > 0.2 ? 'warn' : 'ok'} hint="Cảnh báo > 20%" /><StatCard label="Hỏi tự do" value={q.data.enabled ? 'Đang bật' : 'Đang tắt'} /></div>}
      <DataTable rows={q.data?.logs} columns={cols} rowKey={(r) => r.id} loading={q.isFetching} error={q.error} empty="Chưa có lượt gợi ý nào" />
      <p className="mt-2 text-xs text-ink-2">Giá và sản phẩm trong gợi ý luôn lấy từ DB, không từ AI (NFR-AI-02).</p>
    </>
  );
}
