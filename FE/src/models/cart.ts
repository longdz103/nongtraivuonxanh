import type { ID, Money } from './common';
import type { Product } from './catalog';

/** Dòng giỏ lưu ở trình duyệt (khách vãng lai) hoặc server (đã đăng nhập). Chỉ giữ id + số lượng. */
export interface CartItemInput {
  productId: ID;
  qty: number;
}

/** Dòng giỏ đã được server xác minh lại giá/tồn (FR-05). */
export interface CartLine {
  productId: ID;
  product: Product;
  qty: number;
  unitPrice: Money;
  regularPrice: Money;
  isFlashSale: boolean;
  flashEndsAt?: string | null;
  lineTotal: Money;
  maxQty: number;
  warning?: string | null;
}

export interface CartView {
  lines: CartLine[];
  itemCount: number;
  subtotal: Money;
  freeShipThreshold: Money;
  freeShipRemaining: Money;
  shippingFeeEstimate: Money;
  warnings: string[];
}

export const MAX_QTY_PER_LINE = 20;
