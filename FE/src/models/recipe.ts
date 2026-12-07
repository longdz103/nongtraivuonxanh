import type { ID, Money, Tone } from './common';
import type { Product } from './catalog';

export type DishType = 'canh' | 'xao' | 'kho' | 'luoc' | 'goi' | 'lau' | 'khac';
export type IngredientRole = 'MAIN' | 'SIDE' | 'SEASONING';

export const DISH_TYPE_LABEL: Record<DishType, string> = {
  canh: 'Canh',
  xao: 'Xào',
  kho: 'Kho',
  luoc: 'Luộc',
  goi: 'Gỏi, salad',
  lau: 'Lẩu',
  khac: 'Món khác',
};

/** Trạng thái một dòng nguyên liệu (mục 25.4) — do BE tính */
export type IngredientState = 'AVAILABLE' | 'OUT_OF_STOCK' | 'NOT_SOLD' | 'PANTRY';

export interface RecipeIngredient {
  id: ID;
  productId: ID | null;
  displayName: string;
  qtyPerServing: number;
  baseUnit: string;
  displayText: string;
  role: IngredientRole;
  isOptional: boolean;
  isPantry: boolean;
  /** Tính theo số người đang chọn */
  totalQty: number;
  packsNeeded: number;
  state: IngredientState;
  defaultChecked: boolean;
  product?: Product | null;
  substitute?: Product | null;
}

export interface RecipeSummary {
  id: ID;
  slug: string;
  name: string;
  description: string;
  dishType: DishType;
  isVegetarian: boolean;
  cookMinutes: number;
  difficulty: string;
  defaultServings: number;
  tags: string[];
  tone: Tone;
  imageUrl?: string | null;
  soldRatio: number;
  fullBuy: boolean;
  missingNotSold: string[];
}

export interface Recipe extends RecipeSummary {
  region: string;
  steps: RecipeStep[];
  servings: number;
  ingredients: RecipeIngredient[];
  estimatedCost: Money;
  sourceNote?: string;
}

export interface RecipeQuery {
  q?: string;
  dishType?: DishType;
  vegetarian?: boolean;
  quick?: boolean; // ≤ 20 phút
  fullBuyOnly?: boolean; // chỉ món mua đủ ở cửa hàng
  productId?: ID;
  tag?: string;
}

export interface RecipeSuggestion {
  recipe: RecipeSummary;
  score: number;
  /** Với gợi ý theo giỏ: nguyên liệu còn thiếu mà cửa hàng có bán */
  missing: { productId: ID; name: string }[];
  reason?: string | null;
}

export interface CartSuggestion {
  dishCount: number;
  suggestions: RecipeSuggestion[];
}

export interface AiAskResult {
  criteria: {
    servings?: number;
    budget_vnd?: number;
    exclude?: string[];
    dish_types?: string[];
    max_minutes?: number;
  };
  menus: { title: string; recipes: RecipeSuggestion[]; estimatedCost: Money }[];
  usedLlm: boolean;
  fallback: boolean;
  notice?: string | null;
}

export type { Product };

/** Một bước nấu: bản cũ là chuỗi; bản mới có ảnh minh hoạ, số phút, mẹo */
export type RecipeStep =
  | string
  | {
      text: string;
      minutes?: number | null;
      tip?: string | null;
      action?: string | null;
      imageUrl?: string | null;
      imageCredit?: { artist: string; license: string; source: string } | null;
    };

export const stepText = (s: RecipeStep) => (typeof s === 'string' ? s : s.text);
