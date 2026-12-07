import type { ID, ISODate, Money, PageQuery, Tone } from './common';

/** Ngành hàng → quầy (cây 2 cấp, mục 18.2). Admin sửa được; code không chứa tên quầy. */
export interface Category {
  id: ID;
  imageUrl?: string | null;
  slug: string;
  name: string;
  parentId: ID | null;
  note?: string;
  trackExpiry: boolean;
  minDaysLeft?: number;
  taxCategory?: string;
  sortOrder: number;
  status: 'ACTIVE' | 'HIDDEN';
  children?: Category[];
}

export type StockStatus = 'IN_STOCK' | 'LOW' | 'OUT';
export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'HIDDEN' | 'DISCONTINUED';

export interface FlashSaleTag {
  sessionId: ID;
  sessionName: string;
  slot: FlashSlot;
  salePrice: Money;
  endsAt: ISODate;
  remaining: number;
  quota: number;
  perCustomerLimit: number;
}

export type FlashSlot = 'MORNING' | 'AFTERNOON' | 'LATE';

/** Sản phẩm công khai — KHÔNG có giá vốn, tồn chi tiết (BR-INV-12) */
export interface Product {
  id: ID;
  slug: string;
  sku: string;
  name: string;
  shortDescription: string;
  categoryId: ID;
  categoryName?: string;
  categorySlug?: string;
  parentCategoryName?: string;
  parentCategorySlug?: string;
  supplierName: string;
  packSize: number;
  packUnit: string;
  sellUnit: string;
  packLabel: string;
  baseUnit: string;
  basePerPack: number;
  price: Money;
  tone: Tone;
  /** ảnh chính (WebP, /images/product/…); null → hiển thị ô màu tone */
  imageUrl?: string | null;
  origin: string;
  importer?: string | null;
  shelfLifeText: string;
  storage: string;
  certifications: string[];
  attributes: Record<string, unknown>;
  stockStatus: StockStatus;
  status: ProductStatus;
  flashSale?: FlashSaleTag | null;
  recipeHints?: { slug: string; name: string }[];
  rating?: { average: number; count: number };
  /** số đơn vị đã bán (hiển thị "Đã bán n") */
  soldCount?: number;
  /** sản phẩm thuộc danh mục "Set nấu ăn" */
  isBundle?: boolean;
  /** thành phần của set (chỉ có ở trang chi tiết) */
  bundleItems?: BundleItem[];
}

export interface BundleItem {
  productId: ID;
  qty: number;
  name: string;
  slug: string;
  packLabel: string;
  price: Money;
  imageUrl?: string | null;
  tone?: Tone | null;
}

export type ProductSort = 'popular' | 'price_asc' | 'price_desc' | 'newest' | 'name';

export interface ProductQuery extends PageQuery {
  q?: string;
  category?: string; // slug ngành hàng hoặc quầy
  origin?: string;
  certified?: boolean;
  onSale?: boolean;
  inStock?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sort?: ProductSort;
}

export interface Review {
  id: ID;
  productId: ID;
  authorName: string;
  rating: number;
  content: string;
  reply?: string | null;
  createdAt: ISODate;
}

export interface StorefrontToday {
  date: ISODate;
  newArrivals: number;
  supplierCount: number;
  onSaleCount: number;
  freeShipThreshold: Money;
  cutoffHour: number;
  headline: string;
  runningSession?: { id: ID; name: string; slot: FlashSlot; endsAt: ISODate } | null;
  nextSession?: { id: ID; name: string; slot: FlashSlot; startsAt: ISODate } | null;
}

export interface FlashSaleItem {
  productId: ID;
  product: Product;
  salePrice: Money;
  regularPrice: Money;
  quota: number;
  sold: number;
  perCustomerLimit: number;
}

export interface FlashSaleSession {
  id: ID;
  name: string;
  slot: FlashSlot;
  startAt: ISODate;
  endAt: ISODate;
  status: 'SCHEDULED' | 'RUNNING' | 'ENDED' | 'STOPPED';
  items: FlashSaleItem[];
}

export const FLASH_SLOT_LABEL: Record<FlashSlot, string> = {
  MORNING: 'Chợ sáng',
  AFTERNOON: 'Chợ chiều',
  LATE: 'Chợ tối muộn',
};

export const STOCK_LABEL: Record<StockStatus, string> = {
  IN_STOCK: 'Còn hàng',
  LOW: 'Sắp hết',
  OUT: 'Hết hàng',
};
