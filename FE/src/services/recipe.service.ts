import { http } from './http';
import type { CartItemInput } from '@/models/cart';
import type { ID } from '@/models/common';
import type { AiAskResult, CartSuggestion, Recipe, RecipeQuery, RecipeSuggestion, RecipeSummary } from '@/models/recipe';

/** SERVICE — Công thức & gợi ý món (chương 25). Gemini chỉ được gọi từ BE qua /ai/suggest. */
export const recipeService = {
  list: (q: RecipeQuery) => http.get<RecipeSummary[]>('/api/v1/recipes', { query: { ...q } }),
  detail: (slug: string, servings?: number) =>
    http.get<Recipe>(`/api/v1/recipes/${encodeURIComponent(slug)}`, { query: { servings } }),
  forProduct: (productId: ID) => http.get<RecipeSuggestion[]>('/api/v1/recipes/suggest', { query: { productId } }),
  forCart: (items: CartItemInput[]) => http.post<CartSuggestion>('/api/v1/recipes/suggest-for-cart', { items }),
  ask: (question: string) => http.post<AiAskResult>('/api/v1/ai/suggest', { question }),
  /** Ghi nhận khách bấm "Thêm đủ nguyên liệu" (KPI chương 25/30) */
  trackAdd: (recipeId: ID, servings: number) => http.post<void>('/api/v1/recipes/track-add', { recipeId, servings }),
};
