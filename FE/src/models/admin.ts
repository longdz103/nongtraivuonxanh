/**
 * MODEL — back-office (mục 18.15, chương 19–21, 30). Chỉ vai trò nội bộ mới gọi các API này.
 */
import { z } from 'zod';
import type { ID, ISODate, Money, PageQuery } from './common';
import type { FlashSlot, ProductStatus, StockStatus } from './catalog';
import type { OrderChannel, OrderStatus, PaymentMethod, PaymentStatus, ReturnRequest } from './order';
import type { DeliveryType } from './delivery';
import { PASSWORD_RE, USERNAME_RE, type Role } from './user';
import { isValidPhone, normalizePhone } from '@/lib/phone';

/* ----------------------------------------------------------- quyền theo vai trò (menu 26.12) */
export type AdminSection =
  | 'dashboard'
  | 'orders'
  | 'delivery'
  | 'catalog'
  | 'inventory'
  | 'finance'
  | 'flash-sales'
  | 'recipes'
  | 'customers'
  | 'reports'
  | 'system';

export const SECTION_ROLES: Record<AdminSection, Role[]> = {
  dashboard: ['admin', 'sales', 'warehouse'],
  orders: ['admin', 'sales', 'warehouse'],
  delivery: ['admin'],
  catalog: ['admin'],
  inventory: ['admin', 'warehouse'],
  finance: ['admin', 'sales'], // sales chỉ xác nhận VietQR
  'flash-sales': ['admin'],
  recipes: ['admin'],
  customers: ['admin', 'sales'],
  reports: ['admin'],
  system: ['admin'],
};

/* ----------------------------------------------------------- dashboard */
export interface DashboardSummary {
  range: { from: ISODate; to: ISODate };
  revenue: Money;
  orders: number;
  aov: Money;
  cancelRate: number;
  grossMargin: number;
  shrinkageRate: number;
  revenueByDay: { date: string; revenue: Money; grossProfit: Money; orders: number }[];
  alerts: DashboardAlert[];
  runningFlashSale?: { id: ID; name: string; endsAt: ISODate; items: { name: string; sold: number; quota: number }[] } | null;
  taxThreshold: { cumulative: Money; threshold: Money; ratio: number };
  supplierDebt: Money;
}

export interface DashboardAlert {
  kind:
    | 'LOW_STOCK'
    | 'NEAR_EXPIRY'
    | 'SLOT_FULL'
    | 'COD_UNSETTLED'
    | 'RECONCILE'
    | 'AI_FALLBACK'
    | 'FAKE_COD'
    | 'TAX_THRESHOLD'
    | 'PENDING_APPROVAL';
  level: 'info' | 'warn' | 'danger';
  title: string;
  detail: string;
  link?: string;
}

/* ----------------------------------------------------------- đơn hàng */
export interface AdminOrderQuery extends PageQuery {
  q?: string;
  status?: OrderStatus | '';
  channel?: OrderChannel | '';
  deliveryType?: DeliveryType | '';
  paymentMethod?: PaymentMethod | '';
  from?: string;
  to?: string;
}

export interface AdminOrderRow {
  id: ID;
  code: string;
  createdAt: ISODate;
  receiverName: string;
  phoneMasked: string;
  status: OrderStatus;
  channel: OrderChannel;
  deliveryType: DeliveryType;
  deliveryLabel: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  total: Money;
  itemCount: number;
  isFirstOrderOfPhone: boolean;
}

export interface StatusChangeRequest {
  to: OrderStatus;
  reason?: string;
}

export interface AdminReturnRow extends ReturnRequest {
  orderTotal: Money;
  customerName: string;
}

/* ----------------------------------------------------------- phiếu bán hàng */
export interface ReceiptRow {
  id: ID;
  receiptNo: string;
  orderCode: string;
  version: number;
  status: 'ISSUED' | 'VOIDED';
  issuedAt: ISODate;
  issuedBy: string;
  grandTotal: Money;
  printCount: number;
  lastPrintedAt?: ISODate | null;
  voidReason?: string | null;
}

/* ----------------------------------------------------------- giao hàng */
export interface DeliveryConfig {
  slots: { code: string; label: string; startHour: number; endHour: number; capacity: number }[];
  cutoffHour: number;
  slotFee: Money;
  freeThreshold: Money;
  expressFee: Money;
  expressEnabled: boolean;
  pickupHoldHours: number;
  areas: { code: string; name: string; wards: { code: string; name: string; served: boolean; express: boolean }[] }[];
}

