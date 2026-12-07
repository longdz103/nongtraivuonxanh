/** CONTROLLER — hồ sơ, sổ địa chỉ, yêu thích, dữ liệu cá nhân */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accountService } from '@/services/account.service';
import type { AddressForm, ProfileForm } from '@/models/user';
import type { ID } from '@/models/common';
import { useAuth } from './useAuth';
import { authService } from '@/services/auth.service';
import type { ChangePasswordForm } from '@/models/user';

export function useAddresses() {
  const qc = useQueryClient();
  const { me } = useAuth();
  const list = useQuery({ queryKey: ['account', 'addresses'], queryFn: accountService.addresses, enabled: Boolean(me) });
  const inv = () => qc.invalidateQueries({ queryKey: ['account'] });
  return {
    list,
    create: useMutation({ mutationFn: (v: AddressForm) => accountService.createAddress(v), onSuccess: inv }),
    update: useMutation({ mutationFn: ({ id, v }: { id: ID; v: AddressForm }) => accountService.updateAddress(id, v), onSuccess: inv }),
    remove: useMutation({ mutationFn: (id: ID) => accountService.deleteAddress(id), onSuccess: inv }),
  };
}

export function useProfile() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: ProfileForm) => accountService.updateMe(v), onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }) });
}

export function useWishlist() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['account', 'wishlist'], queryFn: accountService.wishlist, enabled: Boolean(me) });
  const ids = new Set((list.data ?? []).map((p) => p.id));
  const toggle = useMutation({
    mutationFn: (id: ID) => (ids.has(id) ? accountService.removeWishlist(id) : accountService.addWishlist(id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['account', 'wishlist'] }),
  });
  return { list, has: (id: ID) => ids.has(id), toggle, enabled: Boolean(me) };
}

export function usePrivacy() {
  return {
    exportData: useMutation({ mutationFn: accountService.dataExport }),
    requestDeletion: useMutation({ mutationFn: (reason: string) => accountService.deletionRequest(reason) }),
  };
}

/** Đổi mật khẩu (thu hồi phiên ở thiết bị khác, giữ phiên hiện tại) */
export function useChangePassword() {
  return useMutation({ mutationFn: (v: ChangePasswordForm) => authService.changePassword(v, 'store') });
}
