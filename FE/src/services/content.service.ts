import { http } from './http';
import type { ContactForm, ContentPage, FaqItem, StoreInfo } from '@/models/content';

/** SERVICE — Nội dung công khai: trang chính sách, FAQ, thông tin liên hệ (chương 22) */
export const contentService = {
  page: (slug: string) => http.get<ContentPage>(`/api/v1/content/pages/${slug}`),
  faq: () => http.get<FaqItem[]>('/api/v1/content/faq'),
  store: () => http.get<StoreInfo>('/api/v1/content/store'),
  contact: (body: ContactForm) => http.post<{ trackingCode: string }>('/api/v1/contact-messages', body),
  /** Sự kiện phân tích ẩn danh — chỉ gửi khi khách đã đồng ý (mục 30.2) */
  track: (eventName: string, payload: { productId?: number; value?: number; sessionId: string }) =>
    http.post<void>('/api/v1/analytics/events', { eventName, ...payload }),
};
