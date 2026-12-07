/**
 * SERVICE — lớp gọi HTTP duy nhất của FE.
 *  - Gắn Authorization: Bearer <access token do BE /auth cấp>; gặp 401 → refresh 1 lần (dùng chung cho mọi request đang chờ) rồi thử lại
 *  - Gắn Idempotency-Key cho lệnh tạo đơn (TC-ORD-01)
 *  - Chuẩn hóa lỗi {code, message, fieldErrors, traceId} thành ApiError (mục 7.5)
 *  - Tự thử lại khi máy chủ Render đang khởi động (502/503/504 hoặc mất kết nối)
 *  - VITE_USE_MOCK=true → chuyển request sang mock API chạy trong trình duyệt (cùng hợp đồng)
 *  - VITE_REAL_API=true (kèm mock) → mọi API trừ /admin/* gọi BE thật; user BE được chép sang mock để API quản trị (mock) nhận token
 */
import { env } from '@/config/env';
import type { ApiErrorBody } from '@/models/common';
import { serverStatus } from './serverStatus';

export class ApiError extends Error {
  status: number;
  code: string;
  fieldErrors?: Record<string, string>;
  traceId?: string;
  retryAfterSeconds?: number;
  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.message || 'Có lỗi xảy ra, vui lòng thử lại.');
    this.status = status;
    this.code = body.code || `HTTP_${status}`;
    this.fieldErrors = body.fieldErrors;
    this.traceId = body.traceId;
    this.retryAfterSeconds = body.retryAfterSeconds;
  }
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface AuthHandlers {
  /** access token hiện tại (hoặc token demo) */
  getToken: () => string | null;
  /** đổi refresh token lấy access token mới; trả null nếu không làm mới được (phiên đã bị xoá) */
  refresh: () => Promise<string | null>;
}
let auth: AuthHandlers = { getToken: () => null, refresh: async () => null };
export function setAuthHandlers(h: AuthHandlers) {
  auth = h;
}

/**
 * Single-flight: nhiều request cùng gặp 401 chỉ gọi /auth/refresh MỘT lần. Gọi hai lần với cùng refresh token
 * sẽ bị BE coi là dùng lại token (TOKEN_REUSED) và huỷ toàn bộ phiên.
 */
let refreshing: Promise<string | null> | null = null;
function refreshOnce(): Promise<string | null> {
  refreshing ??= auth.refresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

function buildQuery(q?: RequestOptions['query']): string {
  if (!q) return '';
  const p = new URLSearchParams();
  Object.entries(q).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : '';
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const token = auth.getToken();
  try {
    return await send<T>(method, path, opts, token);
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401 || !token || path.startsWith('/api/v1/auth/')) throw err;
    const fresh = await refreshOnce();
    if (!fresh) throw err;
    return send<T>(method, path, opts, fresh);
  }
}

/** Phần BE đã làm thật: toàn bộ cửa hàng, giỏ, đơn, thanh toán, tài khoản, đăng nhập — trừ quản trị */
const isRealAuthPath = (_method: string, path: string) => !path.startsWith('/api/v1/admin/');

async function send<T>(method: string, path: string, opts: RequestOptions, token: string | null): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...(opts.headers ?? {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;

  const hybrid = env.useMock && env.realAuth && isRealAuthPath(method, path);
  if (env.useMock && !hybrid) {
    const { mockFetch } = await import('./mock/server');
    const res = await mockFetch(method, path, opts.query ?? {}, opts.body, headers);
    if (res.status >= 400) throw new ApiError(res.status, res.body as ApiErrorBody);
    return res.body as T;
  }

  const url = `${env.apiBaseUrl}${path}${buildQuery(opts.query)}`;
  const retriable = method === 'GET' || Boolean(opts.idempotencyKey);
  const maxAttempts = retriable ? 4 : 1;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        headers: opts.body !== undefined ? { ...headers, 'Content-Type': 'application/json' } : headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: opts.signal,
      });
      if ([502, 503, 504].includes(res.status) && attempt < maxAttempts) {
        serverStatus.set('waking');
        await sleep(2500 * attempt);
        continue;
      }
      serverStatus.set('ok');
      if (res.status === 204) return undefined as T;
      const text = await res.text();
      const data = text ? JSON.parse(text) : undefined;
      if (!res.ok) throw new ApiError(res.status, data ?? {});
      if (hybrid) await syncToMock(path, data);
      return data as T;
    } catch (err) {
      if (err instanceof ApiError || (err as Error).name === 'AbortError') throw err;
      if (attempt < maxAttempts) {
        serverStatus.set('waking');
        await sleep(2500 * attempt);
      }
    }
  }
  serverStatus.set('down');
  throw new ApiError(0, { code: 'NETWORK', message: 'Không kết nối được máy chủ. Vui lòng thử lại sau ít phút.' });
}

/** Chép user BE sang mock DB để token BE dùng được với các API còn chạy mock */
async function syncToMock(path: string, data: unknown) {
  const user = path === '/api/v1/me' ? data : (data as { user?: unknown } | undefined)?.user;
  if (!user || typeof user !== 'object' || !('id' in user)) return;
  const { syncMockUser } = await import('./mock/router');
  syncMockUser(user as Parameters<typeof syncMockUser>[0]);
}

export const http = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>('GET', path, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('POST', path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('PUT', path, { ...opts, body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('PATCH', path, { ...opts, body }),
  del: <T>(path: string, opts?: RequestOptions) => request<T>('DELETE', path, opts),
};

/**
 * Chế độ lai: gọi trước /health/live khi mở web để BE (Render free ngủ sau 15 phút) kịp thức dậy
 * trước lúc người dùng bấm Đăng nhập. Không chờ, không báo lỗi.
 */
export function wakeBackend() {
  if (!env.useMock || !env.realAuth) return;
  fetch(`${env.apiBaseUrl}/api/v1/health/live`).catch(() => undefined);
}

/** Thông điệp an toàn cho người dùng */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Có lỗi xảy ra, vui lòng thử lại.';
}
