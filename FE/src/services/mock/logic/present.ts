/** Chuyển bản ghi nội bộ → model công khai (giống tầng schema/serializer của BE) */
import { db } from '../db';
import { balance, stockStatus } from './inventory';
import { deliveryLabel, flashFor, linePrice } from './pricing';
import type { Product } from '@/models/catalog';
import type { Order, OrderSummary } from '@/models/order';
import type { Receipt } from '@/models/content';
import type { TOrder, TProduct, TReceipt } from '../types';
import { maskPhone } from '@/lib/phone';

export function toProduct(p: TProduct, withHints = false): Product {
  const s = db();
  const cat = s.categories.find((c) => c.id === p.categoryId);
  const parent = s.categories.find((c) => c.id === cat?.parentId);
  const sup = s.suppliers.find((x) => x.id === p.supplierId);
  const fs = flashFor(p.id);
  const avail = balance(p.id).available;
  const revs = s.reviews.filter((r) => r.productId === p.id && r.status === 'APPROVED');
  return {
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    shortDescription: p.shortDescription,
    categoryId: p.categoryId,
    categoryName: cat?.name,
    categorySlug: cat?.slug,
    parentCategoryName: parent?.name,
    parentCategorySlug: parent?.slug,
    supplierName: sup?.name ?? '',
    packSize: p.packSize,
    packUnit: p.packUnit,
    sellUnit: p.sellUnit,
    packLabel: p.packLabel,
    baseUnit: p.baseUnit,
    basePerPack: p.basePerPack,
    price: p.price,
    tone: p.tone,
    imageUrl: p.imageUrls?.[0] ?? null,
    soldCount: s.movements.filter((m) => m.productId === p.id && m.type === 'XUAT_BAN').reduce((a, m) => a - m.qty, 0),
    origin: p.origin,
    importer: p.importer,
    shelfLifeText: p.shelfLifeText,
    storage: p.storage,
    certifications: p.certifications,
    attributes: p.attributes,
    stockStatus: stockStatus(avail),
    status: p.status,
    flashSale: fs
      ? {
          sessionId: fs.session.id,
          sessionName: fs.session.name,
          slot: fs.session.slot,
          salePrice: fs.item.salePrice,
          endsAt: fs.session.endAt,
          remaining: fs.item.quota - fs.item.sold,
          quota: fs.item.quota,
          perCustomerLimit: fs.item.perCustomerLimit,
        }
      : null,
    recipeHints: withHints
      ? s.recipes
          .filter((r) => r.status === 'PUBLISHED' && r.ingredients.some((i) => i.productId === p.id && i.role !== 'SEASONING'))
          .slice(0, 2)
          .map((r) => ({ slug: r.slug, name: r.name }))
      : undefined,
    rating: revs.length ? { average: Math.round((revs.reduce((a, r) => a + r.rating, 0) / revs.length) * 10) / 10, count: revs.length } : undefined,
    isBundle: Boolean(p.bundleItems?.length),
    bundleItems: withHints && p.bundleItems?.length
      ? p.bundleItems.map((b) => {
          const x = s.products.find((q) => q.id === b.productId)!;
          return { productId: x.id, qty: b.qty, name: x.name, slug: x.slug, packLabel: x.packLabel, price: x.price, imageUrl: x.imageUrls?.[0] ?? null, tone: x.tone };
        })
      : undefined,
  };
}

export function addressText(o: Pick<TOrder, 'street' | 'wardName' | 'provinceCode' | 'deliveryType'>, mask = false) {
  if (o.deliveryType === 'PICKUP') return 'Nhận tại cửa hàng — 12 Trần Thái Tông, Cầu Giấy';
  const prov = db().delivery.areas.find((a) => a.code === o.provinceCode)?.name ?? '';
  const street = mask ? o.street.replace(/^\d+\s*/, '*** ') : o.street;
  return `${street}, ${o.wardName}, ${prov}`;
}

