/**
 * CONTROLLER — truy vấn & thao tác back-office. Mỗi mutation xong thì làm mới nhóm dữ liệu liên quan
 * và báo toast; view chỉ gọi hook, không gọi service trực tiếp.
 */
import { useMutation, useQuery, useQueryClient, keepPreviousData, type QueryKey } from '@tanstack/react-query';
import { adminService } from '@/services/admin.service';
import { useToast } from '../useToast';
import { errorMessage } from '@/services/http';

export const A = adminService;

export function useAQuery<T>(key: QueryKey, fn: () => Promise<T>, opts: { enabled?: boolean; refetchInterval?: number } = {}) {
  return useQuery({ queryKey: ['admin', ...key], queryFn: fn, placeholderData: keepPreviousData, ...opts });
}

/** Mutation chuẩn: thành công → toast + invalidate 'admin'; lỗi → toast thông điệp an toàn từ BE */
export function useAMutation<V, R>(fn: (v: V) => Promise<R>, okText?: string | ((r: R) => string)) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      if (okText) toast.ok(typeof okText === 'function' ? okText(r) : okText);
    },
    onError: (e) => toast.err(errorMessage(e)),
  });
}
