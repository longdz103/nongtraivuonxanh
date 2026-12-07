/** Bộ định tuyến nhỏ cho mock API: khớp METHOD + đường dẫn /api/v1/... giống FastAPI router */
import { db, fail, save } from './db';
import type { TUser } from './types';
import type { Me, Role } from '@/models/user';

export interface Ctx {
  params: Record<string, string>;
  query: Record<string, string | number | boolean | undefined | null>;
  body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  headers: Record<string, string>;
  user: TUser | null;
}
type Handler = (c: Ctx) => unknown | Promise<unknown>;

const routes: { method: string; re: RegExp; keys: string[]; handler: Handler }[] = [];

export function route(method: string, pattern: string, handler: Handler) {
  const keys: string[] = [];
  const re = new RegExp(
    '^' + pattern.replace(/\//g, '\\/').replace(/:(\w+)/g, (_m, k) => (keys.push(k), '([^/]+)')) + '$',
  );
  routes.push({ method, re, keys, handler });
}

/**
 * Token mock:
 *  - "mock:<userId>:<hết hạn ms>:<ngẫu nhiên>" — access token do /auth/* cấp (giống JWT 30 phút của BE)
 *  - "demo:<email>" — chọn nhanh tài khoản mẫu; khách lần đầu → tạo user role customer (TC-AUTH-S01)
 *  - JWT của BE thật (chế độ lai VITE_REAL_API): đọc sub + exp; chữ ký do BE kiểm ở /auth và /me
 */
export function resolveUser(headers: Record<string, string>): TUser | null {
  const auth = headers.Authorization ?? headers.authorization;
  if (!auth) return null;
  const token = auth.replace(/^Bearer\s+/i, '');
  if (token.split('.').length === 3) {
    const claims = decodeJwt(token);
    if (!claims || !(Number(claims.exp) * 1000 > Date.now())) fail(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
    const found = db().users.find((x) => x.id === Number(claims!.sub));
    if (!found) fail(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
    return found!;
  }
  if (token.startsWith('mock:')) {
    const [, uid, exp] = token.split(':');
    if (!(Number(exp) > Date.now())) fail(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
    const found = db().users.find((x) => x.id === Number(uid));
    if (!found) fail(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
    return found!;
  }
  if (!token.startsWith('demo:')) fail(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
  const email = token.slice(5);
  const s = db();
  let u = s.users.find((x) => x.email === email);
  if (!u) {
    if (!email.includes('@')) fail(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ');
    s.seq.users = (s.seq.users ?? 0) + 1;
    u = { id: s.seq.users, email, fullName: email.split('@')[0], role: 'customer', status: 'active', createdAt: new Date().toISOString(), analyticsConsent: false };
    s.users.push(u);
  }
  return u;
}

function decodeJwt(token: string): { sub?: string; exp?: number } | null {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=')));
  } catch {
    return null;
  }
}

/** Chép user từ BE thật vào mock DB (cùng id) để các API còn chạy mock nhận ra người đăng nhập */
export function syncMockUser(u: Pick<Me, 'id' | 'fullName' | 'role' | 'status'> & Partial<Me>) {
  const s = db();
  const fields = {
    username: u.username ?? undefined,
    email: u.email ?? '',
    fullName: u.fullName,
    role: u.role,
    status: u.status,
    phone: u.phone ?? undefined,
  };
  const i = s.users.findIndex((x) => x.id === Number(u.id));
  if (i >= 0) s.users[i] = { ...s.users[i], ...fields, passwordHash: undefined };
  else s.users.push({ id: Number(u.id), ...fields, createdAt: new Date().toISOString(), analyticsConsent: false });
  s.seq.users = Math.max(s.seq.users ?? 0, Number(u.id));
  save(true);
}

export function requireUser(c: Ctx): TUser {
  if (!c.user) fail(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập');
  // Tài khoản bị khóa → 403 ngay request kế tiếp (TC-AUTH-S07)
  if (c.user!.status === 'blocked') fail(403, 'ACCOUNT_BLOCKED', 'Tài khoản đã bị khóa');
  return c.user!;
}

/** Deny-by-default: kiểm tra vai trò ở mọi endpoint quản trị (mục 3.1) */
export function requireRole(c: Ctx, roles: Role[]): TUser {
  const u = requireUser(c);
  if (!roles.includes(u.role)) fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
  return u;
}

export async function dispatch(method: string, path: string, ctx: Omit<Ctx, 'params' | 'user'>) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = path.match(r.re);
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    // Đọc token LƯỜI như FastAPI: chỉ route nào dùng c.user mới kiểm tra (để /auth/refresh chạy được khi access token đã hết hạn)
    const c = { ...ctx, params } as Ctx;
    let cached: { user: TUser | null } | null = null;
    Object.defineProperty(c, 'user', {
      get: () => (cached ??= { user: resolveUser(ctx.headers) }).user,
      enumerable: true,
    });
    return r.handler(c);
  }
  return fail(404, 'NOT_FOUND', `Không có API ${method} ${path} (mock)`);
}

export function paginate<T>(items: T[], page = 1, pageSize = 20) {
  const p = Math.max(1, Number(page) || 1);
  const ps = Math.min(100, Math.max(1, Number(pageSize) || 20));
  return { items: items.slice((p - 1) * ps, p * ps), page: p, pageSize: ps, total: items.length };
}

/** Giới hạn tần suất đơn giản: n lần / cửa sổ (tra cứu đơn 10/giờ, AI 10/giờ) */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const s = db();
  const now = Date.now();
  const hits = (s.rate[key] ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    const retry = Math.ceil((windowMs - (now - hits[0])) / 1000);
    fail(429, 'RATE_LIMITED', `Bạn thao tác quá nhiều lần. Thử lại sau ${Math.ceil(retry / 60)} phút.`, undefined, { retryAfterSeconds: retry });
  }
  hits.push(now);
  s.rate[key] = hits;
}
