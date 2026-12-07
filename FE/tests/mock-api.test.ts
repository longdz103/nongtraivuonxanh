/**
 * Kiểm thử nghiệp vụ trên mock API — cùng kịch bản QA sẽ chạy với BE thật (Bruno/pytest).
 * Mã test case theo tài liệu: TC-ORD-01, TC-INV-01, TC-RC-01, TC-PAY-01/02/03, TC-SEC-01, TC-CO-02…
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { mockFetch } from '@/services/mock/server';
import { resetDb, db } from '@/services/mock/db';
import { checkoutSchema } from '@/models/order';

const H = (email?: string): Record<string, string> =>
  email ? { Authorization: `Bearer demo:${email}` } : {};
const call = (
  m: string,
  p: string,
  body?: unknown,
  headers: Record<string, string> = {},
  query: Record<string, string | number> = {},
) => mockFetch(m, p, query, body, headers);

async function firstSlot() {
  const r = await call('GET', '/api/v1/delivery/options', undefined, {}, { wardCode: 'cau-giay' });
  return (r.body as { slots: { id: string }[] }).slots[0].id;
}
async function anyInStock() {
  const r = await call('GET', '/api/v1/products', undefined, {}, { pageSize: 100, inStock: 'true' });
  const items = (r.body as { items: { id: number; slug: string; price: number; flashSale: unknown }[] })
    .items;
  return items.find((p) => !p.flashSale)!;
}
const order = (pid: number, slotId: string, extra: Record<string, unknown> = {}) => ({
  receiverName: 'Nguyễn Test',
  phone: '0912 345 678',
  provinceCode: 'HN',
  wardCode: 'cau-giay',
  street: '12 Trần Thái Tông',
  deliveryType: 'SLOT',
  slotId,
  outOfStockOption: 'REPLACE',
  paymentMethod: 'COD',
  items: [{ productId: pid, qty: 1 }],
  ...extra,
});

beforeEach(() => {
  localStorage.clear();
  resetDb();
});

describe('Đặt hàng không cần captcha / ô đồng ý', () => {
  it('đơn không có turnstileToken vẫn tạo được', async () => {
    const p = await anyInStock();
    const r = await call('POST', '/api/v1/orders', order(p.id, await firstSlot()), {
      'Idempotency-Key': 'k-no-captcha',
    });
    expect(r.status).toBe(200);
  });

  it('form thanh toán hợp lệ khi không có trường consent', () => {
    const v = checkoutSchema.safeParse({
      receiverName: 'Nguyễn Test',
      phone: '0912345678',
      provinceCode: 'HN',
      wardCode: 'cau-giay',
      street: '12 Trần Thái Tông',
      deliveryType: 'SLOT',
      slotId: 's1',
      outOfStockOption: 'REPLACE',
      paymentMethod: 'COD',
    });
    expect(v.success).toBe(true);
  });
});

describe('Catalog công khai', () => {
  it('liệt kê sản phẩm có phân trang, không lộ giá vốn (BR-INV-12)', async () => {
    const r = await call('GET', '/api/v1/products', undefined, {}, { pageSize: 10 });
    expect(r.status).toBe(200);
    const b = r.body as { items: Record<string, unknown>[]; total: number };
    expect(b.items).toHaveLength(10);
    expect(b.total).toBeGreaterThan(60);
    expect(b.items[0]).not.toHaveProperty('avgCost');
  });
  it('tìm kiếm không có kết quả trả mảng rỗng (TC-CAT-01) và payload SQL không gây lỗi (TC-SEC-03)', async () => {
    const r = await call('GET', '/api/v1/products', undefined, {}, { q: "' OR 1=1 --" });
    expect(r.status).toBe(200);
    expect((r.body as { items: unknown[] }).items).toHaveLength(0);
  });
});

describe('Đặt hàng', () => {
  it('khách vãng lai đặt COD, tra cứu bằng mã + SĐT (TC-CO-01)', async () => {
    const p = await anyInStock();
    const r = await call('POST', '/api/v1/orders', order(p.id, await firstSlot()), {
      'Idempotency-Key': 'k1',
    });
    expect(r.status).toBe(200);
    const o = (r.body as { order: { code: string; status: string } }).order;
    expect(o.status).toBe('PENDING_CONFIRMATION');
    const l = await call('POST', '/api/v1/orders/lookup', { code: o.code, phone: '0912345678' });
    expect(l.status).toBe(200);
    expect((l.body as { phoneMasked: string }).phoneMasked).toBe('09xx xxx 678');
  });
  it('gửi lại cùng Idempotency-Key chỉ ra 1 đơn (TC-ORD-01)', async () => {
    const p = await anyInStock();
    const body = order(p.id, await firstSlot());
    const a = await call('POST', '/api/v1/orders', body, { 'Idempotency-Key': 'same' });
    const b = await call('POST', '/api/v1/orders', body, { 'Idempotency-Key': 'same' });
    expect((a.body as { order: { code: string } }).order.code).toBe(
      (b.body as { order: { code: string } }).order.code,
    );
  });
  it('không bán vượt tồn: món cuối chỉ 1 đơn giữ được (TC-INV-01)', async () => {
    const s = db();
    const p = s.products.find((x) => x.key === 'hat-dieu')!;
    const avail = (await call('POST', '/api/v1/cart/quote', { items: [{ productId: p.id, qty: 99 }] }))
      .body as { lines: { maxQty: number }[] };
    const n = avail.lines[0].maxQty;
    const slot = await firstSlot();
    const res = await Promise.all(
      Array.from({ length: n + 3 }, (_, i) =>
        call('POST', '/api/v1/orders', order(p.id, slot, { phone: `09${String(10000000 + i)}` }), {
          'Idempotency-Key': `c${i}`,
        }),
      ),
    );
    expect(res.filter((r) => r.status === 200)).toHaveLength(n);
    expect(res.filter((r) => r.status === 409).length).toBe(3);
  });
  it('SĐT thứ 4 đơn COD chờ xác nhận bị 409 (TC-ORD-COD-01) và SĐT bị chặn 403 (TC-ORD-COD-02)', async () => {
    const p = await anyInStock();
    const slot = await firstSlot();
    for (let i = 0; i < 3; i++)
      expect(
        (await call('POST', '/api/v1/orders', order(p.id, slot), { 'Idempotency-Key': `p${i}` })).status,
      ).toBe(200);
    expect(
      (await call('POST', '/api/v1/orders', order(p.id, slot), { 'Idempotency-Key': 'p4' })).status,
    ).toBe(409);
    expect(
      (
        await call('POST', '/api/v1/orders', order(p.id, slot, { phone: '0399999999' }), {
          'Idempotency-Key': 'blk',
        })
      ).status,
    ).toBe(403);
  });
  it('khách khác đổi mã đơn trên URL → 404 (TC-SEC-01)', async () => {
    const r = await call('GET', '/api/v1/me/orders/DH0001', undefined, H('khach05@demo.local'));
    expect(r.status).toBe(404);
  });
});

describe('Back-office', () => {
  it('chuyển PREPARING phát hành phiếu số liên tục, xuất kho FEFO (TC-RC-01)', async () => {
    const p = await anyInStock();
    const slot = await firstSlot();
    const codes: string[] = [];
    for (const k of ['a', 'b']) {
      const r = await call(
        'POST',
        '/api/v1/orders',
        order(p.id, slot, { phone: k === 'a' ? '0911111111' : '0922222222' }),
        { 'Idempotency-Key': k },
      );
      codes.push((r.body as { order: { code: string } }).order.code);
    }
    for (const c of codes) {
      await call('POST', `/api/v1/admin/orders/${c}/status`, { to: 'CONFIRMED' }, H('banhang@demo'));
      const r = await call('POST', `/api/v1/admin/orders/${c}/status`, { to: 'PREPARING' }, H('kho@demo'));
      expect(r.status).toBe(200);
    }
    const rc = (await call('GET', '/api/v1/admin/receipts', undefined, H('admin@demo'))).body as {
      receiptNo: string;
    }[];
    const nos = rc
      .slice(0, 2)
      .map((x) => Number(x.receiptNo.split('-')[2]))
      .sort();
    expect(nos[1] - nos[0]).toBe(1);
    const issues = (await call('GET', '/api/v1/admin/reports/reconciliation', undefined, H('admin@demo')))
      .body as unknown[];
    expect(
      issues.filter(
        (i) =>
          (i as { orderCode?: string }).orderCode && codes.includes((i as { orderCode: string }).orderCode),
      ),
    ).toHaveLength(0);
  });
  it('nhân viên kho gọi API sổ quỹ → 403 (TC-AD-01); sửa phiếu → 405 (TC-RC-04)', async () => {
    expect((await call('GET', '/api/v1/admin/finance/accounts', undefined, H('kho@demo'))).status).toBe(403);
    expect((await call('PATCH', '/api/v1/admin/receipts/1', { grandTotal: 1 }, H('admin@demo'))).status).toBe(
      405,
    );
  });
});

describe('MockPay webhook', () => {
  it('thành công → PAID/CONFIRMED; webhook lặp idempotent (TC-PAY-02); sai số tiền → NEEDS_REVIEW (TC-PAY-03)', async () => {
    const p = await anyInStock();
    const slot = await firstSlot();
    const r = await call('POST', '/api/v1/orders', order(p.id, slot, { paymentMethod: 'MOCKPAY' }), {
      'Idempotency-Key': 'mp',
    });
    const ref = (r.body as { paymentRef: string }).paymentRef;
    const s1 = (await call('POST', `/api/v1/mockpay/${ref}/simulate`, { scenario: 'DUPLICATE' })).body as {
      status: string;
      webhookLog: { httpStatus: number; result: string }[];
    };
    expect(s1.status).toBe('PAID');
    expect(s1.webhookLog[1].result).toMatch(/idempotent/);
    const income = db().cash.filter((t) => t.note === ref && t.category === 'THU_BAN_HANG');
    expect(income).toHaveLength(1);
    const r2 = await call(
      'POST',
      '/api/v1/orders',
      order(p.id, slot, { paymentMethod: 'MOCKPAY', phone: '0933333333' }),
      { 'Idempotency-Key': 'mp2' },
    );
    const ref2 = (r2.body as { paymentRef: string }).paymentRef;
    const s2 = (await call('POST', `/api/v1/mockpay/${ref2}/simulate`, { scenario: 'WRONG_AMOUNT' }))
      .body as { status: string };
    expect(s2.status).toBe('NEEDS_REVIEW');
    const s3 = (await call('POST', `/api/v1/mockpay/${ref2}/simulate`, { scenario: 'BAD_SIGNATURE' }))
      .body as { webhookLog: { httpStatus: number }[] };
    expect(s3.webhookLog.at(-1)!.httpStatus).toBe(401);
  });
});

describe('Công thức (chương 25)', () => {
  it('Trứng sốt cà chua 4 người: 1 vỉ trứng, 1 túi cà chua; pantry không tick (TC-REC-01)', async () => {
    const r = (await call('GET', '/api/v1/recipes/trung-sot-ca-chua', undefined, {}, { servings: 4 }))
      .body as {
      ingredients: { displayName: string; packsNeeded: number; defaultChecked: boolean; isPantry: boolean }[];
    };
    const egg = r.ingredients.find((i) => i.displayName.startsWith('Trứng'))!;
    const tomato = r.ingredients.find((i) => i.displayName.startsWith('Cà chua'))!;
    expect(egg.packsNeeded).toBe(1);
    expect(tomato.packsNeeded).toBe(1);
    expect(r.ingredients.filter((i) => i.isPantry).every((i) => !i.defaultChecked)).toBe(true);
  });
  it('Canh chua cá lóc: cá không bán, không tick (TC-REC-02)', async () => {
    const r = (await call('GET', '/api/v1/recipes/canh-chua-ca-loc')).body as {
      ingredients: { displayName: string; state: string; defaultChecked: boolean }[];
    };
    const fish = r.ingredients.find((i) => i.displayName === 'Cá lóc')!;
    expect(fish.state).toBe('NOT_SOLD');
    expect(fish.defaultChecked).toBe(false);
  });
  it('câu hỏi chứa SĐT bị ẩn trước khi xử lý (TC-AI-05)', async () => {
    const r = (
      await call('POST', '/api/v1/ai/suggest', { question: 'tối nay nấu gì cho 4 người, gọi 0912345678' })
    ).body as { notice: string; criteria: { servings: number } };
    expect(r.notice).toMatch(/ẩn/);
    expect(r.criteria.servings).toBe(4);
  });
});
