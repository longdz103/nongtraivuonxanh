/**
 * Kiểu dữ liệu NỘI BỘ của mock API — mô phỏng các bảng MySQL (mục 8.1, 19, 20, 20.8).
 * BE thật dùng SQLAlchemy model tương ứng; FE chỉ thấy kiểu trong src/models.
 */
import type { OrderChannel, OrderStatus, OutOfStockOption, PaymentMethod, PaymentStatus } from '@/models/order';
import type { DeliveryType } from '@/models/delivery';
import type { Role } from '@/models/user';
import type { FlashSlot, ProductStatus } from '@/models/catalog';

export interface TCategory {
  id: number;
  imageUrl?: string;
  slug: string;
  name: string;
  parentId: number | null;
  note: string;
  trackExpiry: boolean;
  minDaysLeft: number;
  taxCategory: string;
  sortOrder: number;
  status: 'ACTIVE' | 'HIDDEN';
}

export interface TSupplier {
  id: number;
  code: string;
  name: string;
  address: string;
  isImporter: boolean;
  leadTimeDays: number;
  phone: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface TProduct {
  id: number;
  imageUrls?: string[];
  bundleItems?: { productId: number; qty: number }[];
  key: string;
  sku: string;
  barcode: string;
  slug: string;
  name: string;
  shortDescription: string;
  categoryId: number;
  supplierId: number;
  packSize: number;
  packUnit: string;
  sellUnit: string;
  packLabel: string;
  baseUnit: string;
  basePerPack: number;
  price: number;
  tone: string;
  origin: string;
  importer: string | null;
  shelfLifeText: string;
  storage: string;
  certifications: string[];
  taxCategory: string;
  attributes: Record<string, unknown>;
  reorderPoint: number;
  status: ProductStatus;
  createdAt: string;
}

export interface TBatch {
  id: number;
  productId: number;
  batchCode: string;
  receivedAt: string;
  expiryDate: string;
  qtyReceived: number;
  unitCost: number;
  goodsReceiptId: number;
}

export interface TMovement {
  id: number;
  productId: number;
  batchId: number | null;
  type: string;
  qty: number;
  unitCost: number | null;
  refType: string;
  refId: number;
  createdAt: string;
  createdBy: string;
  note: string;
}

export interface TReservation {
  orderId: number;
  productId: number;
  qty: number;
  expiresAt: string;
  status: 'ACTIVE' | 'RELEASED' | 'CONSUMED';
}

export interface TOrderItem {
  productId: number;
  name: string;
  packLabel: string;
  sellUnit: string;
  qty: number;
  regularPrice: number;
  unitPrice: number;
  isFlashSale: boolean;
  flashSessionId?: number | null;
  lineTotal: number;
  vatRate: number;
  vatAmount: number;
  cogsAmount: number;
  replacedBy?: string | null;
}

export interface TTimeline {
  status: OrderStatus;
  at: string;
  note?: string | null;
  by?: string | null;
}

export interface TOrder {
  id: number;
  code: string;
  customerId: number | null;
  channel: OrderChannel;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string | null;
  receiverName: string;
  phone: string;
  provinceCode: string;
  wardCode: string;
  wardName: string;
  street: string;
  deliveryType: DeliveryType;
  slotCode: string | null;
  deliveryDate: string;
  pickupTime?: string | null;
  outOfStockOption: OutOfStockOption;
  note: string;
  items: TOrderItem[];
  subtotal: number;
  shippingFee: number;
  vatAmount: number;
  total: number;
  createdAt: string;
  deliveredAt: string | null;
  cancelReason: string | null;
  timeline?: TTimeline[];
  guestToken?: string;
  addCount?: number;
  isFake?: boolean;
  stockReleased?: boolean;
  bankTxnId?: string | null;
}

export interface TPayment {
  paymentRef: string;
  orderId: number;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
  expiresAt: string;
  webhookLog: { at: string; scenario: string; httpStatus: number; result: string }[];
}

export interface TReceipt {
  id: number;
  receiptNo: string;
  orderId: number;
  version: number;
  issuedAt: string;
  issuedBy: string;
  status: 'ISSUED' | 'VOIDED';
  snapshot: {
    lines: TOrderItem[];
    subtotal: number;
    shippingFee: number;
    vatAmount: number;
    grandTotal: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
  };
  printCount: number;
  lastPrintedAt: string | null;
  voidReason: string | null;
  printLogs: { at: string; by: string; channel: string }[];
}

export interface TCashTx {
  id: number;
  account: 'CASH' | 'BANK' | 'EWALLET_MOCK' | 'COD_CLEARING';
  direction: 'IN' | 'OUT';
  category: string;
  amount: number;
  refType: string;
  refId: number;
  createdAt: string;
  createdBy: string;
  note: string;
  reversalOf: number | null;
  status?: 'POSTED' | 'PENDING_APPROVAL' | 'REJECTED';
}

export interface TUser {
  id: number;
  username?: string;
  /** "sha256:<hex>" (đăng ký trong mock) hoặc "plain:<mật khẩu>" (tài khoản demo công khai) */
  passwordHash?: string;
  googleSub?: string;
  failedLogins?: number;
  lockedUntil?: string;
  email: string;
  fullName: string;
  role: Role;
  status: 'active' | 'blocked';
  phone?: string;
  createdAt?: string;
  analyticsConsent?: boolean;
}

export interface TAddress {
  id: number;
  userId: number;
  receiverName: string;
  phone: string;
  provinceCode: string;
  wardCode: string;
  street: string;
  isDefault: boolean;
}

export interface TFlashSession {
  id: number;
  name: string;
  slot: FlashSlot;
  startAt: string;
  endAt: string;
  status: 'SCHEDULED' | 'RUNNING' | 'ENDED' | 'STOPPED';
  items: { productId: number; salePrice: number; quota: number; sold: number; perCustomerLimit: number; belowCostApproved: boolean }[];
}

export interface TReview {
  id: number;
  orderId: number;
  productId: number;
  customerId: number;
  rating: number;
  content: string;
  status: 'PENDING' | 'APPROVED' | 'HIDDEN';
  reply: string | null;
  createdAt: string;
}

export interface TReturn {
  id: number;
  orderId: number;
  reason: 'DAMAGED' | 'WILTED' | 'MISSING' | 'WRONG_ITEM' | 'OTHER';
  description: string;
  resolution: 'REPLACE' | 'REFUND';
  photos: string[];
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  decidedAt: string | null;
  decisionNote: string | null;
}

export interface TGoodsReceipt {
  id: number;
  code: string;
  supplierId: number;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'RECEIVED' | 'REJECTED' | 'CANCELLED';
  createdAt: string;
  createdBy?: string;
  approvedBy: string | null;
  items: { productId: number; batchCode: string; qty: number; unitCost: number; expiryDate: string }[];
  totalAmount: number;
  paidAmount: number;
}

export interface TDisposal {
  id: number;
  code: string;
  productId: number;
  batchId: number;
  qty: number;
  value: number;
  reason: string;
  photo: string | null;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  createdBy: string;
  approvedBy: string | null;
}

export interface TStocktake {
  id: number;
  code: string;
  status: 'PENDING_APPROVAL' | 'APPROVED';
  createdAt: string;
  createdBy: string;
  note: string;
  lines: { productId: number; systemQty: number; countedQty: number }[];
}

export interface TCodSettlement {
  id: number;
  code: string;
  carrier: string;
  periodLabel: string;
  createdAt: string;
  status: 'OPEN' | 'CLOSED';
  expectedTotal: number;
  actualTotal: number;
  note: string;
  lines: {
    orderId: number;
    orderCode: string;
    codAmount: number;
    freight: number;
    codFee: number;
    expectedNet: number;
    actualNet: number;
    status: 'MATCHED' | 'SHORT' | 'OVER' | 'MISSING';
  }[];
}

export interface TAudit {
  id: number;
  at: string;
  actor: string;
  role: Role;
  action: string;
  objectType: string;
  objectId: string;
  before?: unknown;
  after?: unknown;
  traceId: string;
}

export interface TRecipeIngredient {
  id: number;
  productId: number | null;
  displayName: string;
  qtyPerServing: number;
  baseUnit: string;
  displayText: string;
  role: 'MAIN' | 'SIDE' | 'SEASONING';
  isOptional: boolean;
  isPantry: boolean;
  substituteProductIds: number[];
}

export interface TRecipe {
  id: number;
  imageUrl?: string;
  slug: string;
  name: string;
  description: string;
  dishType: 'canh' | 'xao' | 'kho' | 'luoc' | 'goi' | 'lau' | 'khac';
  isVegetarian: boolean;
  region: string;
  cookMinutes: number;
  difficulty: string;
  defaultServings: number;
  tags: string[];
  tone: string;
  steps: import('@/models/recipe').RecipeStep[];
  ingredients: TRecipeIngredient[];
  status: 'DRAFT' | 'PUBLISHED' | 'HIDDEN';
  sourceNote: string;
}

export interface TState {
  version: number;
  shiftMs: number;
  seq: Record<string, number>;
  categories: TCategory[];
  suppliers: TSupplier[];
  products: TProduct[];
  batches: TBatch[];
  movements: TMovement[];
  reservations: TReservation[];
  orders: TOrder[];
  payments: TPayment[];
  receipts: TReceipt[];
  receiptCounters: Record<string, number>;
  cash: TCashTx[];
  codSettlements: TCodSettlement[];
  reviews: TReview[];
  returns: TReturn[];
  flashSessions: TFlashSession[];
  goodsReceipts: TGoodsReceipt[];
  disposals: TDisposal[];
  stocktakes: TStocktake[];
  users: TUser[];
  addresses: TAddress[];
  wishlists: Record<number, number[]>;
  carts: Record<number, { productId: number; qty: number }[]>;
  blockedPhones: { phone: string; reason: string; createdAt: string; createdBy: string }[];
  dataRequests: { id: number; customerId: number; kind: 'EXPORT' | 'DELETE'; status: 'OPEN' | 'DONE'; createdAt: string; dueAt: string }[];
  contactMessages: {
    id: number;
    trackingCode: string;
    name: string;
    contact: string;
    kind: 'QUESTION' | 'COMPLAINT';
    orderCode?: string;
    message: string;
    status: 'NEW' | 'IN_PROGRESS' | 'DONE';
    createdAt: string;
  }[];
  audit: TAudit[];
  aiLogs: { id: number; createdAt: string; entryPoint: string; latencyMs: number; usedLlm: boolean; fallback: boolean; recipeIdsShown: number[]; addedToCart: boolean }[];
  analytics: { eventName: string; productId?: number; value?: number; sessionId: string; at: string }[];
  recipes: TRecipe[];
  settings: Record<string, unknown> & { aiFreeAskEnabled?: boolean };
  delivery: {
    slots: { code: string; label: string; startHour: number; endHour: number; capacity: number }[];
    cutoffHour: number;
    slotFee: number;
    freeThreshold: number;
    expressFee: number;
    pickupFee: number;
    expressEnabled: boolean;
    pickupHoldHours: number;
    areas: { code: string; name: string; wards: { code: string; name: string; served: boolean; express: boolean }[] }[];
  };
  tax: { profiles: { code: string; name: string; rates: Record<string, number> }[]; threshold: number; warnAt: number };
  flashTemplate: {
    sessions: { slot: FlashSlot; name: string; start: string; end: string; productIds: number[]; discount: number }[];
    quota: number;
    perCustomerLimit: number;
  };
  pages: Record<string, { slug: string; title: string; markdown: string; status: 'DRAFT' | 'PUBLISHED'; updatedAt: string }>;
  faq: { id: number; question: string; answer: string }[];
  idempotency: Record<string, { orderId: number; at: string }>;
  usedNonces: string[];
  usedBankTxn: string[];
  periods: { id: number; label: string; status: 'OPEN' | 'CLOSED'; closedAt?: string }[];
  rate: Record<string, number[]>;
  refreshTokens: { token: string; userId: number; expiresAt: string; revoked?: boolean }[];
}
