import { http } from './http';
import type { DeliveryOptions, Province } from '@/models/delivery';

/** SERVICE — Khu vực giao 2 cấp, kiểu giao, khung giờ còn chỗ (mục 18.9) */
export const deliveryService = {
  areas: () => http.get<Province[]>('/api/v1/delivery/areas'),
  options: (wardCode?: string, subtotal?: number) =>
    http.get<DeliveryOptions>('/api/v1/delivery/options', { query: { wardCode, subtotal } }),
};
