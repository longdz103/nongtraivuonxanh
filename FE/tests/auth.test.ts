/** Đăng ký / đăng nhập / tự refresh token — chạy trên mock API, cùng hợp đồng với BE /api/v1/auth. */
import { beforeEach, describe, expect, it } from 'vitest';
import { mockFetch } from '@/services/mock/server';
import { resetDb } from '@/services/mock/db';
import { authService, initAuth } from '@/services/auth.service';
import { accountService } from '@/services/account.service';
import { ApiError } from '@/services/http';
import { KEYS, storage } from '@/lib/storage';
import type { TokenPair } from '@/models/user';

const call = (m: string, p: string, body?: unknown) => mockFetch(m, p, {}, body, {});
const REG = { fullName: 'Nguyễn An', username: 'an.nguyen', phone: '0912345678', password: 'matkhau123' };

beforeEach(() => {
  localStorage.clear();
  resetDb();
  initAuth('store');
});

describe('mock /auth', () => {
  it('đăng ký rồi đăng nhập bằng SĐT dạng khác', async () => {
    expect((await call('POST', '/api/v1/auth/register', REG)).status).toBe(201);
    const r = await call('POST', '/api/v1/auth/login', { identifier: '+84 912 345 678', password: 'matkhau123' });
    expect(r.status).toBe(200);
    expect((r.body as { user: { username: string } }).user.username).toBe('an.nguyen');
  });

  it('trùng username khác hoa thường → 409 fieldErrors.username', async () => {
    await call('POST', '/api/v1/auth/register', REG);
    const r = await call('POST', '/api/v1/auth/register', { ...REG, username: 'AN.Nguyen', phone: '0987654321' });
    expect(r.status).toBe(409);
    expect((r.body as { fieldErrors: Record<string, string> }).fieldErrors).toHaveProperty('username');
  });

  it('sai 5 lần → 423 ACCOUNT_LOCKED', async () => {
    await call('POST', '/api/v1/auth/register', REG);
    for (let i = 0; i < 5; i++) await call('POST', '/api/v1/auth/login', { identifier: 'an.nguyen', password: 'sai12345' });
    const r = await call('POST', '/api/v1/auth/login', { identifier: 'an.nguyen', password: 'matkhau123' });
    expect(r.status).toBe(423);
  });

  it('nhân viên demo đăng nhập bằng tên tài khoản', async () => {
    const r = await call('POST', '/api/v1/auth/login', { identifier: 'admin', password: 'Demo@1234' });
    expect(r.status).toBe(200);
    expect((r.body as { user: { role: string } }).user.role).toBe('admin');
  });
});

describe('authService + http', () => {
  it('login lưu phiên và GET /me dùng access token', async () => {
    await authService.register(REG, 'store');
    expect(authService.hasSession('store')).toBe(true);
    const me = await accountService.me();
    expect(me.username).toBe('an.nguyen');
  });

  function expireAccessToken() {
    const s = storage.get<{ tokens: TokenPair } | null>(KEYS.session, null)!;
    const [, uid] = s.tokens.accessToken.split(':');
    storage.set(KEYS.session, { ...s, tokens: { ...s.tokens, accessToken: `mock:${uid}:1:hethan` } });
  }

  it('http tự refresh khi access token hết hạn rồi thử lại 1 lần', async () => {
    await authService.register(REG, 'store');
    expireAccessToken();
    const me = await accountService.me();
    expect(me.username).toBe('an.nguyen');
  });

  it('hai request 401 đồng thời chỉ refresh 1 lần (nếu refresh 2 lần, lần 2 bị coi là dùng lại token và cả phiên bị huỷ)', async () => {
    await authService.register(REG, 'store');
    expireAccessToken();
    const [a, b] = await Promise.all([accountService.me(), accountService.me()]);
    expect(a.username).toBe('an.nguyen');
    expect(b.username).toBe('an.nguyen');
  });

  it('refresh thất bại → phiên bị xoá, lỗi 401', async () => {
    await authService.register(REG, 'store');
    const s = storage.get<{ tokens: TokenPair } | null>(KEYS.session, null)!;
    storage.set(KEYS.session, { tokens: { ...s.tokens, accessToken: 'mock:1:1:x', refreshToken: 'khong-ton-tai' } });
    await expect(accountService.me()).rejects.toBeInstanceOf(ApiError);
    expect(authService.hasSession('store')).toBe(false);
  });

  it('đăng xuất thu hồi refresh token', async () => {
    await authService.register(REG, 'store');
    const rt = storage.get<{ tokens: TokenPair } | null>(KEYS.session, null)!.tokens.refreshToken;
    await authService.signOut('store');
    expect(authService.hasSession('store')).toBe(false);
    expect((await call('POST', '/api/v1/auth/refresh', { refreshToken: rt })).status).toBe(401);
  });
});

describe('admin tạo nhân viên (mock)', () => {
  it('tạo bằng tên TK + SĐT + mật khẩu tạm rồi nhân viên đăng nhập được', async () => {
    const A = { Authorization: 'Bearer demo:admin@demo' };
    const body = { fullName: 'Kho Một', username: 'kho1', phone: '0900000002', role: 'warehouse', tempPassword: 'tam12345' };
    const r = await mockFetch('POST', '/api/v1/admin/staff', {}, body, A);
    expect(r.status).toBe(201);
    expect((await mockFetch('POST', '/api/v1/admin/staff', {}, body, A)).status).toBe(409);
    const l = await call('POST', '/api/v1/auth/login', { identifier: 'kho1', password: 'tam12345' });
    expect((l.body as { user: { role: string } }).user.role).toBe('warehouse');
  });
});
