import { http } from './http';
import type { ID } from '@/models/common';
import type { Product } from '@/models/catalog';
import type { Address, AddressForm, Me, ProfileForm } from '@/models/user';

/** SERVICE — Tài khoản khách (mục 23.4, 22.1 quyền chủ thể dữ liệu) */
export const accountService = {
  me: () => http.get<Me>('/api/v1/me'),
  updateMe: (body: ProfileForm) => http.patch<Me>('/api/v1/me', body),
  addresses: () => http.get<Address[]>('/api/v1/me/addresses'),
  createAddress: (body: AddressForm) => http.post<Address>('/api/v1/me/addresses', body),
  updateAddress: (id: ID, body: AddressForm) => http.patch<Address>(`/api/v1/me/addresses/${id}`, body),
  deleteAddress: (id: ID) => http.del<void>(`/api/v1/me/addresses/${id}`),
  /** Địa chỉ đầy đủ (không che) để điền sẵn ở checkout — chỉ chủ tài khoản */
  lastCheckoutInfo: () => http.get<Partial<AddressForm> | null>('/api/v1/me/checkout-prefill'),
  wishlist: () => http.get<Product[]>('/api/v1/me/wishlist'),
  addWishlist: (productId: ID) => http.post<void>(`/api/v1/me/wishlist/${productId}`),
  removeWishlist: (productId: ID) => http.del<void>(`/api/v1/me/wishlist/${productId}`),
  dataExport: () => http.post<Record<string, unknown>>('/api/v1/me/data-export'),
  deletionRequest: (reason: string) => http.post<{ dueAt: string }>('/api/v1/me/deletion-request', { reason }),
};
