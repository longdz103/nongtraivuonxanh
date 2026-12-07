import { http } from './http';
import type { Page } from '@/models/common';
import type { ArticleDetail, ArticleQuery, ArticleSummary } from '@/models/article';

/** SERVICE — Bài viết công khai */
export const articleService = {
  list: (q: ArticleQuery = {}) => http.get<Page<ArticleSummary>>('/api/v1/content/articles', { query: { ...q } }),
  detail: (slug: string) => http.get<ArticleDetail>(`/api/v1/content/articles/${slug}`),
};
