import { http } from './http';
import type { Page } from '@/models/common';
import type { Category, FlashSaleSession, Product, ProductQuery, Review, StorefrontToday } from '@/models/catalog';

/** SERVICE — Catalog công khai (không cần token). Hợp đồng: mục 7.4, 18.11, 26.3 */
export const catalogService = {
  categories: () => http.get<Category[]>('/api/v1/categories'),
  products: (q: ProductQuery) => http.get<Page<Product>>('/api/v1/products', { query: { ...q } }),
  product: (slug: string) => http.get<Product>(`/api/v1/products/${encodeURIComponent(slug)}`),
  related: (slug: string) => http.get<Product[]>(`/api/v1/products/${encodeURIComponent(slug)}/related`),
  reviews: (slug: string, page = 1) =>
    http.get<Page<Review>>(`/api/v1/products/${encodeURIComponent(slug)}/reviews`, { query: { page, pageSize: 10 } }),
  today: () => http.get<StorefrontToday>('/api/v1/storefront/today'),
  flashSaleCurrent: () => http.get<FlashSaleSession[]>('/api/v1/flash-sales/current'),
  searchSuggest: (q: string) => http.get<{ products: Product[]; recipes: { slug: string; name: string }[] }>('/api/v1/search/suggest', { query: { q } }),
};
