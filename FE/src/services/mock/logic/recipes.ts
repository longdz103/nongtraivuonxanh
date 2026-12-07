/**
 * Gợi ý món theo QUY TẮC (mục 25.5) — lõi không cần AI.
 * score = 0,45·sold_ratio + 0,25·cart_ratio + 0,15·near_expiry + 0,15·full_buy − 1·penalty
 */
import { db } from '../db';
import { balance, isNearExpiry } from './inventory';
import { linePrice } from './pricing';
import { toProduct } from './present';
import type { TRecipe } from '../types';
import type { Recipe, RecipeIngredient, RecipeSuggestion, RecipeSummary } from '@/models/recipe';

function sellable(pid: number | null) {
  if (!pid) return null;
  const p = db().products.find((x) => x.id === pid);
  return p && p.status === 'ACTIVE' ? p : null;
}

/** Nguyên liệu "bắt buộc" = không optional, không pantry */
const required = (r: TRecipe) => r.ingredients.filter((i) => !i.isOptional && !i.isPantry);

export function recipeStats(r: TRecipe, cartIds: Set<number> = new Set()) {
  const req = required(r);
  // sold_ratio: không tính MAIN không bán (thịt, cá)
  const base = req.filter((i) => !(i.role === 'MAIN' && !i.productId));
  const buyable = base.filter((i) => sellable(i.productId));
  const soldRatio = base.length ? buyable.length / base.length : 0;
  const inCart = buyable.filter((i) => cartIds.has(i.productId!));
  const cartRatio = buyable.length ? inCart.length / buyable.length : 0;
  const fullBuy = req.every((i) => sellable(i.productId));
  const penalty = req.some((i) => i.role === 'MAIN' && sellable(i.productId) && balance(i.productId!).available <= 0) ? 1 : 0;
  const nearExpiry = req.some((i) => i.productId && isNearExpiry(i.productId)) ? 1 : 0;
  const score = 0.45 * soldRatio + 0.25 * cartRatio + 0.15 * nearExpiry + 0.15 * (fullBuy ? 1 : 0) - penalty;
  const missingNotSold = req.filter((i) => !i.productId).map((i) => i.displayName);
  const missing = buyable.filter((i) => !cartIds.has(i.productId!)).map((i) => ({ productId: i.productId!, name: i.displayName }));
  return { soldRatio, cartRatio, fullBuy, penalty, nearExpiry, score, missingNotSold, missing };
}

export function toSummary(r: TRecipe): RecipeSummary {
  const st = recipeStats(r);
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    dishType: r.dishType,
    isVegetarian: r.isVegetarian,
    cookMinutes: r.cookMinutes,
    difficulty: r.difficulty,
    defaultServings: r.defaultServings,
    tags: r.tags,
    tone: r.tone,
    imageUrl: r.imageUrl ?? null,
    soldRatio: Math.round(st.soldRatio * 100) / 100,
    fullBuy: st.fullBuy,
    missingNotSold: st.missingNotSold,
  };
}

/** Công thức có sold_ratio < 0,7 tự ẩn khỏi gợi ý (FR-22, TC-REC-05) */
export function visibleRecipes() {
  return db().recipes.filter((r) => r.status === 'PUBLISHED' && recipeStats(r).soldRatio >= 0.7);
}

/** số_gói = ceil(qty_per_serving × số_người ÷ quy cách đổi về đơn vị cơ sở) — mục 25.3 */
export function recipeDetail(r: TRecipe, servings: number): Recipe {
  const s = db();
  let cost = 0;
  const ings: RecipeIngredient[] = r.ingredients.map((i) => {
    const p = sellable(i.productId);
    const totalQty = Math.round(i.qtyPerServing * servings * 100) / 100;
    const packs = p ? Math.max(1, Math.ceil(totalQty / p.basePerPack - 1e-9)) : 0;
    let state: RecipeIngredient['state'] = 'NOT_SOLD';
    let substitute = null;
    if (p) {
      const avail = balance(p.id).available;
      state = avail >= packs ? 'AVAILABLE' : 'OUT_OF_STOCK';
      if (state === 'OUT_OF_STOCK') {
        const subId = i.substituteProductIds.find((sid) => sellable(sid) && balance(sid).available >= 1);
        const sp = subId ? s.products.find((x) => x.id === subId) : null;
        substitute = sp ? toProduct(sp) : null;
      }
    }
    if (i.isPantry && p) state = state === 'AVAILABLE' ? 'PANTRY' : state;
    const checked = Boolean(p) && !i.isPantry && state === 'AVAILABLE';
    if (checked && p) cost += linePrice(p, packs).unitPrice * packs;
    return {
      id: i.id,
      productId: i.productId,
      displayName: i.displayName,
      qtyPerServing: i.qtyPerServing,
      baseUnit: i.baseUnit,
      displayText: i.displayText,
      role: i.role,
      isOptional: i.isOptional,
      isPantry: i.isPantry,
      totalQty,
      packsNeeded: packs,
      state,
      defaultChecked: checked,
      product: p ? toProduct(p) : null,
      substitute,
    };
  });
  return { ...toSummary(r), region: r.region, steps: r.steps, servings, ingredients: ings, estimatedCost: cost, sourceNote: r.sourceNote };
}

export function suggestForProduct(productId: number): RecipeSuggestion[] {
  return visibleRecipes()
    .filter((r) => r.ingredients.some((i) => i.productId === productId))
    .map((r) => ({ r, st: recipeStats(r) }))
    .sort((a, b) => b.st.score - a.st.score)
    .slice(0, 5)
    .map(({ r, st }) => ({ recipe: toSummary(r), score: Math.round(st.score * 100) / 100, missing: [], reason: st.fullBuy ? null : `Cần mua thêm: ${st.missingNotSold.join(', ')}` }));
}

