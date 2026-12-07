/**
 * Điểm vào của mock API (VITE_USE_MOCK=true). http.ts gọi mockFetch thay cho fetch().
 * Trả về {status, body} giống HTTP thật; lỗi theo chuẩn {code, message, fieldErrors, traceId}.
 */
import { MockHttpError, save } from './db';
import { dispatch } from './router';
import { runJobs } from './logic/orders';
import { ensureFlashSessions } from './logic/pricing';
import './handlers/auth';
import './handlers/public';
import './handlers/articles';
import './handlers/customer';
import './handlers/admin-ops';
import './handlers/admin-biz';

const latency = () => new Promise((r) => setTimeout(r, 120 + Math.random() * 220));

export async function mockFetch(
  method: string,
  path: string,
  query: Record<string, string | number | boolean | undefined | null>,
  body: unknown,
  headers: Record<string, string>,
): Promise<{ status: number; body: unknown }> {
  await latency();
  const traceId = Math.random().toString(16).slice(2, 10);
  try {
    ensureFlashSessions();
    runJobs();
    const data = await dispatch(method, path, { query, body: body ?? {}, headers });
    save(method !== 'GET');
    return { status: method === 'POST' && data && typeof data === 'object' && 'created' in (data as object) ? 201 : 200, body: data };
  } catch (e) {
    if (e instanceof MockHttpError) {
      return { status: e.status, body: { code: e.code, message: e.message, fieldErrors: e.fieldErrors, traceId, ...(e.extra ?? {}) } };
    }
    console.error('[mock API]', method, path, e);
    return { status: 500, body: { code: 'INTERNAL', message: 'Lỗi máy chủ (mock). Vui lòng thử lại.', traceId } };
  }
}
