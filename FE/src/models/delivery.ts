import type { ISODate, Money } from './common';

/** Địa giới 2 cấp: tỉnh/thành → phường/xã (áp dụng từ 01/07/2025, mục 18.9) */
export interface Ward {
  code: string;
  name: string;
  served: boolean;
  express: boolean;
}
export interface Province {
  code: string;
  name: string;
  wards: Ward[];
}

export interface DeliveryArea {
  provinceCode: string;
  provinceName: string;
  wardCode: string;
  wardName: string;
}

export type DeliveryType = 'SLOT' | 'PICKUP' | 'EXPRESS';

export interface DeliverySlot {
  id: string; // "2026-10-18_17-18"
  code: string;
  date: string; // yyyy-mm-dd
  label: string; // "17–18h"
  dayLabel: string; // "Hôm nay" | "Ngày mai"
  capacity: number;
  booked: number;
  available: boolean;
}

export interface DeliveryOptions {
  area: DeliveryArea | null;
  served: boolean;
  types: { type: DeliveryType; label: string; fee: Money; available: boolean; reason?: string }[];
  slots: DeliverySlot[];
  pickupTimes: string[];
  freeThreshold: Money;
  cutoffHour: number;
  cutoffPassed: boolean;
  storeAddress: string;
}

export const DELIVERY_TYPE_LABEL: Record<DeliveryType, string> = {
  SLOT: 'Giao theo khung giờ',
  PICKUP: 'Nhận tại cửa hàng',
  EXPRESS: 'Giao nhanh 2 giờ',
};

export type { ISODate };
