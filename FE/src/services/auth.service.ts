/**
 * SERVICE — Đăng nhập tự quản qua BE /api/v1/auth (không dùng Supabase).
 *  - Khách: tên tài khoản hoặc SĐT + mật khẩu, hoặc Google (ID token từ Google Identity Services).
 *  - Nhân viên: đăng nhập ở CÙNG trang /dang-nhap với khách; tài khoản không phải customer → phiên lưu cho back-office.
 *  - Cặp token lưu trong localStorage, tách riêng cửa hàng và back-office. http.ts tự refresh khi gặp 401.
 * Vai trò KHÔNG đọc từ token; luôn hỏi GET /api/v1/me (vai trò từ MySQL).
 */
import { KEYS, storage } from '@/lib/storage';
import { http, setAuthHandlers } from './http';
import type { AuthResult, ChangePasswordForm, RegisterForm, TokenPair } from '@/models/user';

export type Scope = 'store' | 'admin';
interface Session {
  tokens?: TokenPair;
  demo?: string;
}

const key = (scope: Scope) => (scope === 'admin' ? KEYS.adminSession : KEYS.session);
const read = (scope: Scope) => storage.get<Session | null>(key(scope), null);
const CHANGE_EVENT = 'vx-auth-change';

function write(scope: Scope, s: Session | null) {
  if (s) storage.set(key(scope), s);
  else storage.remove(key(scope));
  try {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    /* môi trường không có window */
  }
}

async function refresh(scope: Scope): Promise<string | null> {
  const s = read(scope);
  if (!s?.tokens) return null;
  try {
    const tokens = await http.post<TokenPair>('/api/v1/auth/refresh', { refreshToken: s.tokens.refreshToken });
    write(scope, { tokens });
    return tokens.accessToken;
  } catch {
    write(scope, null); // refresh hỏng/hết hạn/bị thu hồi → đăng xuất
    return null;
  }
}

export function initAuth(scope: Scope) {
  setAuthHandlers({
    getToken: () => {
      const s = read(scope);
      return s?.tokens?.accessToken ?? (s?.demo ? `demo:${s.demo}` : null);
    },
    refresh: () => refresh(scope),
  });
}

function save(scope: Scope, r: AuthResult): AuthResult {
  write(scope, { tokens: r.tokens });
  return r;
}

export const authService = {
  async register(form: Pick<RegisterForm, 'fullName' | 'username' | 'phone' | 'password'> & { email?: string | null }, scope: Scope = 'store') {
    const body = {
      fullName: form.fullName.trim(),
      username: form.username.trim().toLowerCase(),
      phone: form.phone,
      password: form.password,
      email: form.email?.trim() || null,
    };
    return save(scope, await http.post<AuthResult>('/api/v1/auth/register', body));
  },

  /** Trang đăng nhập chung: nhân viên (role khác customer) được lưu phiên back-office thay vì phiên cửa hàng */
  async login(identifier: string, password: string, scope: Scope = 'store') {
    const r = await http.post<AuthResult>('/api/v1/auth/login', { identifier: identifier.trim(), password });
    if (scope === 'store' && r.user.role !== 'customer') {
      write('store', null);
      return save('admin', r);
    }
    return save(scope, r);
  },

  async loginWithGoogle(idToken: string, scope: Scope = 'store') {
    return save(scope, await http.post<AuthResult>('/api/v1/auth/google', { idToken }));
  },

  async changePassword(form: ChangePasswordForm, scope: Scope = 'store') {
    const refreshToken = read(scope)?.tokens?.refreshToken ?? null;
    await http.post<void>('/api/v1/auth/change-password', {
      currentPassword: form.currentPassword,
      newPassword: form.newPassword,
      refreshToken,
    });
  },

  async signOut(scope: Scope) {
    const rt = read(scope)?.tokens?.refreshToken;
    write(scope, null);
    if (rt) await http.post<void>('/api/v1/auth/logout', { refreshToken: rt }).catch(() => undefined);
  },

  hasSession(scope: Scope): boolean {
    const s = read(scope);
    return Boolean(s?.tokens || s?.demo);
  },

  /** Đăng nhập/đăng xuất ở tab này hoặc tab khác */
  onChange(cb: () => void) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEYS.session || e.key === KEYS.adminSession) cb();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(CHANGE_EVENT, cb);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CHANGE_EVENT, cb);
    };
  },
};
