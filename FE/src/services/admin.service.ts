/**
 * SERVICE — Back-office. Mọi endpoint /api/v1/admin/* đều kiểm tra vai trò ở BE (deny-by-default);
 * menu FE ẩn mục không có quyền chỉ là tiện ích, KHÔNG phải bảo mật (mục 26.12).
 */
import { http } from './http';
import type { ID, Page } from '@/models/common';
import type { Category } from '@/models/catalog';
import type { Order } from '@/models/order';
import type { ContentPage, FaqItem, Receipt } from '@/models/content';
import type { Me } from '@/models/user';
import type {
  AdminFlashSession,
  AdminOrderQuery,
  AdminOrderRow,
  AdminProductRow,
  AdminRecipeRow,
  AdminReturnRow,
  AdminReview,
  AiLog,
  AuditLog,
  Batch,
  BlockedPhone,
  CashTransaction,
  CashflowReport,
  CodSettlement,
  ContactMessage,
  CustomerRow,
  DashboardSummary,
  DataRequest,
  DeliveryConfig,
  Disposal,
  DisposalForm,
  FinanceAccount,
  FlashSessionForm,
  GoodsReceipt,
  GoodsReceiptForm,
  GrossProfitReport,
  InventoryBalance,
  KpiRow,
  LedgerRow,
  PendingTransfer,
  PhoneOrderRequest,
  ProductFormValues,
  ReceiptRow,
  ReconcileIssue,
  RecipeCoverage,
  SlotLoad,
  StaffForm,
  StaffRow,
  StatusChangeRequest,
  StockSummaryRow,
  Stocktake,
  Supplier,
  SupplierDebt,
  SystemSettings,
  TaxProfile,
  TaxReport,
  VoucherForm,
} from '@/models/admin';
import type { Recipe } from '@/models/recipe';

const A = '/api/v1/admin';

