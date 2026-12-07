/**
 * CHI TIẾT CÔNG THỨC (25.1–25.4): chỉnh số người 1–10 → số gói cần mua; pantry mặc định không tick;
 * nguyên liệu không bán hiện nhãn và không vào giỏ; hết hàng → gợi ý thay thế hoặc "Tạm hết".
 * PC: nguyên liệu dính bên trái + các bước bên phải; điện thoại: 2 tab + nút "Mua nguyên liệu cho N người" dính đáy.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { Leaf, Minus, Plus, Timer } from 'lucide-react';
import { useAddIngredients, useRecipe } from '@/controllers/useRecipes';
import { useToast } from '@/controllers/useToast';
import { Breadcrumb } from '../../components/common/misc';
import { Badge, Button, ErrorBox, Skeleton } from '../../components/common/ui';
import { SlipBar } from '../../components/store/Slip';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { DISH_TYPE_LABEL, type RecipeIngredient } from '@/models/recipe';
import type { ID } from '@/models/common';

const ROLE = { MAIN: 'Chính', SIDE: 'Phụ', SEASONING: 'Gia vị' } as const;

function IngredientRow({ i, checked, onToggle }: { i: RecipeIngredient; checked: boolean; onToggle: () => void }) {
  const p = i.state === 'OUT_OF_STOCK' ? i.substitute : i.product;
  const disabled = i.state === 'NOT_SOLD' || (i.state === 'OUT_OF_STOCK' && !i.substitute);
  return (
    <li className={cn('flex items-start gap-3 py-2.5', disabled && 'opacity-70')}>
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--accent)]" checked={checked} disabled={disabled} onChange={onToggle} aria-label={`Mua ${i.displayName}`} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {i.displayName} <span className="font-normal text-ink-2">· {i.displayText}/người · cần {i.totalQty.toLocaleString('vi-VN')} {i.baseUnit}</span>
        </p>
        <p className="text-sm">
          {i.state === 'NOT_SOLD' && <span className="text-amber-800">Cửa hàng không bán — mua ở quầy thịt cá</span>}
          {i.state === 'OUT_OF_STOCK' && (i.substitute ? <span className="text-amber-800">Tạm hết · thay bằng {i.substitute.name}</span> : <span className="text-red-700">Tạm hết</span>)}
          {p && i.state !== 'NOT_SOLD' && (
            <span className="text-ink-2">
              {i.state !== 'OUT_OF_STOCK' && <>Mua {i.packsNeeded} {p.sellUnit} · {p.packLabel} · {money((p.flashSale?.salePrice ?? p.price) * i.packsNeeded)}</>}
              {i.isPantry && ' · thường có sẵn ở nhà'}
            </span>
          )}
        </p>
      </div>
      <Badge tone="neutral">{ROLE[i.role]}{i.isOptional ? ' · tùy chọn' : ''}</Badge>
    </li>
  );
}

export default function RecipeDetailPage() {
  const { slug = '' } = useParams();
  const [servings, setServings] = useState<number | undefined>();
  const q = useRecipe(slug, servings);
  const add = useAddIngredients();
  const toast = useToast();
  const btn = useRef<HTMLButtonElement>(null);
  const [checked, setChecked] = useState<Set<ID>>(new Set());
  const [tab, setTab] = useState<'ing' | 'steps'>('ing');
  const r = q.data;
  useEffect(() => {
    if (r) setChecked(new Set(r.ingredients.filter((i) => i.defaultChecked).map((i) => i.id)));
  }, [r]);
  const total = useMemo(
    () =>
      r?.ingredients
        .filter((i) => checked.has(i.id))
        .reduce((a, i) => {
          const p = i.state === 'OUT_OF_STOCK' ? i.substitute : i.product;
          return a + (p ? (p.flashSale?.salePrice ?? p.price) * i.packsNeeded : 0);
        }, 0) ?? 0,
    [r, checked],
  );
  if (q.isLoading && !r) return <Skeleton className="mt-6 h-96" />;
  if (q.error || !r) return <div className="pt-6"><ErrorBox error={q.error ?? new Error('Không tìm thấy công thức')} /></div>;
  const n = servings ?? r.servings;
  const buy = (_el?: Element | null) => {
    const count = add(r, checked);
    toast.ok(count ? `Đã thêm ${count} nguyên liệu cho ${n} người vào giỏ` : 'Chưa chọn nguyên liệu nào');
  };
  const toggle = (id: ID) => setChecked((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });

  const ingredients = (
    <div className="rounded-md bg-white p-5 ring-1 ring-rule">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Nguyên liệu</h2>
        <div className="flex items-center gap-2" role="group" aria-label="Số người ăn">
          <button type="button" className="grid size-11 place-items-center rounded-xl ring-1 ring-rule hover:bg-rule disabled:opacity-40" onClick={() => setServings(Math.max(1, n - 1))} disabled={n <= 1} aria-label="Bớt 1 người"><Minus className="size-4" aria-hidden /></button>
          <output className="min-w-20 text-center font-semibold tabular" aria-live="polite">{n} người</output>
          <button type="button" className="grid size-11 place-items-center rounded-xl ring-1 ring-rule hover:bg-rule disabled:opacity-40" onClick={() => setServings(Math.min(10, n + 1))} disabled={n >= 10} aria-label="Thêm 1 người"><Plus className="size-4" aria-hidden /></button>
        </div>
      </div>
      <ul className={cn('mt-2 divide-y divide-rule', q.isFetching && 'opacity-60')}>
        {r.ingredients.map((i) => <IngredientRow key={i.id} i={i} checked={checked.has(i.id)} onToggle={() => toggle(i.id)} />)}
      </ul>
      <Button ref={btn} variant="hot" size="lg" block className="mt-4 hidden md:flex" onClick={() => buy(btn.current)} disabled={!checked.size}>
        Mua nguyên liệu cho {n} người · {money(total)}
      </Button>
      <p className="mt-2 text-xs text-ink-2">Số gói = làm tròn lên (lượng/người × số người ÷ quy cách gói). Gợi ý tham khảo, không phải lời khuyên dinh dưỡng.</p>
    </div>
  );
  const steps = (
    <div className="rounded-md bg-white p-5 ring-1 ring-rule">
      <h2 className="text-xl font-bold">Cách làm</h2>
      <p className="mt-1 text-sm text-ink-2">{r.steps.length} bước · khoảng {r.cookMinutes} phút</p>
      <ol className="mt-4 space-y-5">
        {r.steps.map((raw, i) => {
          const s = typeof raw === 'string' ? { text: raw } : raw;
          return (
            <li key={i} className="grid gap-3 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)]">
              {s.imageUrl ? (
                <figure className="relative overflow-hidden rounded-md bg-day">
                  <img src={s.imageUrl} alt={`Bước ${i + 1}`} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover transition duration-300 hover:scale-105" />
                  <span className="absolute left-2 top-2 grid size-8 place-items-center rounded-full bg-accent font-bold text-white shadow">{i + 1}</span>
                  {s.imageCredit && (
                    <figcaption className="absolute inset-x-0 bottom-0 truncate bg-black/45 px-2 py-0.5 text-[10px] text-white/90">
                      <a href={s.imageCredit.source} target="_blank" rel="noopener noreferrer">Ảnh: {s.imageCredit.artist} · {s.imageCredit.license}</a>
                    </figcaption>
                  )}
                </figure>
              ) : (
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent font-bold text-white">{i + 1}</span>
              )}
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-semibold text-accent">
                  Bước {i + 1}
                  {s.minutes ? <span className="inline-flex items-center gap-1 rounded-full bg-day px-2 py-0.5 text-xs text-ink-2"><Timer className="size-3" aria-hidden /> {s.minutes >= 60 ? `${Math.round(s.minutes / 60)} giờ` : `${s.minutes} phút`}</span> : null}
                </p>
                <p className="mt-1 leading-relaxed">{s.text}</p>
                {s.tip && <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">💡 {s.tip}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {r.sourceNote && <p className="mt-4 text-xs text-ink-2">{r.sourceNote}</p>}
    </div>
  );

  return (
    <div className="pt-4">
      <Breadcrumb items={[{ to: '/', label: 'Trang chủ' }, { to: '/hom-nay-an-gi', label: 'Hôm nay ăn gì' }, { label: r.name }]} />
      <header className="mt-3 grid overflow-hidden rounded-md bg-white ring-1 ring-rule md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="aspect-[4/3] bg-day md:aspect-auto md:h-80" style={{ background: `${r.tone}33` }}>
          {r.imageUrl && <img src={r.imageUrl} alt={r.name} className="size-full object-cover" />}
        </div>
        <div className="flex flex-col gap-3 p-4 md:p-6">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="neutral">{DISH_TYPE_LABEL[r.dishType]}</Badge>
            {r.isVegetarian && <Badge tone="ok"><Leaf className="size-3" aria-hidden /> Chay</Badge>}
            {r.fullBuy ? <Badge tone="ok">Mua đủ ở cửa hàng</Badge> : <Badge tone="warn">Cần mua thêm: {r.missingNotSold.join(', ')}</Badge>}
          </div>
          <h1 className="mt-2 font-heading text-3xl font-extrabold md:text-4xl">{r.name}</h1>
          <p className="mt-2 max-w-2xl text-lg text-ink-2">{r.description}</p>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-md bg-day p-3"><dt className="text-ink-2">Thời gian</dt><dd className="font-bold"><Timer className="mr-1 inline size-4" aria-hidden />{r.cookMinutes}′</dd></div>
          <div className="rounded-md bg-day p-3"><dt className="text-ink-2">Độ khó</dt><dd className="font-bold">{r.difficulty}</dd></div>
          <div className="rounded-md bg-day p-3"><dt className="text-ink-2">Vùng</dt><dd className="font-bold">{r.region}</dd></div>
        </dl>
        </div>
      </header>

      {/* điện thoại: 2 tab */}
      <div className="mt-6 grid grid-cols-2 gap-2 md:hidden" role="tablist" aria-label="Nội dung công thức">
        {(['ing', 'steps'] as const).map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('h-11 rounded-xl font-semibold ring-1', tab === t ? 'bg-accent text-white ring-accent' : 'bg-white ring-rule')}>
            {t === 'ing' ? 'Nguyên liệu' : 'Cách làm'}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-6 md:mt-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className={cn('md:sticky md:top-32 md:self-start', tab !== 'ing' && 'hidden md:block')}>{ingredients}</div>
        <div className={cn(tab !== 'steps' && 'hidden md:block')}>{steps}</div>
      </div>
      <div className="fixed inset-x-0 bottom-[var(--tabbar-h)] z-40 border-t border-rule bg-white/95 px-3 py-2 backdrop-blur md:hidden">
        <Button variant="hot" block onClick={(e) => buy(e.currentTarget)} disabled={!checked.size}>
          Mua nguyên liệu cho {n} người · {money(total)}
        </Button>
      </div>
      <div className="h-16 md:hidden" aria-hidden />
      <div className="hidden md:block"><SlipBar /></div>
    </div>
  );
}
