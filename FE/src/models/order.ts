import { z } from 'zod';
import type { ID, ISODate, Money } from './common';
import type { DeliveryType } from './delivery';
import { isValidPhone, normalizePhone } from '@/lib/phone';

/* ------------------------------------------------------------------ trạng thái (mục 5.2, 18.10) */
export type OrderStatus =
  | 'PENDING_CONFIRMATION'
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'SHIPPING'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DELIVERY_FAILED'
  | 'RETURN_REQUESTED'
  | 'RETURN_APPROVED'
  | 'RETURN_REJECTED';

export type PaymentMethod = 'COD' | 'MOCKPAY' | 'VIETQR';
export type PaymentStatus =
  | 'UNPAID'
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'NEEDS_REVIEW'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';
export type OrderChannel = 'WEB' | 'GUEST' | 'PHONE';
export type OutOfStockOption = 'REPLACE' | 'CALL' | 'REMOVE';

/** Nhãn khách thấy — gộp theo bảng 18.10 */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: 'Chờ xác nhận',
  PENDING_PAYMENT: 'Chờ thanh toán',
  CONFIRMED: 'Đã xác nhận',
  PREPARING: 'Đang chuẩn bị hàng',
  READY_FOR_PICKUP: 'Chờ nhận tại cửa hàng',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  DELIVERY_FAILED: 'Giao thất bại',
  RETURN_REQUESTED: 'Đã yêu cầu trả hàng',
  RETURN_APPROVED: 'Trả hàng được duyệt',
  RETURN_REJECTED: 'Trả hàng bị từ chối',
};

/** Nhóm màu badge (luôn kèm chữ, không chỉ dùng màu — mục 6.3) */
export const ORDER_STATUS_TONE: Record<OrderStatus, 'neutral' | 'info' | 'warn' | 'ok' | 'bad'> = {
  PENDING_CONFIRMATION: 'warn',
  PENDING_PAYMENT: 'warn',
  CONFIRMED: 'info',
  PREPARING: 'info',
  READY_FOR_PICKUP: 'info',
  SHIPPING: 'info',
  DELIVERED: 'ok',
  COMPLETED: 'ok',
  CANCELLED: 'bad',
  DELIVERY_FAILED: 'bad',
  RETURN_REQUESTED: 'warn',
  RETURN_APPROVED: 'neutral',
  RETURN_REJECTED: 'neutral',
};

/** State machine đề xuất (mục 5.2). BE là nơi kiểm tra cuối cùng; FE dùng để ẩn/hiện nút. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_CONFIRMATION: ['CONFIRMED', 'CANCELLED'],
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['SHIPPING', 'READY_FOR_PICKUP', 'CANCELLED'],
  READY_FOR_PICKUP: ['COMPLETED', 'CANCELLED'],
  SHIPPING: ['DELIVERED', 'DELIVERY_FAILED'],
  DELIVERED: ['COMPLETED', 'RETURN_REQUESTED'],
  COMPLETED: ['RETURN_REQUESTED'],
  CANCELLED: [],
  DELIVERY_FAILED: ['SHIPPING', 'CANCELLED'],
  RETURN_REQUESTED: ['RETURN_APPROVED', 'RETURN_REJECTED'],
  RETURN_APPROVED: [],
  RETURN_REJECTED: [],
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  COD: 'Thanh toán khi nhận hàng (COD)',
  MOCKPAY: 'MockPay (cổng giả lập)',
  VIETQR: 'Chuyển khoản VietQR',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  UNPAID: 'Chưa thanh toán',
  PENDING: 'Đang chờ thanh toán',
  PAID: 'Đã thanh toán',
  FAILED: 'Thanh toán thất bại',
  CANCELLED: 'Đã hủy thanh toán',
  EXPIRED: 'Hết hạn thanh toán',
  NEEDS_REVIEW: 'Cần đối soát',
  REFUNDED: 'Đã hoàn tiền',
  PARTIALLY_REFUNDED: 'Hoàn tiền một phần',
};

export const OUT_OF_STOCK_LABEL: Record<OutOfStockOption, { title: string; hint: string }> = {
  REPLACE: { title: 'Thay sản phẩm tương đương', hint: 'Cùng quầy, giá không quá giá cũ + 10%' },
  CALL: { title: 'Gọi cho tôi trước', hint: 'Chờ bạn xác nhận tối đa 30 phút' },
  REMOVE: { title: 'Bỏ món đó', hint: 'Trừ tiền món khỏi đơn' },
};

export const CHANNEL_LABEL: Record<OrderChannel, string> = { WEB: 'Web', GUEST: 'Khách vãng lai', PHONE: 'Điện thoại' };

/* ------------------------------------------------------------------ dữ liệu đơn */
export interface OrderItem {
  productId: ID;
  name: string;
  packLabel: string;
  sellUnit: string;
  qty: number;
  regularPrice: Money;
  unitPrice: Money;
  isFlashSale: boolean;
  lineTotal: Money;
  vatRate: number;
  vatAmount: Money;
  tone?: string;
  slug?: string;
  replacedBy?: string | null;
}

export interface TimelineEntry {
  status: OrderStatus;
  at: ISODate;
  note?: string | null;
  by?: string | null;
}

