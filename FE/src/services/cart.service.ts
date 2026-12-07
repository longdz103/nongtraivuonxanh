import { http } from './http';
import type { CartItemInput, CartView } from '@/models/cart';
import type { ID } from '@/models/common';

/**
 * SERVICE — Giỏ hàng.
 *  - Khách vãng lai: giỏ lưu ở trình duyệt; gọi POST /cart/quote để server xác minh giá/tồn.
 *  - Đã đăng nhập: giỏ lưu ở server (/cart/items); khi đăng nhập gộp giỏ trình duyệt bằng /cart/merge.
 */
export const cartService = {
  quote: (items: CartItemInput[]) => http.post<CartView>('/api/v1/cart/quote', { items }),
  get: () => http.get<CartView>('/api/v1/cart/items'),
  add: (productId: ID, qty: number) => http.post<CartView>('/api/v1/cart/items', { productId, qty }),
  update: (productId: ID, qty: number) => http.patch<CartView>(`/api/v1/cart/items/${productId}`, { qty }),
  remove: (productId: ID) => http.del<CartView>(`/api/v1/cart/items/${productId}`),
  clear: () => http.del<CartView>('/api/v1/cart/items'),
  merge: (items: CartItemInput[]) => http.post<CartView>('/api/v1/cart/merge', { items }),
};
