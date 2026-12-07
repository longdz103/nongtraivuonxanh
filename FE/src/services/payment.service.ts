import { http } from './http';
import type { MockPayScenario, MockPaySession } from '@/models/content';
import type { CreateOrderResult } from '@/models/order';

/**
 * SERVICE — Thanh toán mô phỏng (chương 24).
 * Trang /mockpay/{ref} chỉ hiển thị; trạng thái thật luôn lấy từ webhook ký HMAC phía BE.
 */
export const paymentService = {
  /** Tạo lần thanh toán mới cho đơn còn hạn (sau khi thất bại/hết hạn) */
  create: (orderCode: string, method: 'MOCKPAY' | 'VIETQR') =>
    http.post<CreateOrderResult>('/api/v1/payments', { orderCode, method }),
  session: (paymentRef: string) => http.get<MockPaySession>(`/api/v1/mockpay/${paymentRef}`),
  /** Nút trên trang MockPay → nhà cung cấp giả lập gửi webhook về BE theo kịch bản */
  simulate: (paymentRef: string, scenario: MockPayScenario) =>
    http.post<MockPaySession>(`/api/v1/mockpay/${paymentRef}/simulate`, { scenario }),
};
