/**
 * MODEL — kiểu dữ liệu dùng chung giữa FE và BE (hợp đồng API, mục 7.5).
 * Tiền VND luôn là số nguyên theo đồng (BR-FIN-01). Ngày giờ là chuỗi ISO 8601 có múi giờ.
 */
export type Money = number;
export type ISODate = string;
export type ID = number;

/** Danh sách phân trang chuẩn: items, page, pageSize, total */
export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

/** Lỗi chuẩn hóa từ BE: code, message, fieldErrors, traceId (mục 7.5) */
export interface ApiErrorBody {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  traceId?: string;
  retryAfterSeconds?: number;
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
}

export type Tone = string; // mã màu #hex của món (con trỏ, giọt kính, ô màu)
