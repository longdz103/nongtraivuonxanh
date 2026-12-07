/** CONTROLLER — bài viết */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { articleService } from '@/services/article.service';
import type { ArticleQuery } from '@/models/article';

export const useArticles = (q: ArticleQuery = {}) =>
  useQuery({ queryKey: ['articles', q], queryFn: () => articleService.list(q), placeholderData: keepPreviousData, staleTime: 10 * 60_000 });

export const useArticle = (slug: string) =>
  useQuery({ queryKey: ['article', slug], queryFn: () => articleService.detail(slug), staleTime: 10 * 60_000, retry: false });
