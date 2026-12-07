/** BÀI VIẾT: danh sách (lọc theo mục ?muc=, phân trang) và chi tiết (nội dung + sản phẩm, công thức liên quan) */
import { Link, useParams, useSearchParams } from 'react-router';
import { CalendarDays, Newspaper } from 'lucide-react';
import { useArticle, useArticles } from '@/controllers/useArticles';
import { ARTICLE_CATEGORY_LABEL, type ArticleCategory, type ArticleDetail, type ArticleSummary } from '@/models/article';
import type { Product } from '@/models/catalog';
import type { RecipeSummary } from '@/models/recipe';
import { date } from '@/lib/format';
import { cn } from '@/lib/cn';
import { EmptyState, ErrorBox, Pagination, Skeleton } from '../../components/common/ui';
import { Breadcrumb, Markdown } from '../../components/common/misc';
import { ProductCard } from '../../components/store/product';
import { RecipeCard } from '../../components/store/bits';

const CATS = Object.keys(ARTICLE_CATEGORY_LABEL) as ArticleCategory[];
const PAGE_SIZE = 9;

export function ArticleCard({ a, large }: { a: ArticleSummary; large?: boolean }) {
  return (
    <article data-tilt className="group flex h-full flex-col overflow-hidden rounded-lg bg-white ring-1 ring-rule transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:ring-accent">
      <Link to={`/bai-viet/${a.slug}`} className="block aspect-[16/9] overflow-hidden bg-day" tabIndex={-1} aria-hidden>
        {a.coverUrl ? (
          <img src={a.coverUrl} alt="" loading="lazy" decoding="async" className="size-full object-cover transition duration-300 group-hover:scale-105" />
        ) : (
          <span className="grid size-full place-items-center text-accent"><Newspaper className="size-10" /></span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">{ARTICLE_CATEGORY_LABEL[a.category]}</p>
        <h3 className={cn('font-bold leading-snug group-hover:text-accent', large ? 'text-xl' : 'text-lg')}>
          <Link to={`/bai-viet/${a.slug}`}>{a.title}</Link>
        </h3>
        <p className="line-clamp-3 text-sm text-ink-2">{a.excerpt}</p>
        <p className="mt-auto flex items-center gap-1.5 pt-1 text-xs text-ink-2">
          <CalendarDays className="size-3.5" aria-hidden /> {date(a.publishedAt)}
        </p>
      </div>
    </article>
  );
}

export function ArticlesPage() {
  const [params, setParams] = useSearchParams();
  const muc = (CATS as string[]).includes(params.get('muc') ?? '') ? (params.get('muc') as ArticleCategory) : undefined;
  const page = Math.max(1, Number(params.get('trang')) || 1);
  const q = useArticles({ category: muc, page, pageSize: PAGE_SIZE });
  const choose = (c?: ArticleCategory) => {
    const p = new URLSearchParams();
    if (c) p.set('muc', c);
    setParams(p);
  };
  return (
    <div className="py-4">
      <Breadcrumb items={[{ to: '/', label: 'Trang chủ' }, { label: 'Bài viết' }]} />
      <header className="mt-3 rounded-lg bg-white p-5 ring-1 ring-rule">
        <h1 className="text-2xl font-bold">Bài viết</h1>
        <p className="mt-1 text-ink-2">Ăn gì cho khoẻ, chọn rau củ thế nào cho tươi, nấu gì theo mùa — kinh nghiệm bếp nhà từ Vườn Xanh.</p>
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto" role="group" aria-label="Lọc theo mục">
          {[undefined, ...CATS].map((c) => (
            <button
              key={c ?? 'all'}
              type="button"
              aria-pressed={muc === c}
              onClick={() => choose(c)}
              className={cn(
                'h-9 shrink-0 rounded-full px-4 text-sm font-semibold ring-1 transition',
                muc === c ? 'bg-accent text-white ring-accent' : 'bg-white text-ink ring-rule hover:ring-accent',
              )}
            >
              {c ? ARTICLE_CATEGORY_LABEL[c] : 'Tất cả'}
            </button>
          ))}
        </div>
      </header>
      <section aria-live="polite" className="mt-4">
        {q.error ? (
          <ErrorBox error={q.error} onRetry={() => q.refetch()} />
        ) : q.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-72" />)}</div>
        ) : !q.data?.items.length ? (
          <EmptyState title="Chưa có bài viết trong mục này" />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {q.data.items.map((a) => <ArticleCard key={a.slug} a={a} />)}
            </div>
            <div className="mt-6">
              <Pagination
                page={q.data.page}
                pageSize={q.data.pageSize}
                total={q.data.total}
                onChange={(p) => {
                  const next = new URLSearchParams(params);
                  next.set('trang', String(p));
                  setParams(next);
                }}
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
}

const isFullProduct = (p: ArticleDetail['products'][number]): p is Product => 'price' in p;
const isFullRecipe = (r: ArticleDetail['recipes'][number]): r is RecipeSummary => 'cookMinutes' in r;

export function ArticleDetailPage() {
  const { slug = '' } = useParams();
  const q = useArticle(slug);
  const more = useArticles({ category: q.data?.category, pageSize: 4 });
  if (q.isLoading) return <div className="mx-auto max-w-3xl py-6"><Skeleton className="h-96" /></div>;
  if (q.error || !q.data)
    return (
      <div className="py-10">
        <EmptyState title="Không tìm thấy bài viết" action={<Link to="/bai-viet" className="font-semibold text-accent underline">Xem các bài viết khác</Link>} />
      </div>
    );
  const a = q.data;
  const products = a.products.filter(isFullProduct);
  const recipes = a.recipes.filter(isFullRecipe);
  const related = (more.data?.items ?? []).filter((x) => x.slug !== a.slug).slice(0, 3);
  return (
    <div className="py-4">
      <Breadcrumb items={[{ to: '/', label: 'Trang chủ' }, { to: '/bai-viet', label: 'Bài viết' }, { label: a.title }]} />
      <article className="mx-auto mt-3 max-w-3xl overflow-hidden rounded-lg bg-white ring-1 ring-rule">
        {a.coverUrl && <img src={a.coverUrl} alt="" className="aspect-[16/9] w-full object-cover" />}
        <div className="p-5 sm:p-8">
          <Link to={`/bai-viet?muc=${a.category}`} className="text-xs font-semibold uppercase tracking-wide text-accent hover:underline">
            {ARTICLE_CATEGORY_LABEL[a.category]}
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">{a.title}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-2"><CalendarDays className="size-4" aria-hidden /> {date(a.publishedAt)} · Vườn Xanh</p>
          <p className="mt-4 text-lg text-ink-2">{a.excerpt}</p>
          <div className="mt-6"><Markdown source={a.bodyMd} /></div>
        </div>
      </article>

      {products.length > 0 && (
        <section aria-label="Sản phẩm trong bài" className="mx-auto mt-6 max-w-5xl">
          <h2 className="mb-3 text-xl font-bold">Sản phẩm trong bài</h2>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}
      {recipes.length > 0 && (
        <section aria-label="Món nên thử" className="mx-auto mt-6 max-w-5xl">
          <h2 className="mb-3 text-xl font-bold">Món nên thử</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{recipes.map((r) => <RecipeCard key={r.id} r={r} />)}</div>
        </section>
      )}
      {related.length > 0 && (
        <section aria-label="Bài viết cùng mục" className="mx-auto mt-8 max-w-5xl">
          <h2 className="mb-3 text-xl font-bold">Đọc thêm</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{related.map((x) => <ArticleCard key={x.slug} a={x} />)}</div>
        </section>
      )}
    </div>
  );
}