export interface SlotLoad {
  date: string;
  code: string;
  label: string;
  capacity: number;
  booked: number;
}

/* ----------------------------------------------------------- sản phẩm & danh mục */
export interface AdminProductRow {
  id: ID;
  sku: string;
  name: string;
  slug: string;
  categoryName: string;
  supplierName: string;
  packLabel: string;
  price: Money;
  avgCost: Money;
  available: number;
  stockStatus: StockStatus;
  status: ProductStatus;
  tone: string;
}

export const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Nhập tên sản phẩm').max(120),
  sku: z.string().trim().min(3, 'Nhập SKU').max(30),
  shortDescription: z.string().trim().max(160),
  categoryId: z.number({ error: 'Chọn quầy' }).int().positive('Chọn quầy'),
  supplierId: z.number({ error: 'Chọn nhà cung cấp' }).int().positive('Chọn nhà cung cấp'),
  packSize: z.number({ error: 'Nhập quy cách' }).positive('Quy cách > 0'),
  packUnit: z.string().min(1, 'Chọn đơn vị'),
  sellUnit: z.string().min(1, 'Chọn đơn vị bán'),
  price: z.number({ error: 'Nhập giá' }).int('Giá là số nguyên (đồng)').positive('Giá > 0'),
  origin: z.string().trim().min(2, 'Nhập xuất xứ'),
  importer: z.string().trim().optional(),
  shelfLifeText: z.string().trim().min(3, 'Nhập hạn dùng / số ngày nên dùng'),
  storage: z.string().trim().min(3, 'Nhập hướng dẫn bảo quản'),
  certifications: z.string().optional(),
  taxCategory: z.string().min(1),
  tone: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Mã màu #RRGGBB'),
  reorderPoint: z.number().int().min(0),
  status: z.enum(['DRAFT', 'ACTIVE', 'HIDDEN', 'DISCONTINUED']),
});
export type ProductFormValues = z.infer<typeof productFormSchema>;

export interface Supplier {
  id: ID;
  code: string;
  name: string;
  address: string;
  isImporter: boolean;
  leadTimeDays: number;
  phone: string;
  status: 'ACTIVE' | 'INACTIVE';
  debt?: Money;
}

/* ----------------------------------------------------------- kho (chương 19) */
export type StockMovementType =
  | 'NHAP_MUA'
  | 'XUAT_BAN'
  | 'TRA_HANG_NHAP_LAI'
  | 'TRA_NCC'
  | 'HUY_HONG'
  | 'KIEM_KE_TANG'
  | 'KIEM_KE_GIAM';

export const MOVEMENT_LABEL: Record<StockMovementType, string> = {
  NHAP_MUA: 'Nhập mua',
  XUAT_BAN: 'Xuất bán',
  TRA_HANG_NHAP_LAI: 'Trả hàng nhập lại',
  TRA_NCC: 'Trả nhà cung cấp',
  HUY_HONG: 'Hủy hàng hỏng',
  KIEM_KE_TANG: 'Kiểm kê tăng',
  KIEM_KE_GIAM: 'Kiểm kê giảm',
};

export interface InventoryBalance {
  productId: ID;
  sku: string;
  name: string;
  categoryName: string;
  packLabel: string;
  onHand: number;
  reserved: number;
  damaged: number;
  available: number;
  avgCost: Money;
  stockValue: Money;
  reorderPoint: number;
  daysOfCover: number | null;
  nearestExpiry?: string | null;
  nearExpiryQty: number;
}

export interface LedgerRow {
  id: ID;
  createdAt: ISODate;
  type: StockMovementType;
  refLabel: string;
  batchCode?: string | null;
  qtyIn: number;
  qtyOut: number;
  balanceAfter: number;
  unitCost?: Money | null;
  createdBy: string;
  note?: string;
}

export interface Batch {
  id: ID;
  productId: ID;
  productName: string;
  batchCode: string;
  receivedAt: ISODate;
  expiryDate: string;
  qtyReceived: number;
  qtyRemaining: number;
  unitCost: Money;
  daysLeft: number;
}

export type ApprovalStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'RECEIVED' | 'REJECTED' | 'CANCELLED';

