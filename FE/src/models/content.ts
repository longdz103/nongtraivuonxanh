import { z } from 'zod';
import type { ID, ISODate, Money } from './common';
import type { PaymentMethod, PaymentStatus } from './order';

export interface ContentPage {
  slug: string;
  title: string;
  markdown: string;
  updatedAt: ISODate;
  status: 'DRAFT' | 'PUBLISHED';
}

export interface FaqItem {
  id: ID;
  question: string;
  answer: string;
}

/** Thông tin liên hệ / cấu hình cửa hàng công khai (khối liên hệ 18.12) */
export interface StoreInfo {
  storeName: string;
  brand: [string, string];
  hotline: string;
  zaloUrl: string;
  messengerUrl: string;
  email: string;
  address: string;
  supportHours: string;
  map: { lat: number; lng: number };
}

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Nhập họ tên').max(80),
  contact: z.string().trim().min(5, 'Nhập email hoặc số điện thoại').max(120),
  orderCode: z.string().trim().max(20).optional(),
  kind: z.enum(['QUESTION', 'COMPLAINT']),
  message: z.string().trim().min(10, 'Nội dung ít nhất 10 ký tự').max(1000),
});
export type ContactForm = z.infer<typeof contactSchema>;

/* ------------------------------------------------ phiếu bán hàng (mục 18.14) */
export interface ReceiptLine {
  name: string;
  packLabel: string;
  qty: number;
  unitPrice: Money;
  regularPrice: Money;
  isFlashSale: boolean;
  lineTotal: Money;
  replacedNote?: string | null;
}

export interface Receipt {
  id: ID;
  receiptNo: string; // PBH-YYYYMMDD-NNNN
  orderCode: string;
  version: number;
  status: 'ISSUED' | 'VOIDED';
  issuedAt: ISODate;
  store: { name: string; hotline: string; zalo: string; address: string };
  receiverName: string;
  phoneMasked: string;
  address: string;
  lines: ReceiptLine[];
  subtotal: Money;
  shippingFee: Money;
  vatAmount: Money;
  grandTotal: Money;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  lookupUrl: string;
  printCount: number;
  voidReason?: string | null;
}

/* ------------------------------------------------ thanh toán MockPay (chương 24) */
export interface MockPaySession {
  paymentRef: string;
  orderCode: string;
  amount: Money;
  currency: 'VND';
  status: PaymentStatus;
  expiresAt: ISODate;
  webhookLog: { at: ISODate; scenario: string; httpStatus: number; result: string }[];
}

export type MockPayScenario = 'SUCCESS' | 'FAIL' | 'CANCEL' | 'LATE' | 'DUPLICATE' | 'WRONG_AMOUNT' | 'BAD_SIGNATURE';
