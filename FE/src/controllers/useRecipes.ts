/** CONTROLLER — công thức, gợi ý món, "Thêm đủ nguyên liệu" (chương 25) */
import { useMutation, useQuery } from '@tanstack/react-query';
import { recipeService } from '@/services/recipe.service';
import { useCart } from './useCart';
import type { Recipe, RecipeQuery } from '@/models/recipe';
import type { ID } from '@/models/common';

export const useRecipeList = (q: RecipeQuery) => useQuery({ queryKey: ['recipes', q], queryFn: () => recipeService.list(q) });
export const useRecipe = (slug: string, servings?: number) =>
  useQuery({ queryKey: ['recipe', slug, servings], queryFn: () => recipeService.detail(slug, servings), enabled: Boolean(slug), placeholderData: (p) => p });
export const useRecipesForProduct = (productId?: ID) =>
  useQuery({ queryKey: ['recipes-for', productId], queryFn: () => recipeService.forProduct(productId!), enabled: Boolean(productId) });

export function useCartSuggestions() {
  const { items } = useCart();
  return useQuery({
    queryKey: ['cart-suggest', items.map((i) => i.productId).sort().join(',')],
    queryFn: () => recipeService.forCart(items),
    enabled: items.length > 0,
    staleTime: 5 * 60_000, // cache 5 phút như BE (25.5)
  });
}

export const useAskAi = () => useMutation({ mutationFn: (q: string) => recipeService.ask(q) });

/** Chỉ thêm dòng có sản phẩm, còn hàng và được chọn; nguyên liệu không bán không vào giỏ (TC-REC-02) */
export function useAddIngredients() {
  const { addMany } = useCart();
  return (recipe: Recipe, checked: Set<ID>) => {
    const lines = recipe.ingredients
      .filter((i) => checked.has(i.id))
      .map((i) => {
        const p = i.state === 'OUT_OF_STOCK' ? i.substitute : i.product;
        return p ? { productId: p.id, qty: i.packsNeeded } : null;
      })
      .filter(Boolean) as { productId: ID; qty: number }[];
    addMany(lines);
    recipeService.trackAdd(recipe.id, recipe.servings).catch(() => {});
    return lines.length;
  };
}