export interface GoodsReceipt {
  id: ID;
  code: string;
  supplierId: ID;
  supplierName: string;
  status: ApprovalStatus;
  createdAt: ISODate;
  createdBy: string;
  approvedBy?: string | null;
  items: { productId: ID; productName: string; batchCode: string; qty: number; unitCost: Money; expiryDate: string }[];
  totalAmount: Money;
  paidAmount: Money;
}

export const goodsReceiptSchema = z.object({
  supplierId: z.number({ error: 'Chọn nhà cung cấp' }).int().positive('Chọn nhà cung cấp'),
  payNow: z.boolean(),
  items: z
    .array(
      z.object({
        productId: z.number({ error: 'Chọn sản phẩm' }).int().positive('Chọn sản phẩm'),
        batchCode: z.string().trim().min(2, 'Nhập mã lô'),
        qty: z.number({ error: 'Nhập số lượng' }).int('Số lượng phải là số nguyên (BR-INV-08)').positive('> 0'),
        unitCost: z.number({ error: 'Nhập giá nhập' }).int('Số nguyên').positive('> 0'),
        expiryDate: z.string().min(8, 'Nhập hạn dùng'),
      }),
    )
    .min(1, 'Thêm ít nhất 1 dòng'),
});
export type GoodsReceiptForm = z.infer<typeof goodsReceiptSchema>;

export interface Disposal {
  id: ID;
  code: string;
  productId: ID;
  productName: string;
  batchCode: string;
  qty: number;
  value: Money;
  reason: string;
  photo?: string | null;
  status: ApprovalStatus;
  createdAt: ISODate;
  createdBy: string;
  approvedBy?: string | null;
}

export const disposalSchema = z.object({
  productId: z.number({ error: 'Chọn sản phẩm' }).int().positive('Chọn sản phẩm'),
  batchId: z.number({ error: 'Chọn lô' }).int().positive('Chọn lô'),
  qty: z.number({ error: 'Nhập số lượng' }).int('Số nguyên').positive('> 0'),
  reason: z.string().trim().min(5, 'Nhập lý do'),
  photo: z.string().min(1, 'Bắt buộc ảnh (BR-INV-07)'),
});
export type DisposalForm = z.infer<typeof disposalSchema>;

export interface Stocktake {
  id: ID;
  code: string;
  status: ApprovalStatus;
  createdAt: ISODate;
  createdBy: string;
  lines: { productId: ID; productName: string; systemQty: number; countedQty: number; diff: number; diffValue: Money; diffPct: number }[];
  note?: string;
}

/* ----------------------------------------------------------- tiền (chương 20) */
export type FinanceAccountCode = 'CASH' | 'BANK' | 'EWALLET_MOCK' | 'COD_CLEARING';
export const ACCOUNT_LABEL: Record<FinanceAccountCode, string> = {
  CASH: 'Tiền mặt',
  BANK: 'Ngân hàng',
  EWALLET_MOCK: 'Ví MockPay',
  COD_CLEARING: 'COD ở shipper',
};

export const CASH_CATEGORY_LABEL: Record<string, string> = {
  SO_DU_DAU_KY: 'Số dư đầu kỳ',
  THU_BAN_HANG: 'Thu bán hàng',
  THU_PHI_GIAO: 'Thu phí giao',
  DOI_SOAT_COD: 'Đối soát COD',
  CHI_NHAP_HANG: 'Chi nhập hàng',
  CHI_VAN_CHUYEN: 'Chi vận chuyển',
  CHI_PHI_COD: 'Phí thu hộ COD',
  CHI_PHI_CONG_TT: 'Phí cổng thanh toán',
  CHI_BAO_BI: 'Chi bao bì',
  CHI_MARKETING: 'Chi marketing',
  CHI_HA_TANG: 'Chi hạ tầng',
  CHI_NHAN_CONG: 'Chi nhân công',
  CHI_HOAN_TIEN: 'Hoàn tiền khách',
  CHI_THUE: 'Nộp thuế',
};

export interface FinanceAccount {
  code: FinanceAccountCode;
  name: string;
  balance: Money;
}

export interface CashTransaction {
  id: ID;
  account: FinanceAccountCode;
  direction: 'IN' | 'OUT';
  category: string;
  amount: Money;
  refType: string;
  refId: ID;
  refLabel: string;
  createdAt: ISODate;
  createdBy: string;
  note?: string;
  status: 'POSTED' | 'PENDING_APPROVAL' | 'REJECTED';
  reversalOf?: ID | null;
}

