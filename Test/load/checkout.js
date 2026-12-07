/**
 * Kịch bản tải tối thiểu (mục 10.3) — chạy với BE thật (không chạy với mock trong trình duyệt).
 *   k6 run load/checkout.js                         # mặc định http://127.0.0.1:8000/api/v1
 *   k6 run -e BASE=https://<render>.onrender.com/api/v1 load/checkout.js
 *   k6 run -e SCENARIO=lastitem load/checkout.js    # TC-INV-01: nhiều người tranh SKU cuối
 *
 * Ngưỡng (QA/test-plan.md mục 5): p95 đọc ≤ 300ms, p95 tạo đơn ≤ 800ms, lỗi < 1%.
 * Free tier Render/Aiven yếu: chạy staging tối đa 20 VU, báo trước nhóm.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const BASE = __ENV.BASE || 'http://127.0.0.1:8000/api/v1';
const SCENARIO = __ENV.SCENARIO || 'browse';
const LAST_ITEM_PRODUCT = Number(__ENV.PRODUCT_ID || 1);
const ordersOk = new Counter('orders_created');

export const options = {
  scenarios:
    SCENARIO === 'lastitem'
      ? { lastitem: { executor: 'per-vu-iterations', vus: 20, iterations: 1, maxDuration: '1m' } }
      : {
          browse: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '1m', target: 20 }, { duration: '3m', target: 20 }, { duration: '1m', target: 0 }] },
        },
  thresholds: {
    'http_req_failed{kind:read}': ['rate<0.01'],
    'http_req_duration{kind:read}': ['p(95)<300'],
    'http_req_duration{kind:order}': ['p(95)<800'],
  },
};

const json = { headers: { 'Content-Type': 'application/json' } };
const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => ((Math.random() * 16) | (c === 'x' ? 0 : 8)).toString(16));
const phone = () => '09' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');

function placeOrder(productId) {
  const body = {
    receiverName: 'Khách tải thử', phone: phone(), provinceCode: 'HN', wardCode: 'cau-giay', street: '1 Test',
    deliveryType: 'PICKUP', pickupTime: 'Hôm nay 18:00', outOfStockOption: 'REMOVE', paymentMethod: 'COD',
    items: [{ productId, qty: 1 }], consent: true, turnstileToken: 'load-test',
  };
  const r = http.post(`${BASE}/orders`, JSON.stringify(body), { headers: { ...json.headers, 'Idempotency-Key': uuid() }, tags: { kind: 'order' } });
  if (r.status === 201 || r.status === 200) ordersOk.add(1);
  return r;
}

export default function () {
  if (SCENARIO === 'lastitem') {
    const r = placeOrder(LAST_ITEM_PRODUCT);
    check(r, { 'chỉ 2xx hoặc 409 hết hàng': (x) => [200, 201, 409].includes(x.status) });
    return;
  }
  const tag = { tags: { kind: 'read' } };
  check(http.get(`${BASE}/categories`, tag), { 'categories 200': (r) => r.status === 200 });
  check(http.get(`${BASE}/products?page=1&pageSize=20`, tag), { 'products 200': (r) => r.status === 200 });
  check(http.get(`${BASE}/flash-sales/current`, tag), { 'flash 200': (r) => r.status === 200 });
  http.post(`${BASE}/cart/quote`, JSON.stringify({ items: [{ productId: 1, qty: 2 }, { productId: 2, qty: 1 }] }), { ...json, ...tag });
  sleep(1 + Math.random() * 2);
  if (Math.random() < 0.1) placeOrder(1 + Math.floor(Math.random() * 20));
}

export function handleSummary(data) {
  const created = data.metrics.orders_created ? data.metrics.orders_created.values.count : 0;
  return { stdout: `\nĐơn tạo thành công: ${created}\n` + (SCENARIO === 'lastitem' ? `(TC-INV-01: phải ≤ tồn khả dụng của sản phẩm ${LAST_ITEM_PRODUCT})\n` : '') };
}