export interface Order {
  id: ID;
  code: string;
  status: OrderStatus;
  channel: OrderChannel;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string | null;
  items: OrderItem[];
  subtotal: Money;
  shippingFee: Money;
  vatAmount: Money;
  total: Money;
  receiverName: string;
  phoneMasked: string;
  address: string;
  deliveryType: DeliveryType;
  deliveryLabel: string; // "17–18h · Hôm nay 18/10"
  outOfStockOption: OutOfStockOption;
  note?: string;
  createdAt: ISODate;
  deliveredAt?: ISODate | null;
  timeline: TimelineEntry[];
  cancelReason?: string | null;
  /** Quyền thao tác do BE tính sẵn — FE chỉ hiển thị */
  actions: {
    canCancel: boolean;
    canConfirmReceived: boolean;
    canReturn: boolean;
    canReview: boolean;
    canAddItems: boolean;
    canPay: boolean;
    canReorder: boolean;
  };
  receiptNo?: string | null;
  returnRequest?: ReturnRequest | null;
  reviewedProductIds?: ID[];
}

export type OrderSummary = Pick<
  Order,
  'id' | 'code' | 'status' | 'total' | 'createdAt' | 'paymentMethod' | 'paymentStatus' | 'deliveryLabel'
> & { itemCount: number; firstItems: string[] };

export interface OrderPreviewLine extends OrderItem {
  warning?: string | null;
}

export interface OrderPreview {
  lines: OrderPreviewLine[];
  subtotal: Money;
  shippingFee: Money;
  vatAmount: Money;
  total: Money;
  freeShipRemaining: Money;
  warnings: string[];
  /** true nếu giá/khung giờ thay đổi so với lần preview trước → bắt khách xác nhận lại (A1, A2) */
  requiresReconfirm: boolean;
}

export interface ReturnRequest {
  id: ID;
  orderCode: string;
  reason: ReturnReason;
  description: string;
  resolution: 'REPLACE' | 'REFUND';
  photos: string[];
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED';
  createdAt: ISODate;
  decidedAt?: ISODate | null;
  decisionNote?: string | null;
}

export type ReturnReason = 'DAMAGED' | 'WILTED' | 'MISSING' | 'WRONG_ITEM' | 'OTHER';
export const RETURN_REASON_LABEL: Record<ReturnReason, string> = {
  DAMAGED: 'Dập, hỏng',
  WILTED: 'Héo, không tươi',
  MISSING: 'Thiếu hàng',
  WRONG_ITEM: 'Sai hàng',
  OTHER: 'Lý do khác',
};

/* ------------------------------------------------------------------ form checkout (validate FE; BE validate lại) */
export const checkoutSchema = z
  .object({
    receiverName: z.string().trim().min(2, 'Nhập tên người nhận').max(80, 'Tối đa 80 ký tự'),
    phone: z
      .string()
      .trim()
      .refine((v) => isValidPhone(normalizePhone(v)), 'Số điện thoại chưa đúng (10 số, bắt đầu bằng 03/05/07/08/09)'),
    provinceCode: z.string().min(1, 'Chọn tỉnh/thành'),
    wardCode: z.string().min(1, 'Chọn phường/xã'),
    street: z.string().trim().max(160, 'Tối đa 160 ký tự'),
    deliveryType: z.enum(['SLOT', 'PICKUP', 'EXPRESS']),
    slotId: z.string().optional(),
    pickupTime: z.string().optional(),
    outOfStockOption: z.enum(['REPLACE', 'CALL', 'REMOVE']),
    note: z.string().max(200, 'Tối đa 200 ký tự').optional(),
    paymentMethod: z.enum(['COD', 'MOCKPAY', 'VIETQR']),
    saveAddress: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.deliveryType !== 'PICKUP' && v.street.length < 4)
      ctx.addIssue({ code: 'custom', path: ['street'], message: 'Nhập số nhà, tên đường' });
    if (v.deliveryType === 'SLOT' && !v.slotId)
      ctx.addIssue({ code: 'custom', path: ['slotId'], message: 'Chọn khung giờ giao' });
    if (v.deliveryType === 'PICKUP' && !v.pickupTime)
      ctx.addIssue({ code: 'custom', path: ['pickupTime'], message: 'Chọn giờ nhận hàng' });
  });

export type CheckoutForm = z.infer<typeof checkoutSchema>;

export interface CreateOrderRequest extends Omit<CheckoutForm, 'saveAddress'> {
  items: { productId: ID; qty: number }[];
  saveAddress?: boolean;
}

export interface CreateOrderResult {
  order: Order;
  /** Có khi thanh toán MockPay: FE chuyển sang /mockpay/{paymentRef} */
  paymentRef?: string | null;
  /** Có khi VietQR: dữ liệu dựng mã QR */
  vietQr?: VietQrInfo | null;
  /** Token xem đơn cho khách vãng lai (tra cứu không cần nhập lại SĐT) */
  guestToken?: string | null;
}

export interface VietQrInfo {
  bankBin: string;
  accountNo: string;
  accountName: string;
  amount: Money;
  content: string;
  qrPayload: string;
}

export const returnSchema = z.object({
  reason: z.enum(['DAMAGED', 'WILTED', 'MISSING', 'WRONG_ITEM', 'OTHER']),
  description: z.string().trim().min(5, 'Mô tả ngắn tình trạng hàng').max(500),
  resolution: z.enum(['REPLACE', 'REFUND']),
  photos: z.array(z.string()).min(1, 'Bắt buộc ít nhất 1 ảnh').max(3, 'Tối đa 3 ảnh'),
});
export type ReturnForm = z.infer<typeof returnSchema>;

export const reviewSchema = z.object({
  productId: z.number(),
  rating: z.number().int().min(1, 'Chọn số sao').max(5),
  content: z.string().trim().min(5, 'Viết ít nhất 5 ký tự').max(500),
});
export type ReviewForm = z.infer<typeof reviewSchema>;

export const lookupSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^DH\d{4,}$/, 'Mã đơn có dạng DH0001'),
  phone: z
    .string()
    .trim()
    .refine((v) => isValidPhone(normalizePhone(v)), 'Số điện thoại chưa đúng'),
});
export type LookupForm = z.infer<typeof lookupSchema>;