export const voucherSchema = z.object({
  account: z.enum(['CASH', 'BANK']),
  category: z.string().min(1, 'Chọn khoản chi'),
  amount: z.number({ error: 'Nhập số tiền' }).int('Số nguyên (đồng)').positive('> 0'),
  note: z.string().trim().min(3, 'Ghi rõ nội dung chi'),
});
export type VoucherForm = z.infer<typeof voucherSchema>;

export interface CodSettlement {
  id: ID;
  code: string;
  carrier: string;
  periodLabel: string;
  createdAt: ISODate;
  status: 'OPEN' | 'CLOSED';
  expectedTotal: Money;
  actualTotal: Money;
  note?: string;
  lines: {
    orderId: ID;
    orderCode: string;
    codAmount: Money;
    freight: Money;
    codFee: Money;
    expectedNet: Money;
    actualNet: Money;
    status: 'MATCHED' | 'SHORT' | 'OVER' | 'MISSING';
  }[];
}

export interface SupplierDebt {
  supplierId: ID;
  supplierName: string;
  totalAmount: Money;
  paidAmount: Money;
  debt: Money;
  receipts: { id: ID; code: string; createdAt: ISODate; total: Money; paid: Money }[];
}

export interface PendingTransfer {
  orderCode: string;
  total: Money;
  createdAt: ISODate;
  receiverName: string;
}

/* ----------------------------------------------------------- flash sale (18.11) */
export interface AdminFlashSession {
  id: ID;
  name: string;
  slot: FlashSlot;
  startAt: ISODate;
  endAt: ISODate;
  status: 'SCHEDULED' | 'RUNNING' | 'ENDED' | 'STOPPED';
  items: {
    productId: ID;
    productName: string;
    regularPrice: Money;
    salePrice: Money;
    avgCost: Money;
    quota: number;
    sold: number;
    perCustomerLimit: number;
    belowCostApproved: boolean;
  }[];
}

export const flashSessionSchema = z.object({
  slot: z.enum(['MORNING', 'AFTERNOON', 'LATE']),
  date: z.string().min(8, 'Chọn ngày'),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive('Chọn sản phẩm'),
        salePrice: z.number({ error: 'Nhập giá sale' }).int().positive(),
        quota: z.number({ error: 'Nhập số suất' }).int().positive(),
        perCustomerLimit: z.number().int().min(1).max(10),
      }),
    )
    .min(1, 'Thêm ít nhất 1 sản phẩm'),
});
export type FlashSessionForm = z.infer<typeof flashSessionSchema>;

/* ----------------------------------------------------------- công thức & AI */
export interface AdminRecipeRow {
  id: ID;
  slug: string;
  name: string;
  dishType: string;
  isVegetarian: boolean;
  ingredientCount: number;
  soldRatio: number;
  status: 'DRAFT' | 'PUBLISHED' | 'HIDDEN';
  autoHidden: boolean;
}

export interface RecipeCoverage {
  recipeCount: number;
  vegetarianRatio: number;
  freshProducts: number;
  freshCovered: number;
  uncoveredProducts: { id: ID; name: string; recipeCount: number }[];
  lowSoldRatio: { id: ID; name: string; soldRatio: number }[];
}

export interface AiLog {
  id: ID;
  createdAt: ISODate;
  entryPoint: string;
  latencyMs: number;
  usedLlm: boolean;
  fallback: boolean;
  recipeIdsShown: ID[];
  addedToCart: boolean;
}

/* ----------------------------------------------------------- khách hàng & nội dung */
export interface CustomerRow {
  id: ID;
  email: string;
  fullName: string;
  phoneMasked: string;
  status: 'active' | 'blocked';
  orderCount: number;
  totalSpent: Money;
  lastOrderAt?: ISODate | null;
}

export interface BlockedPhone {
  phoneMasked: string;
  phoneHash: string;
  reason: string;
  createdAt: ISODate;
  createdBy: string;
}

export interface DataRequest {
  id: ID;
  customerId: ID;
  customerEmail: string;
  kind: 'EXPORT' | 'DELETE';
  status: 'OPEN' | 'DONE';
  createdAt: ISODate;
  dueAt: ISODate;
}

export interface AdminReview {
  id: ID;
  productName: string;
  authorName: string;
  rating: number;
  content: string;
  status: 'PENDING' | 'APPROVED' | 'HIDDEN';
  reply?: string | null;
  createdAt: ISODate;
}

