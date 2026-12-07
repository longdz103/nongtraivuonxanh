/** Giao diện liquid glass & khả năng tiếp cận — TC-UI-01..04, TC-UI-07, TC-NAV-01/03/04, axe (TC-TYPO-04) */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { adminLogin, freshStore } from './helpers';

test.beforeEach(async ({ page }) => freshStore(page, { glass: true }));

test('TC-UI-03: React StrictMode chỉ có đúng 1 canvas WebGL', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2500);
  await expect(page.locator('canvas.lg-stage')).toHaveCount(1);
});

test('TC-UI-04: trang quản trị không có canvas WebGL', async ({ page }) => {
  await adminLogin(page, 'admin');
  await expect(page.locator('canvas.lg-stage')).toHaveCount(0);
});

test('TC-UI-07: "Tắt hiệu ứng" được nhớ sau khi tải lại', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tắt hiệu ứng' }).click();
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.locator('html')).toHaveClass(/lg-effects-off/);
  await expect(page.locator('canvas.lg-stage')).toHaveCount(0);
});

test('TC-UI-02: giảm chuyển động — thêm giỏ vẫn cập nhật phiếu', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: /^Thêm 1 / }).first().click();
  await expect(page.getByRole('complementary', { name: 'Phiếu đi chợ' })).toContainText('1 ×');
});

test('TC-NAV-01: mega menu mở bằng bàn phím, Esc đóng và trả focus', async ({ page }) => {
  await page.goto('/');
  const btn = page.getByRole('button', { name: /Danh mục/ });
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#mega-menu')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(page.locator('#mega-menu')).toHaveCount(0);
  await expect(btn).toBeFocused();
});

test('TC-NAV-04: nhân viên kho chỉ thấy Kho và Đơn hàng; vào Tiền bị chặn', async ({ page }) => {
  await adminLogin(page, 'kho');
  const menu = page.getByRole('complementary', { name: 'Menu quản trị' });
  await expect(menu.getByRole('link', { name: 'Kho' })).toBeVisible();
  await expect(menu.getByRole('link', { name: /Đơn hàng/ })).toBeVisible();
  await expect(menu.getByRole('link', { name: /Tiền/ })).toHaveCount(0);
  await page.goto('/admin/tien');
  await expect(page.getByText('Bạn không có quyền vào mục này')).toBeVisible();
});

test('TC-NAV-03: admin thêm quầy mới → menu cửa hàng tự có, không sửa code', async ({ page }) => {
  await adminLogin(page, 'admin');
  await page.goto('/admin/san-pham/quay');
  await page.getByRole('button', { name: 'Thêm quầy' }).click();
  await page.getByLabel('Tên').fill('Đặc sản vùng miền');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('Đặc sản vùng miền')).toBeVisible();
  await page.goto('/danh-muc');
  await expect(page.getByRole('link', { name: 'Đặc sản vùng miền' })).toBeVisible();
});

test('axe: trang chủ và checkout không có lỗi nghiêm trọng (critical)', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1200);
  const home = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  expect(home.violations.filter((v) => v.impact === 'critical')).toEqual([]);
  await page.goto('/thanh-toan');
  const co = await new AxeBuilder({ page }).analyze();
  expect(co.violations.filter((v) => v.impact === 'critical')).toEqual([]);
});
