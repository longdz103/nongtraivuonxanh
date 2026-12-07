import { http } from './http';
import type { Page } from '@/models/common';
import type {
  CreateOrderRequest,
  CreateOrderResult,
  Order,
  OrderPreview,
  OrderSummary,
  ReturnForm,
  ReturnRequest,
  ReviewForm,
} from '@/models/order';
import type { Receipt } from '@/models/content';

/** SERVICE — Checkout và đơn hàng (mục 7.4, 18.9–18.12, 18.14) */
export const orderService = {
  /** Server tính lại giá (kể cả flash sale), phí giao, thuế, tồn, khung giờ — không tin tổng tiền client */
  preview: (body: Partial<CreateOrderRequest>) => http.post<OrderPreview>('/api/v1/orders/preview', body),
  /** Idempotency-Key bắt buộc: bấm 2 lần hoặc trình duyệt gửi lại vẫn chỉ ra 1 đơn */
  create: (body: CreateOrderRequest, idempotencyKey: string) =>
    http.post<CreateOrderResult>('/api/v1/orders', body, { idempotencyKey }),
  myOrders: (page = 1, status?: string) =>
    http.get<Page<OrderSummary>>('/api/v1/me/orders', { query: { page, pageSize: 10, status } }),
  myOrder: (code: string) => http.get<Order>(`/api/v1/me/orders/${code}`),
  /** Khách vãng lai: mã đơn + SĐT, giới hạn 10 lần/giờ/IP; chỉ trả SĐT/địa chỉ đã che */
  lookup: (code: string, phone: string) => http.post<Order>('/api/v1/orders/lookup', { code, phone }),
  byGuestToken: (code: string, token: string) =>
    http.get<Order>(`/api/v1/orders/${code}`, { query: { token } }),
  cancel: (code: string, reason: string, guest?: { phone?: string; token?: string }) =>
    http.post<Order>(`/api/v1/orders/${code}/cancel`, { reason, ...guest }),
  confirmReceived: (code: string, guest?: { phone?: string; token?: string }) =>
    http.post<Order>(`/api/v1/orders/${code}/received`, { ...guest }),
  requestReturn: (code: string, body: ReturnForm) => http.post<ReturnRequest>(`/api/v1/orders/${code}/returns`, body),
  review: (code: string, body: ReviewForm) => http.post<{ ok: true }>(`/api/v1/orders/${code}/reviews`, body),
  addItems: (code: string, items: { productId: number; qty: number }[]) =>
    http.post<Order>(`/api/v1/orders/${code}/add-items`, { items }),
  reorder: (code: string) => http.post<{ added: number; skipped: string[] }>(`/api/v1/orders/${code}/reorder`),
  receipt: (code: string, auth?: { phone?: string; token?: string }) =>
    http.get<Receipt>(`/api/v1/orders/${code}/receipt`, { query: auth }),
  myReturns: () => http.get<ReturnRequest[]>('/api/v1/me/returns'),
};
