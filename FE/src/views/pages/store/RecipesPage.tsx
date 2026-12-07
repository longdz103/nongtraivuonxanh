/** CÔNG THỨC — bộ lọc loại món, món chay, dưới 20 phút, chỉ món mua đủ ở cửa hàng (25.1); hiển thị trong trang "Hôm nay ăn gì" */
import { useSearchParams, Link, Navigate } from 'react-router';
import { useRecipeList } from '@/controllers/useRecipes';
import { RecipeCard } from '../../components/store/bits';
import { EmptyState, ErrorBox, Skeleton } from '../../components/common/ui';
import { cn } from '@/lib/cn';
import { DISH_TYPE_LABEL, type DishType } from '@/models/recipe';

/** Bộ lọc + lưới công thức — dùng trong trang "Hôm nay ăn gì" */
export function RecipeBrowser() {
  const [p, setP] = useSearchParams();
  const flag = (k: string) => p.get(k) === 'true';
  const q = useRecipeList({
    dishType: (p.get('loai') as DishType) || undefined,
    vegetarian: flag('chay') || undefined,
    quick: flag('nhanh') || undefined,
    fullBuyOnly: flag('mua-du') || undefined,
    q: p.get('q') || undefined,
  });
  const toggle = (k: string) =>
    setP((cur) => {
      const n = new URLSearchParams(cur);
      if (n.get(k) === 'true') n.delete(k);
      else n.set(k, 'true');
      return n;
    });
  const chip = (on: boolean) => cn('inline-flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-semibold ring-1 transition', on ? 'bg-accent text-white ring-accent' : 'bg-white ring-rule hover:ring-accent');
  return (
    <section id="cong-thuc" aria-labelledby="cong-thuc-title" className="scroll-mt-32">
      <h2 id="cong-thuc-title" className="text-xl font-bold">Tất cả công thức</h2>
      <p className="mt-1 text-sm text-ink-2">Mỗi món có từng bước kèm ảnh hướng dẫn. Chỉnh số người rồi bấm “Mua nguyên liệu” để thêm đủ vào giỏ.</p>
      <div className="no-scrollbar sticky z-20 -mx-3 mt-3 flex gap-2 overflow-x-auto border-b border-rule bg-white/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4 md:mx-0 md:rounded-md md:border md:px-3" style={{ top: 'var(--header-h)' }} role="group" aria-label="Lọc công thức">
        <button type="button" className={chip(flag('mua-du'))} aria-pressed={flag('mua-du')} onClick={() => toggle('mua-du')}>Chỉ món mua đủ ở cửa hàng</button>
        <button type="button" className={chip(flag('chay'))} aria-pressed={flag('chay')} onClick={() => toggle('chay')}>Món chay</button>
        <button type="button" className={chip(flag('nhanh'))} aria-pressed={flag('nhanh')} onClick={() => toggle('nhanh')}>Dưới 20 phút</button>
        {(Object.keys(DISH_TYPE_LABEL) as DishType[]).map((d) => (
          <button key={d} type="button" className={chip(p.get('loai') === d)} aria-pressed={p.get('loai') === d} onClick={() => setP((cur) => { const n = new URLSearchParams(cur); if (n.get('loai') === d) n.delete('loai'); else n.set('loai', d); return n; })}>
            {DISH_TYPE_LABEL[d]}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {q.data && <p className="mb-2 text-sm text-ink-2">{q.data.length} món</p>}
        {q.isLoading && <div className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-64" />)}</div>}
        {q.error && <ErrorBox error={q.error} onRetry={() => q.refetch()} />}
        {q.data && !q.data.length && <EmptyState title="Không có món phù hợp" action={<Link to="/hom-nay-an-gi#cong-thuc" className="font-semibold underline">Bỏ bộ lọc</Link>} />}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4">
          {q.data?.map((r) => <RecipeCard key={r.id} r={r} />)}
        </div>
      </div>
    </section>
  );
}

/** /cong-thuc cũ → gộp vào "Hôm nay ăn gì" (giữ link cũ không hỏng) */
export default function RecipesPage() {
  const [p] = useSearchParams();
  return <Navigate to={`/hom-nay-an-gi${p.toString() ? `?${p}` : ''}#cong-thuc`} replace />;
}
