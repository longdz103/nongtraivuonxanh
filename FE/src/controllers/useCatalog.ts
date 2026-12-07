/** CONTROLLER — catalog: gom các truy vấn công khai, view chỉ nhận dữ liệu đã sẵn sàng */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { catalogService } from '@/services/catalog.service';
import type { Category, ProductQuery } from '@/models/catalog';

export const useCategories = () =>
  useQuery({ queryKey: ['categories'], queryFn: catalogService.categories, staleTime: 10 * 60_000 });

export const useProducts = (q: ProductQuery, enabled = true) =>
  useQuery({ queryKey: ['products', q], queryFn: () => catalogService.products(q), placeholderData: keepPreviousData, enabled });

export const useProduct = (slug: string) =>
  useQuery({ queryKey: ['product', slug], queryFn: () => catalogService.product(slug), enabled: Boolean(slug) });

export const useRelated = (slug: string) =>
  useQuery({ queryKey: ['related', slug], queryFn: () => catalogService.related(slug), enabled: Boolean(slug) });

export const useReviews = (slug: string, page = 1) =>
  useQuery({ queryKey: ['reviews', slug, page], queryFn: () => catalogService.reviews(slug, page), enabled: Boolean(slug) });

/** Dải "hôm nay" + flash sale: cache ngắn (API cache 30 giây) */
export const useToday = () => useQuery({ queryKey: ['today'], queryFn: catalogService.today, staleTime: 30_000, refetchInterval: 60_000 });
export const useFlashSales = () =>
  useQuery({ queryKey: ['flash'], queryFn: catalogService.flashSaleCurrent, staleTime: 30_000, refetchInterval: 30_000 });

export const useSearchSuggest = (q: string) =>
  useQuery({ queryKey: ['suggest', q], queryFn: () => catalogService.searchSuggest(q), enabled: q.trim().length >= 2, staleTime: 60_000 });

/** Tìm ngành hàng/quầy theo slug trong cây danh mục */
export function findCategory(tree: Category[] | undefined, slug?: string) {
  if (!tree || !slug) return { node: undefined, parent: undefined };
  for (const root of tree) {
    if (root.slug === slug) return { node: root, parent: undefined };
    const child = root.children?.find((c) => c.slug === slug);
    if (child) return { node: child, parent: root };
  }
  return { node: undefined, parent: undefined };
}