export const adminService = {
  me: () => http.get<Me>('/api/v1/me'),
  dashboard: (days = 14) => http.get<DashboardSummary>(`${A}/dashboard`, { query: { days } }),

  orders: {
    list: (q: AdminOrderQuery) => http.get<Page<AdminOrderRow>>(`${A}/orders`, { query: { ...q } }),
    detail: (code: string) => http.get<Order & { phoneFull?: string; customerId?: ID | null }>(`${A}/orders/${code}`),
    changeStatus: (code: string, body: StatusChangeRequest) => http.post<Order>(`${A}/orders/${code}/status`, body),
    /** Mỗi lần xem SĐT đầy đủ đều ghi audit log (TC-AD-02) */
    revealPhone: (code: string) => http.post<{ phone: string }>(`${A}/orders/${code}/reveal-phone`),
    markFake: (code: string, reason: string) => http.post<Order>(`${A}/orders/${code}/mark-fake`, { reason }),
    replaceItem: (code: string, productId: ID, replacementId: ID | null) =>
      http.post<Order>(`${A}/orders/${code}/replace-item`, { productId, replacementId }),
    createPhoneOrder: (body: PhoneOrderRequest, idempotencyKey: string) =>
      http.post<Order>(`${A}/orders`, body, { idempotencyKey }),
    returns: (status?: string) => http.get<AdminReturnRow[]>(`${A}/returns`, { query: { status } }),
    decideReturn: (id: ID, approve: boolean, note: string) =>
      http.post<AdminReturnRow>(`${A}/returns/${id}/${approve ? 'approve' : 'reject'}`, { note }),
    exportCsv: (q: AdminOrderQuery) => http.get<{ csv: string; filename: string }>(`${A}/orders/export`, { query: { ...q } }),
  },

  receipts: {
    list: (q: { status?: string; from?: string; to?: string; minPrints?: number }) =>
      http.get<ReceiptRow[]>(`${A}/receipts`, { query: q }),
    byOrder: (code: string) => http.get<Receipt>(`${A}/orders/${code}/receipt`),
    print: (id: ID, channel: 'KHO' | 'QUAY') => http.post<ReceiptRow>(`${A}/receipts/${id}/print`, { channel }),
    void: (id: ID, reason: string) => http.post<ReceiptRow>(`${A}/receipts/${id}/void`, { reason }),
  },

  delivery: {
    config: () => http.get<DeliveryConfig>(`${A}/delivery/config`),
    saveConfig: (body: DeliveryConfig) => http.put<DeliveryConfig>(`${A}/delivery/config`, body),
    load: (date?: string) => http.get<SlotLoad[]>(`${A}/delivery/slots`, { query: { date } }),
  },

  catalog: {
    products: (q: { q?: string; categoryId?: ID; status?: string; page?: number }) =>
      http.get<Page<AdminProductRow>>(`${A}/products`, { query: q }),
    product: (id: ID) => http.get<ProductFormValues & { id: ID }>(`${A}/products/${id}`),
    createProduct: (body: ProductFormValues) => http.post<AdminProductRow>(`${A}/products`, body),
    updateProduct: (id: ID, body: ProductFormValues) => http.patch<AdminProductRow>(`${A}/products/${id}`, body),
    categories: () => http.get<Category[]>(`${A}/categories`),
    saveCategory: (body: Partial<Category>) =>
      body.id ? http.patch<Category>(`${A}/categories/${body.id}`, body) : http.post<Category>(`${A}/categories`, body),
    suppliers: () => http.get<Supplier[]>(`${A}/suppliers`),
    saveSupplier: (body: Partial<Supplier>) =>
      body.id ? http.patch<Supplier>(`${A}/suppliers/${body.id}`, body) : http.post<Supplier>(`${A}/suppliers`, body),
  },

  inventory: {
    balances: (q: { q?: string; filter?: 'low' | 'near-expiry' | 'out' | '' }) =>
      http.get<InventoryBalance[]>(`${A}/inventory/balances`, { query: q }),
    ledger: (productId: ID, from?: string, to?: string) =>
      http.get<{ product: { id: ID; name: string; sku: string }; rows: LedgerRow[] }>(`${A}/inventory/${productId}/ledger`, {
        query: { from, to },
      }),
    batches: (productId?: ID) => http.get<Batch[]>(`${A}/inventory/batches`, { query: { productId } }),
    goodsReceipts: () => http.get<GoodsReceipt[]>(`${A}/goods-receipts`),
    createGoodsReceipt: (body: GoodsReceiptForm, idempotencyKey: string) =>
      http.post<GoodsReceipt>(`${A}/goods-receipts`, body, { idempotencyKey }),
    approveGoodsReceipt: (id: ID) => http.post<GoodsReceipt>(`${A}/goods-receipts/${id}/approve`),
    disposals: () => http.get<Disposal[]>(`${A}/stock-disposals`),
    createDisposal: (body: DisposalForm) => http.post<Disposal>(`${A}/stock-disposals`, body),
    approveDisposal: (id: ID, approve: boolean) =>
      http.post<Disposal>(`${A}/stock-disposals/${id}/${approve ? 'approve' : 'reject'}`),
    stocktakes: () => http.get<Stocktake[]>(`${A}/stocktakes`),
    createStocktake: (lines: { productId: ID; countedQty: number }[], note: string) =>
      http.post<Stocktake>(`${A}/stocktakes`, { lines, note }),
    approveStocktake: (id: ID) => http.post<Stocktake>(`${A}/stocktakes/${id}/approve`),
  },

  finance: {
    accounts: () => http.get<FinanceAccount[]>(`${A}/finance/accounts`),
    transactions: (q: { account?: string; category?: string; from?: string; to?: string; page?: number }) =>
      http.get<Page<CashTransaction>>(`${A}/finance/transactions`, { query: q }),
    createVoucher: (body: VoucherForm) => http.post<CashTransaction>(`${A}/finance/vouchers`, body),
    approveVoucher: (id: ID, approve: boolean) =>
      http.post<CashTransaction>(`${A}/finance/vouchers/${id}/${approve ? 'approve' : 'reject'}`),
    reverse: (id: ID, reason: string) => http.post<CashTransaction>(`${A}/finance/transactions/${id}/reverse`, { reason }),
    supplierDebts: () => http.get<SupplierDebt[]>(`${A}/finance/supplier-debts`),
    paySupplier: (goodsReceiptId: ID, amount: number, account: 'CASH' | 'BANK') =>
      http.post<SupplierDebt>(`${A}/finance/supplier-payments`, { goodsReceiptId, amount, account }),
    codSettlements: () => http.get<CodSettlement[]>(`${A}/cod-settlements`),
    uploadCod: (rows: Record<string, string>[], carrier: string) =>
      http.post<CodSettlement>(`${A}/cod-settlements`, { rows, carrier }),
    closeCod: (id: ID, note: string) => http.post<CodSettlement>(`${A}/cod-settlements/${id}/close`, { note }),
    pendingTransfers: () => http.get<PendingTransfer[]>(`${A}/payments/pending-transfers`),
    /** VietQR: mã giao dịch ngân hàng là duy nhất — dùng lại → 409 (TC-PAY-07) */
    confirmTransfer: (orderCode: string, bankTxnId: string) =>
      http.post<Order>(`${A}/payments/${orderCode}/confirm-transfer`, { bankTxnId }),
    periods: () => http.get<{ id: ID; label: string; status: 'OPEN' | 'CLOSED'; closedAt?: string }[]>(`${A}/finance/periods`),
    closePeriod: (id: ID) => http.post<void>(`${A}/finance/periods/${id}/close`),
  },

  flashSales: {
    list: () => http.get<AdminFlashSession[]>(`${A}/flash-sales`),
    create: (body: FlashSessionForm) => http.post<AdminFlashSession>(`${A}/flash-sales`, body),
    stop: (id: ID) => http.post<AdminFlashSession>(`${A}/flash-sales/${id}/stop`),
    approveBelowCost: (id: ID, productId: ID) =>
      http.post<AdminFlashSession>(`${A}/flash-sales/${id}/approve-below-cost`, { productId }),
    nearExpirySuggestions: () => http.get<Batch[]>(`${A}/flash-sales/near-expiry`),
  },

  recipes: {
    list: () => http.get<AdminRecipeRow[]>(`${A}/recipes`),
    detail: (id: ID) => http.get<Recipe>(`${A}/recipes/${id}`),
    save: (body: Partial<Recipe>) =>
      body.id ? http.patch<Recipe>(`${A}/recipes/${body.id}`, body) : http.post<Recipe>(`${A}/recipes`, body),
    setStatus: (id: ID, status: 'PUBLISHED' | 'HIDDEN') => http.post<void>(`${A}/recipes/${id}/status`, { status }),
    coverage: () => http.get<RecipeCoverage>(`${A}/recipes/coverage`),
    aiLogs: () => http.get<{ logs: AiLog[]; fallbackRate: number; enabled: boolean }>(`${A}/ai/logs`),
    toggleAi: (enabled: boolean) => http.post<void>(`${A}/ai/toggle`, { enabled }),
  },

  customers: {
    list: (q: { q?: string; page?: number }) => http.get<Page<CustomerRow>>(`${A}/customers`, { query: q }),
    setStatus: (id: ID, status: 'active' | 'blocked') => http.post<void>(`${A}/customers/${id}/status`, { status }),
    blockedPhones: () => http.get<BlockedPhone[]>(`${A}/blocked-phones`),
    blockPhone: (phone: string, reason: string) => http.post<void>(`${A}/blocked-phones`, { phone, reason }),
    unblockPhone: (hash: string) => http.del<void>(`${A}/blocked-phones/${hash}`),
    dataRequests: () => http.get<DataRequest[]>(`${A}/data-requests`),
    resolveDataRequest: (id: ID) => http.post<void>(`${A}/data-requests/${id}/resolve`),
    reviews: (status?: string) => http.get<AdminReview[]>(`${A}/reviews`, { query: { status } }),
    moderateReview: (id: ID, body: { status?: 'APPROVED' | 'HIDDEN'; reply?: string }) =>
      http.post<AdminReview>(`${A}/reviews/${id}`, body),
    messages: () => http.get<ContactMessage[]>(`${A}/contact-messages`),
    updateMessage: (id: ID, status: ContactMessage['status']) =>
      http.post<void>(`${A}/contact-messages/${id}`, { status }),
    pages: () => http.get<ContentPage[]>(`${A}/content/pages`),
    savePage: (slug: string, body: { title: string; markdown: string }) =>
      http.put<ContentPage>(`${A}/content/pages/${slug}`, body),
    faq: () => http.get<FaqItem[]>(`${A}/content/faq`),
    saveFaq: (items: FaqItem[]) => http.put<FaqItem[]>(`${A}/content/faq`, items),
  },

  reports: {
    grossProfit: (from: string, to: string) => http.get<GrossProfitReport>(`${A}/reports/gross-profit`, { query: { from, to } }),
    cashflow: (from: string, to: string) => http.get<CashflowReport>(`${A}/reports/cashflow`, { query: { from, to } }),
    reconciliation: () => http.get<ReconcileIssue[]>(`${A}/reports/reconciliation`),
    tax: (quarter?: string) => http.get<TaxReport>(`${A}/reports/tax`, { query: { quarter } }),
    kpi: (days = 7) => http.get<KpiRow[]>(`${A}/reports/kpi`, { query: { days } }),
    stockSummary: (from: string, to: string) =>
      http.get<StockSummaryRow[]>(`${A}/reports/stock-summary`, { query: { from, to } }),
    flashSales: () =>
      http.get<{ session: string; date: string; quota: number; sold: number; revenue: number; sellThrough: number }[]>(
        `${A}/reports/flash-sales`,
      ),
    /** Server ghi audit log mỗi lần xuất (TC-AD-03) */
    logExport: (report: string, rowCount: number) => http.post<void>(`${A}/exports/log`, { report, rowCount }),
  },

  system: {
    staff: () => http.get<StaffRow[]>(`${A}/staff`),
    createStaff: (body: StaffForm) => http.post<StaffRow>(`${A}/staff`, body),
    setStaffStatus: (id: ID, status: 'active' | 'blocked') => http.patch<void>(`${A}/users/${id}/status`, { status }),
    setStaffRole: (id: ID, role: string) => http.patch<void>(`${A}/users/${id}/role`, { role }),
    audit: (q: { actor?: string; action?: string; page?: number }) =>
      http.get<Page<AuditLog>>(`${A}/audit-logs`, { query: q }),
    settings: () => http.get<SystemSettings>(`${A}/settings`),
    saveSettings: (body: SystemSettings) => http.put<SystemSettings>(`${A}/settings`, body),
    taxProfiles: () => http.get<TaxProfile[]>(`${A}/tax-profiles`),
  },
};