export interface ContactMessage {
  id: ID;
  trackingCode: string;
  name: string;
  contact: string;
  kind: 'QUESTION' | 'COMPLAINT';
  orderCode?: string;
  message: string;
  status: 'NEW' | 'IN_PROGRESS' | 'DONE';
  createdAt: ISODate;
}

/* ----------------------------------------------------------- báo cáo */
export interface GrossProfitReport {
  from: string;
  to: string;
  rows: { date: string; revenue: Money; cogs: Money; grossProfit: Money; orders: number }[];
  totals: {
    netRevenue: Money;
    shippingIncome: Money;
    cogs: Money;
    grossProfit: Money;
    grossMargin: number;
    operatingExpenses: Money;
    shrinkage: Money;
    profitBeforeTax: Money;
    refunds: Money;
    flashSaleDiscount: Money;
  };
}

export interface CashflowReport {
  from: string;
  to: string;
  accounts: { code: FinanceAccountCode; name: string; opening: Money; inflow: Money; outflow: Money; closing: Money }[];
  netCashflow: Money;
  byCategory: { category: string; label: string; direction: 'IN' | 'OUT'; amount: Money }[];
}

export interface ReconcileIssue {
  check: 'ORDER_RECEIPT' | 'ORDER_CASH' | 'ORDER_STOCK' | 'RECEIPT_ANOMALY' | 'BALANCE_LEDGER';
  orderCode?: string;
  receiptNo?: string;
  productName?: string;
  detail: string;
}

export interface TaxReport {
  profile: string;
  quarter: string;
  byCategory: { taxCategory: string; revenue: Money; rate: number; vat: Money }[];
  cumulativeYear: Money;
  threshold: Money;
  ratio: number;
}

export interface KpiRow {
  key: string;
  label: string;
  value: string;
  formula: string;
  status: 'ok' | 'warn' | 'danger';
  threshold?: string;
}

export interface StockSummaryRow {
  productId: ID;
  name: string;
  openingQty: number;
  inQty: number;
  outQty: number;
  closingQty: number;
  openingValue: Money;
  inValue: Money;
  outValue: Money;
  closingValue: Money;
}

/* ----------------------------------------------------------- hệ thống */
export interface StaffRow {
  id: ID;
  username?: string | null;
  phone?: string | null;
  email: string | null;
  fullName: string;
  role: Role;
  status: 'active' | 'blocked';
  createdAt: ISODate;
}

/** Khớp BE admin_system_service.create_staff */
export const staffSchema = z.object({
  fullName: z.string().trim().min(2, 'Nhập họ tên').max(80),
  username: z
    .string()
    .trim()
    .transform((v) => v.toLowerCase())
    .refine((v) => USERNAME_RE.test(v), 'Tên tài khoản 3–32 ký tự: chữ không dấu, số, . hoặc _'),
  phone: z
    .string()
    .trim()
    .refine((v) => isValidPhone(normalizePhone(v)), 'Số điện thoại chưa đúng'),
  role: z.enum(['sales', 'warehouse', 'admin']),
  tempPassword: z.string().regex(PASSWORD_RE, 'Mật khẩu tạm tối thiểu 8 ký tự, có chữ và số'),
});
export type StaffForm = z.infer<typeof staffSchema>;

export interface AuditLog {
  id: ID;
  at: ISODate;
  actor: string;
  role: Role;
  action: string;
  objectType: string;
  objectId: string;
  before?: unknown;
  after?: unknown;
  traceId: string;
}

export interface SystemSettings {
  storeName: string;
  hotline: string;
  zaloUrl: string;
  messengerUrl: string;
  email: string;
  address: string;
  supportHours: string;
  openHours: { open: string; close: string };
  taxProfile: 'HO_KD_DUOI_NGUONG' | 'HO_KD_TY_LE' | 'DOANH_NGHIEP_KHAU_TRU';
  aiFreeAskEnabled: boolean;
}

export interface TaxProfile {
  code: string;
  name: string;
  rates: Record<string, number>;
}

export interface PhoneOrderRequest {
  receiverName: string;
  phone: string;
  provinceCode: string;
  wardCode: string;
  street: string;
  deliveryType: DeliveryType;
  slotId?: string;
  pickupTime?: string;
  paymentMethod: PaymentMethod;
  outOfStockOption: 'REPLACE' | 'CALL' | 'REMOVE';
  note?: string;
  items: { productId: ID; qty: number }[];
}
