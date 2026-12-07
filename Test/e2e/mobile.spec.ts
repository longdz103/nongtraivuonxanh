/** Điện thoại 390 px — TC-RWD-01, TC-UI-05, TC-NAV-02, TC-NAV-06, TC-RWD-06 */
import { expect, test } from '@playwright/test';
import { adminLogin, freshStore } from './helpers';

test.beforeEach(async ({ page }) => freshStore(page));

for (const path of ['/', '/danh-muc/cu-qua', '/san-pham/ca-chua-da-lat', '/thanh-toan', '/cong-thuc/trung-sot-ca-chua']) {
  test(`TC-RWD-01 không cuộn ngang: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForTimeout(800);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('TC-NAV-06 + TC-UI-05: thêm 2 món → tab Giỏ hiện 2, bottom sheet có nút đặt', async ({ page }) => {
  await page.goto('/danh-muc/cu-qua?inStock=true');
  const plus = page.getByRole('button', { name: /^Thêm 1 / });
  await plus.nth(0).click();
  await plus.nth(1).click();
  await expect(page.getByRole('navigation', { name: 'Thanh tab' }).getByText('2', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Xem phiếu' }).click();
  const sheet = page.getByRole('dialog', { name: 'Phiếu đi chợ' });
  await expect(sheet.getByRole('button', { name: /Đặt giao|Đặt hàng/ })).toBeVisible();
});

test('TC-NAV-02: ngăn kéo ☰ → Rau củ › Củ quả, ngăn kéo đóng, nền không cuộn khi mở', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Mở menu' }).click();
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  const drawer = page.getByRole('dialog', { name: 'Menu' });
  await drawer.getByRole('button', { name: 'Rau củ' }).click();
  await drawer.getByRole('link', { name: 'Củ quả' }).click();
  await expect(page).toHaveURL(/\/danh-muc\/cu-qua/);
  await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0);
});

test('TC-RWD-06: admin xem danh sách đơn trên điện thoại dạng thẻ', async ({ page }) => {
  await adminLogin(page, 'banhang');
  await page.goto('/admin/don-hang');
  await expect(page.locator('table')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /DH\d{4}/ }).first()).toBeVisible();
});