export function toOrder(o: TOrder, opts: { mask?: boolean } = {}): Order {
  const s = db();
  const st = o.status;
  const delivered = o.deliveredAt ? Date.parse(o.deliveredAt) : 0;
  const within24h = delivered && Date.now() - delivered < 24 * 3_600_000;
  const ret = s.returns.find((r) => r.orderId === o.id);
  const receipt = s.receipts.find((r) => r.orderId === o.id && r.status === 'ISSUED');
  const reviewed = s.reviews.filter((r) => r.orderId === o.id).map((r) => r.productId);
  const pay = s.payments.find((p) => p.paymentRef === o.paymentRef);
  return {
    id: o.id,
    code: o.code,
    status: st,
    channel: o.channel,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    paymentRef: o.paymentRef ?? null,
    items: o.items.map((i) => {
      const p = s.products.find((x) => x.id === i.productId);
      return { ...i, tone: p?.tone, slug: p?.slug };
    }),
    subtotal: o.subtotal,
    shippingFee: o.shippingFee,
    vatAmount: o.vatAmount,
    total: o.total,
    receiverName: o.receiverName,
    phoneMasked: maskPhone(o.phone),
    address: addressText(o, opts.mask),
    deliveryType: o.deliveryType,
    deliveryLabel: deliveryLabel(o),
    outOfStockOption: o.outOfStockOption,
    note: o.note,
    createdAt: o.createdAt,
    deliveredAt: o.deliveredAt,
    timeline: o.timeline ?? [],
    cancelReason: o.cancelReason,
    actions: {
      canCancel: ['PENDING_CONFIRMATION', 'PENDING_PAYMENT', 'CONFIRMED'].includes(st),
      canConfirmReceived: st === 'DELIVERED',
      canReturn: (st === 'DELIVERED' || st === 'COMPLETED') && Boolean(within24h) && !ret,
      canReview: st === 'COMPLETED' && Boolean(o.customerId) && reviewed.length < o.items.length,
      canAddItems: ['PENDING_CONFIRMATION', 'CONFIRMED'].includes(st) && (o.addCount ?? 0) < 2,
      canPay: st === 'PENDING_PAYMENT' && o.paymentMethod !== 'COD' && (!pay || pay.status !== 'PENDING' || Date.parse(pay.expiresAt) > Date.now()),
      canReorder: ['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(st),
    },
    receiptNo: receipt?.receiptNo ?? null,
    returnRequest: ret
      ? { ...ret, orderCode: o.code }
      : null,
    reviewedProductIds: reviewed,
  };
}

export function toOrderSummary(o: TOrder): OrderSummary {
  return {
    id: o.id,
    code: o.code,
    status: o.status,
    total: o.total,
    createdAt: o.createdAt,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    deliveryLabel: deliveryLabel(o),
    itemCount: o.items.reduce((a, i) => a + i.qty, 0),
    firstItems: o.items.slice(0, 3).map((i) => i.name),
  };
}

export function toReceipt(r: TReceipt): Receipt {
  const s = db();
  const o = s.orders.find((x) => x.id === r.orderId)!;
  return {
    id: r.id,
    receiptNo: r.receiptNo,
    orderCode: o.code,
    version: r.version,
    status: r.status,
    issuedAt: r.issuedAt,
    store: {
      name: String(s.settings.storeName),
      hotline: String(s.settings.hotline),
      zalo: String(s.settings.zaloUrl),
      address: String(s.settings.address),
    },
    receiverName: o.receiverName,
    phoneMasked: maskPhone(o.phone),
    address: addressText(o),
    lines: r.snapshot.lines.map((l) => ({
      name: l.name,
      packLabel: l.packLabel,
      qty: l.qty,
      unitPrice: l.unitPrice,
      regularPrice: l.regularPrice,
      isFlashSale: l.isFlashSale,
      lineTotal: l.lineTotal,
      replacedNote: l.replacedBy ?? null,
    })),
    subtotal: r.snapshot.subtotal,
    shippingFee: r.snapshot.shippingFee,
    vatAmount: r.snapshot.vatAmount,
    grandTotal: r.snapshot.grandTotal,
    paymentMethod: r.snapshot.paymentMethod,
    paymentStatus: o.paymentStatus,
    lookupUrl: `${window.location.origin}/tra-cuu-don?code=${o.code}`,
    printCount: r.printCount,
    voidReason: r.voidReason,
  };
}

export { linePrice };
