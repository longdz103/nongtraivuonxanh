import { z } from 'zod';
import type { ID, ISODate } from './common';
import { isValidPhone, normalizePhone } from '@/lib/phone';

export type Role = 'customer' | 'sales' | 'warehouse' | 'admin';
export const ROLE_LABEL: Record<Role, string> = {
  customer: 'Khách hàng',
  sales: 'Nhân viên bán hàng',
  warehouse: 'Nhân viên kho',
  admin: 'Quản trị viên',
};

/** Hồ sơ đọc từ GET /api/v1/me — vai trò LUÔN lấy từ MySQL, không từ user_metadata (mục 23.2) */
export interface Me {
  id: ID;
  username?: string | null;
  email: string | null;
  fullName: string;
  avatarUrl?: string | null;
  role: Role;
  status: 'active' | 'blocked';
  phone?: string | null;
  createdAt: ISODate;
  analyticsConsent: boolean;
  /** false với tài khoản chỉ đăng nhập Google → ẩn ô đổi mật khẩu */
  hasPassword?: boolean;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
export interface AuthResult {
  tokens: TokenPair;
  user: Me;
}

/** Quy tắc khớp BE app/core/auth_tokens.py */
export const USERNAME_RE = /^[a-z0-9._]{3,32}$/;
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;
const PASSWORD_MSG = 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số';

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Nhập tên tài khoản hoặc số điện thoại'),
  password: z.string().min(1, 'Nhập mật khẩu'),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nhập họ tên').max(80),
    username: z
      .string()
      .trim()
      .transform((v) => v.toLowerCase())
      .refine((v) => USERNAME_RE.test(v), 'Tên tài khoản 3–32 ký tự: chữ không dấu, số, dấu chấm, gạch dưới'),
    phone: z
      .string()
      .trim()
      .refine((v) => isValidPhone(normalizePhone(v)), 'Số điện thoại chưa đúng'),
    email: z.union([z.literal(''), z.email('Email chưa đúng')]),
    password: z.string().regex(PASSWORD_RE, PASSWORD_MSG),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Mật khẩu nhập lại không khớp' });
export type RegisterForm = z.input<typeof registerSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Nhập mật khẩu hiện tại'),
    newPassword: z.string().regex(PASSWORD_RE, PASSWORD_MSG),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Mật khẩu nhập lại không khớp' });
export type ChangePasswordForm = z.infer<typeof changePasswordSchema>;

export interface Address {
  id: ID;
  receiverName: string;
  phone: string; // đã che khi hiển thị ở danh sách
  provinceCode: string;
  provinceName: string;
  wardCode: string;
  wardName: string;
  street: string;
  isDefault: boolean;
}

export const addressSchema = z.object({
  receiverName: z.string().trim().min(2, 'Nhập tên người nhận').max(80),
  phone: z
    .string()
    .trim()
    .refine((v) => isValidPhone(normalizePhone(v)), 'Số điện thoại chưa đúng'),
  provinceCode: z.string().min(1, 'Chọn tỉnh/thành'),
  wardCode: z.string().min(1, 'Chọn phường/xã'),
  street: z.string().trim().min(4, 'Nhập số nhà, tên đường').max(160),
  isDefault: z.boolean(),
});
export type AddressForm = z.infer<typeof addressSchema>;

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Nhập họ tên').max(80),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || isValidPhone(normalizePhone(v)), 'Số điện thoại chưa đúng'),
  analyticsConsent: z.boolean(),
});
export type ProfileForm = z.infer<typeof profileSchema>;
