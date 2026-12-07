/** Mock bài viết — nội dung tĩnh từ DA/data/seed/articles.json (không sửa trong admin) */
import articles from '../data/articles.json';
import { db, fail } from '../db';
import { paginate, route } from '../router';
import { toProduct } from '../logic/present';
import { toSummary } from '../logic/recipes';
import type { ArticleCategory, ArticleSummary } from '@/models/article';

interface SeedArticle extends ArticleSummary {
  bodyMd: string;
  productKeys: string[];
  recipeSlugs: string[];
  status: string;
}
const ALL = (articles as SeedArticle[]).filter((a) => a.status === 'PUBLISHED').sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
const summary = ({ slug, title, category, excerpt, coverUrl, publishedAt }: SeedArticle): ArticleSummary => ({ slug, title, category, excerpt, coverUrl, publishedAt });

route('GET', '/api/v1/content/articles', ({ query }) => {
  const cat = query.category as ArticleCategory | undefined;
  const list = cat ? ALL.filter((a) => a.category === cat) : ALL;
  return paginate(list.map(summary), Number(query.page) || 1, Number(query.pageSize) || 12);
});

route('GET', '/api/v1/content/articles/:slug', ({ params }) => {
  const a = ALL.find((x) => x.slug === params.slug) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy bài viết');
  const s = db();
  return {
    ...summary(a),
    bodyMd: a.bodyMd,
    products: a.productKeys.map((k) => s.products.find((p) => p.key === k && p.status === 'ACTIVE')).filter((p) => !!p).map((p) => toProduct(p)),
    recipes: a.recipeSlugs.map((k) => s.recipes.find((r) => r.slug === k && r.status === 'PUBLISHED')).filter((r) => !!r).map(toSummary),
  };
});
