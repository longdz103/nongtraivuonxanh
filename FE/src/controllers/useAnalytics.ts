/**
 * CONTROLLER — theo dõi hành vi tối thiểu (30.2): view_product, add_to_cart, begin_checkout, place_order.
 * Chỉ ghi khi khách ĐÃ đồng ý cookie phân tích; không chứa PII; session_id ẩn danh.
 */
import { contentService } from '@/services/content.service';
import { KEYS, storage } from '@/lib/storage';
import { newIdempotencyKey } from '@/lib/id';

export type Consent = 'granted' | 'denied' | null;
export const getConsent = () => storage.get<Consent>(KEYS.cookieConsent, null);
export const setConsent = (c: Exclude<Consent, null>) => storage.set(KEYS.cookieConsent, c);

let sessionId: string | null = null;
export function track(eventName: 'view_product' | 'add_to_cart' | 'begin_checkout' | 'place_order' | 'payment_success', payload: { productId?: number; value?: number } = {}) {
  if (getConsent() !== 'granted') return;
  sessionId ??= newIdempotencyKey();
  contentService.track(eventName, { ...payload, sessionId }).catch(() => {});
}
