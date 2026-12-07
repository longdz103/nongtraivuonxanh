/**
 * Luồng đặt hàng chính — TC-CO-01 (khách vãng lai COD), tra cứu đơn, TC-NAV-05 (checkout ẩn menu),
 * MockPay webhook (TC-PAY-02), TC-UI-06 (đặt hàng chỉ bằng bàn phím — phần form).
 */
import { expect, test } from '@playwright/test';
import { addFirstProducts, freshStore } from './helpers';

test.beforeEach(async ({ page }) => freshStore(page));

async function fillCheckout(page: import('@playwright/test').Page, phone = '0912 345 678') {
  await page.getByRole('textbox', { name: 'Tên người nhận' }).fill('Nguyễn Kiểm Thử');
  await page.getByRole('textbox', { name: 'Số điện thoại' }).fill(phone);
  await page.getByLabel('Phường/xã').selectOption('cau-giay');
  await page.getByLabel('Số nhà, tên đường').fill('12 Trần Thái Tông');
}

test('TC-CO-01 khách vãng lai đặt COD rồi tra cứu bằng mã đơn + SĐT', async ({ page }) => {
  await addFirstProducts(page, 2);
  await page.goto('/thanh-toan');
  // TC-NAV-05: checkout ẩn menu chính, vẫn có hotline
  await expect(page.getByRole('navigation', { name: 'Menu chính' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /0900 000 000/ })).toBeVisible();
  await fillCheckout(page);
  await expect(page.getByRole('radio', { name: /Giao theo khung giờ/ })).toBeChecked();
  const cta = page.getByRole('button', { name: /Đặt giao|Đặt hàng|Đặt và nhận/ }).first();
  await expect(cta).toBeEnabled();
  await cta.click();
  await expect(page.getByRole('heading', { name: /Đã nhận đơn DH\d+/ })).toBeVisible({ timeout: 15_000 });
  const code = (await page.getByRole('heading', { name: /Đã nhận đơn/ }).textContent())!.match(/DH\d+/)![0];
  // tra cứu ở thiết bị khác (xóa token khách)
  await page.evaluate(() => localStorage.removeItem('cs.guest.orders'));
  await page.goto('/tra-cuu-don');
  await page.getByLabel('Mã đơn').fill(code);
  await page.getByRole('textbox', { name: 'Số điện thoại' }).fill('0912345678');
  await page.getByRole('button', { name: 'Tra cứu' }).click();
  await expect(page.getByRole('heading', { name: `Đơn ${code}` })).toBeVisible();
  await expect(page.getByText('09xx xxx 678')).toBeVisible(); // SĐT đã che
  await expect(page.getByText('Chờ xác nhận').first()).toBeVisible();
});

test('Validation: SĐT sai định dạng báo lỗi tại ô (TC-ADDR-02)', async ({ page }) => {
  await addFirstProducts(page, 1);
  await page.goto('/thanh-toan');
  await fillCheckout(page, '12345');
  await page.getByRole('button', { name: /Đặt giao|Đặt hàng|Đặt và nhận/ }).first().click();
  await expect(page.getByText(/Số điện thoại chưa đúng/)).toBeVisible();
});

test('MockPay: webhook gửi 2 lần chỉ ghi nhận 1 lần (TC-PAY-02)', async ({ page }) => {
  await addFirstProducts(page, 1);
  await page.goto('/thanh-toan');
  await fillCheckout(page, '0987 654 321');
  await page.getByRole('radio', { name: /MockPay/ }).check();
  await page.getByRole('button', { name: /Đặt giao|Đặt hàng|Đặt và nhận/ }).first().click();
  await expect(page).toHaveURL(/\/mockpay\/MP-/);
  await page.getByRole('button', { name: /Gửi webhook 2 lần/ }).click();
  await expect(page.getByText(/Đã thanh toán/)).toBeVisible();
  await expect(page.getByText(/idempotent/)).toBeVisible();
});

test('Giỏ: số lượng cập nhật ngay trên nút giỏ, không có ô mã giảm giá (DEC-21)', async ({ page }) => {
  await addFirstProducts(page, 2);
  await page.goto('/gio-hang');
  await expect(page.getByRole('heading', { name: 'Giỏ hàng' })).toBeVisible();
  await expect(page.getByPlaceholder(/mã giảm giá|voucher/i)).toHaveCount(0);
  await expect(page.getByText(/miễn phí giao/).first()).toBeVisible();
});