export function suggestForCart(productIds: number[]) {
  const ids = new Set(productIds);
  if (!ids.size) return { dishCount: 0, suggestions: [] };
  const scored = visibleRecipes()
    .map((r) => ({ r, st: recipeStats(r, ids) }))
    .filter((x) => x.st.cartRatio > 0)
    .sort((a, b) => b.st.score - a.st.score || a.st.missing.length - b.st.missing.length);
  return {
    dishCount: scored.filter((x) => x.st.missing.length <= 2).length,
    suggestions: scored.slice(0, 4).map(({ r, st }) => ({
      recipe: toSummary(r),
      score: Math.round(st.score * 100) / 100,
      missing: st.missing,
      reason: st.missing.length ? `Chỉ thiếu ${st.missing.map((m) => m.name.toLowerCase()).join(', ')}` : 'Giỏ đã đủ nguyên liệu',
    })),
  };
}

/* ------------------------------------------------------------- "Hôm nay ăn gì" — bộ phân tích quy tắc */
const PHONE_RE = /(\+?84|0)[\s.]?\d{2,3}[\s.]?\d{3}[\s.]?\d{3,4}/g;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/g;

/** Lọc PII trước khi (BE) gửi Gemini — TC-AI-05 */
export function scrubPii(q: string) {
  return q.replace(PHONE_RE, '[đã ẩn]').replace(EMAIL_RE, '[đã ẩn]').slice(0, 300);
}

export function parseQuestion(q: string) {
  const t = q.toLowerCase();
  const servings = Number(t.match(/(\d+)\s*(người|ng|suất)/)?.[1] ?? 0) || undefined;
  let budget: number | undefined;
  const m = t.match(/(\d+[.,]?\d*)\s*(k|nghìn|ngàn|trăm|tr|triệu)/);
  if (m) {
    const n = Number(m[1].replace(',', '.'));
    budget = /tr|triệu/.test(m[2]) ? n * 1_000_000 : m[2] === 'trăm' ? n * 100_000 : n * 1000;
  }
  const dishTypes = ['canh', 'xào', 'kho', 'luộc', 'gỏi', 'lẩu'].filter((d) => t.includes(d)).map((d) => d.normalize('NFD').replace(/[̀-ͯ]/g, '').replace('đ', 'd'));
  const exclude: string[] = [];
  if (/không cay|kiêng cay|trẻ con|trẻ em|em bé/.test(t)) exclude.push('cay');
  const veg = /chay|không thịt|ăn kiêng thịt/.test(t);
  const kids = /trẻ con|trẻ em|bé|con nhỏ/.test(t);
  const maxMinutes = /nhanh|vội|gấp|dưới 20 phút|20 phút/.test(t) ? 20 : Number(t.match(/(\d+)\s*phút/)?.[1] ?? 0) || undefined;
  const cold = /lạnh|mưa|rét/.test(t);
  const hot = /nóng|oi|hè/.test(t);
  return { servings, budget_vnd: budget, exclude, dish_types: dishTypes, max_minutes: maxMinutes, veg, kids, cold, hot };
}

export function menusFor(criteria: ReturnType<typeof parseQuestion>) {
  const servings = criteria.servings ?? 2;
  let pool = visibleRecipes().filter((r) => recipeStats(r).fullBuy || !criteria.veg);
  if (criteria.veg) pool = pool.filter((r) => r.isVegetarian);
  if (criteria.max_minutes) pool = pool.filter((r) => r.cookMinutes <= criteria.max_minutes!);
  if (criteria.exclude.includes('cay')) pool = pool.filter((r) => !r.ingredients.some((i) => /ớt/i.test(i.displayName) && !i.isOptional));
  if (criteria.dish_types.length) {
    const want = pool.filter((r) => criteria.dish_types.some((d) => r.dishType.startsWith(d.slice(0, 3))));
    if (want.length) pool = [...want, ...pool.filter((r) => !want.includes(r))];
  }
  const weight = (r: TRecipe) =>
    recipeStats(r).score + (criteria.kids && r.tags.includes('trẻ em') ? 0.3 : 0) + (criteria.cold && (r.dishType === 'canh' || r.dishType === 'lau') ? 0.2 : 0) + (criteria.hot && r.dishType === 'goi' ? 0.2 : 0);
  pool.sort((a, b) => weight(b) - weight(a));
  const canh = pool.filter((r) => r.dishType === 'canh' || r.dishType === 'lau');
  const man = pool.filter((r) => r.dishType !== 'canh' && r.dishType !== 'lau');
  const menus = [];
  for (let k = 0; k < 3; k++) {
    const pick = [man[k * 2], man[k * 2 + 1], canh[k]].filter(Boolean) as TRecipe[];
    if (!pick.length) continue;
    let cost = pick.reduce((a, r) => a + recipeDetail(r, servings).estimatedCost, 0);
    let chosen = pick;
    if (criteria.budget_vnd && cost > criteria.budget_vnd) {
      chosen = pick.slice(0, 2);
      cost = chosen.reduce((a, r) => a + recipeDetail(r, servings).estimatedCost, 0);
    }
    menus.push({
      title: `Thực đơn ${k + 1} · ${servings} người`,
      estimatedCost: cost,
      recipes: chosen.map((r) => ({ recipe: toSummary(r), score: Math.round(recipeStats(r).score * 100) / 100, missing: [], reason: r.description })),
    });
  }
  return { servings, menus };
}
