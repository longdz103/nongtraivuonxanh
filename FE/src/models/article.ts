/** Bài viết — khớp BE GET /api/v1/content/articles(/{slug}) */
import type { ISODate } from './common';
import type { Product } from './catalog';
import type { RecipeSummary } from './recipe';

export type ArticleCategory = 'dinh-duong' | 'meo-chon-bao-quan' | 'an-theo-mua';
export const ARTICLE_CATEGORY_LABEL: Record<ArticleCategory, string> = {
  'dinh-duong': 'Dinh dưỡng',
  'meo-chon-bao-quan': 'Mẹo chọn & bảo quản',
  'an-theo-mua': 'Ăn theo mùa',
};

export interface ArticleSummary {
  slug: string;
  title: string;
  category: ArticleCategory;
  excerpt: string;
  coverUrl: string | null;
  publishedAt: ISODate;
}

export interface ArticleDetail extends ArticleSummary {
  bodyMd: string;
  /** mock trả Product đầy đủ; BE (catalog chưa hiện thực) trả {id, slug, name, imageUrl} */
  products: (Product | Pick<Product, 'id' | 'slug' | 'name' | 'imageUrl'>)[];
  recipes: (RecipeSummary | Pick<RecipeSummary, 'id' | 'slug' | 'name' | 'imageUrl'>)[];
}

export interface ArticleQuery {
  category?: ArticleCategory;
  page?: number;
  pageSize?: number;
}
