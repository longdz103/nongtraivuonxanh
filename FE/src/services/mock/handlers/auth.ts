/** Mock /api/v1/auth — cùng hợp đồng và mã lỗi với BE app/services/auth_service.py */
import { db, fail, nowIso } from '../db';
import { rateLimit, requireUser, route } from '../router';
import type { TUser } from '../types';
import { isValidPhone, normalizePhone } from '@/lib/phone';
import { PASSWORD_RE, USERNAME_RE } from '@/models/user';

const ACCESS_TTL_S = 30 * 60;
const REFRESH_TTL_MS = 30 * 24 * 3600_000;
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60_000;
const INVALID = () => fail(401, 'INVALID_CREDENTIALS', 'Sai tài khoản hoặc mật khẩu');
const rand = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

async function sha256(text: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const hashPassword = async (raw: string) => `sha256:${await sha256(raw)}`;
async function verifyPassword(raw: string, stored?: string): Promise<boolean> {
  if (!stored) return false;
  if (stored.startsWith('plain:')) return stored.slice(6) === raw;
  return stored === (await hashPassword(raw));
}

function authUser(u: TUser) {
  return {
    id: u.id,
    username: u.username ?? null,
    fullName: u.fullName,
    phone: u.phone ?? null,
    email: u.email || null,
    role: u.role,
    status: u.status,
    createdAt: u.createdAt ?? nowIso(),
    analyticsConsent: Boolean(u.analyticsConsent),
    hasPassword: Boolean(u.passwordHash),
  };
}

function issue(u: TUser) {
  const s = db();
  const refreshToken = rand();
  s.refreshTokens.push({ token: refreshToken, userId: u.id, expiresAt: new Date(Date.now() + REFRESH_TTL_MS).toISOString() });
  return { accessToken: `mock:${u.id}:${Date.now() + ACCESS_TTL_S * 1000}:${rand()}`, refreshToken, expiresIn: ACCESS_TTL_S };
}
const out = (u: TUser) => ({ tokens: issue(u), user: authUser(u) });

function ensureActive(u: TUser) {
  if (u.status !== 'active') fail(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khoá. Vui lòng liên hệ cửa hàng.');
}

function conflicts(username: string, phone: string, email: string | null) {
  const s = db();
  const fe: Record<string, string> = {};
  if (s.users.some((u) => u.username?.toLowerCase() === username)) fe.username = 'Tên tài khoản đã được dùng';
  if (s.users.some((u) => u.phone === phone)) fe.phone = 'Số điện thoại đã được đăng ký';
  if (email && s.users.some((u) => u.email?.toLowerCase() === email)) fe.email = 'Email đã được đăng ký';
  return fe;
}

route('POST', '/api/v1/auth/register', async (c) => {
  rateLimit('register', 10, 60_000);
  const b = c.body ?? {};
  const fullName = String(b.fullName ?? '').trim();
  const username = String(b.username ?? '').trim().toLowerCase();
  const phone = normalizePhone(String(b.phone ?? ''));
  const email = String(b.email ?? '').trim().toLowerCase() || null;
  const password = String(b.password ?? '');
  const fe: Record<string, string> = {};
  if (fullName.length < 2 || fullName.length > 80) fe.fullName = 'Nhập họ tên (2–80 ký tự)';
  if (!USERNAME_RE.test(username)) fe.username = 'Tên tài khoản 3–32 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch dưới';
  if (!isValidPhone(phone)) fe.phone = 'Số điện thoại di động chưa đúng';
  if (!PASSWORD_RE.test(password)) fe.password = 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số';
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fe.email = 'Email chưa đúng';
  if (Object.keys(fe).length) fail(422, 'VALIDATION_ERROR', 'Dữ liệu chưa hợp lệ', fe);
  const cf = conflicts(username, phone, email);
  if (Object.keys(cf).length) fail(409, 'CONFLICT', 'Thông tin đã được dùng cho tài khoản khác', cf);
  const s = db();
  s.seq.users = (s.seq.users ?? 0) + 1;
  const u: TUser = {
    id: s.seq.users, username, phone, email: email ?? '', fullName, role: 'customer', status: 'active',
    passwordHash: await hashPassword(password), createdAt: nowIso(), analyticsConsent: false, failedLogins: 0,
  };
  s.users.push(u);
  return { created: true, ...out(u) };
});

route('POST', '/api/v1/auth/login', async (c) => {
  rateLimit('login', 10, 60_000);
  const ident = String(c.body?.identifier ?? '').trim();
  const s = db();
  const u = isValidPhone(normalizePhone(ident))
    ? s.users.find((x) => x.phone === normalizePhone(ident))
    : s.users.find((x) => x.username?.toLowerCase() === ident.toLowerCase());
  if (!u || !u.passwordHash) return INVALID();
  if (u.lockedUntil && Date.parse(u.lockedUntil) > Date.now())
    fail(423, 'ACCOUNT_LOCKED', `Bạn nhập sai quá ${MAX_FAILED} lần. Vui lòng thử lại sau 15 phút.`);
  if (!(await verifyPassword(String(c.body?.password ?? ''), u.passwordHash))) {
    u.failedLogins = (u.failedLogins ?? 0) + 1;
    if (u.failedLogins >= MAX_FAILED) {
      u.lockedUntil = new Date(Date.now() + LOCK_MS).toISOString();
      u.failedLogins = 0;
    }
    return INVALID();
  }
  ensureActive(u);
  u.failedLogins = 0;
  u.lockedUntil = undefined;
  return out(u);
});

/** Mock không xác minh token Google thật: đăng nhập vào khach@demo */
route('POST', '/api/v1/auth/google', () => {
  const u = db().users.find((x) => x.email === 'khach@demo');
  if (!u) return fail(503, 'GOOGLE_DISABLED', 'Đăng nhập Google chưa được bật');
  ensureActive(u);
  return out(u);
});

route('POST', '/api/v1/auth/refresh', (c) => {
  const s = db();
  const row = s.refreshTokens.find((r) => r.token === String(c.body?.refreshToken ?? ''));
  if (!row) return fail(401, 'INVALID_REFRESH_TOKEN', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  if (row.revoked) {
    s.refreshTokens.forEach((r) => r.userId === row.userId && (r.revoked = true));
    return fail(401, 'TOKEN_REUSED', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  }
  if (Date.parse(row.expiresAt) <= Date.now()) return fail(401, 'INVALID_REFRESH_TOKEN', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  const u = s.users.find((x) => x.id === row.userId);
  if (!u) return fail(401, 'INVALID_REFRESH_TOKEN', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  ensureActive(u);
  row.revoked = true;
  return issue(u);
});

route('POST', '/api/v1/auth/logout', (c) => {
  const s = db();
  s.refreshTokens = s.refreshTokens.filter((r) => r.token !== String(c.body?.refreshToken ?? ''));
  return undefined;
});

route('POST', '/api/v1/auth/change-password', async (c) => {
  const u = requireUser(c);
  if (!(await verifyPassword(String(c.body?.currentPassword ?? ''), u.passwordHash))) fail(400, 'WRONG_PASSWORD', 'Mật khẩu hiện tại không đúng');
  const np = String(c.body?.newPassword ?? '');
  if (!PASSWORD_RE.test(np)) fail(422, 'VALIDATION_ERROR', 'Dữ liệu chưa hợp lệ', { newPassword: 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số' });
  u.passwordHash = await hashPassword(np);
  const keep = c.body?.refreshToken ?? null;
  const s = db();
  s.refreshTokens = s.refreshTokens.filter((r) => r.userId !== u.id || r.token === keep);
  return undefined;
});

