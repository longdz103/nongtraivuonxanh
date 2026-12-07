/** TC-UI-01: trình duyệt không có WebGL → kính mờ CSS, đủ chức năng, không lỗi */
import { expect, test } from '@playwright/test';
import { freshStore } from './helpers';

test.use({ launchOptions: { args: ['--disable-webgl', '--disable-3d-apis'], ...(process.env.PW_EXEC ? { executablePath: process.env.PW_EXEC } : {}) } });
test.beforeEach(async ({ page }) => freshStore(page, { glass: true }));

test('TC-UI-01 trang dùng được, có class lg-no-gl, không lỗi console', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.waitForTimeout(2000);
  await expect(page.locator('html')).toHaveClass(/lg-no-gl/);
  await page.getByRole('button', { name: /^Thêm 1 / }).first().click();
  expect(errors).toEqual([]);
});
