import { expect, type Page } from '@playwright/test';

/**
 * Mỗi test bắt đầu với dữ liệu demo sạch + đã trả lời hộp đồng ý cookie.
 * Mặc định tắt hiệu ứng kính (WebGL chạy phần mềm trên máy CI rất nặng, làm test chập chờn);
 * test về giao diện kính truyền { glass: true }.
 */
export async function freshStore(page: Page, opts: { glass?: boolean } = {}) {
  await page.addInitScript((glass) => {
    if (!sessionStorage.getItem('__e2e_init')) {
      localStorage.clear();
      localStorage.setItem('cs.cookie.consent', JSON.stringify('denied'));
      if (!glass) localStorage.setItem('cs.effects.off', 'true');
      sessionStorage.setItem('__e2e_init', '1');
    }
  }, Boolean(opts.glass));
}

/** Thêm món đầu tiên còn hàng ở trang danh mục vào giỏ */
export async function addFirstProducts(page: Page, n = 2) {
  await page.goto('/danh-muc/cu-qua?inStock=true');
  const plus = page.getByRole('button', { name: /^Thêm 1 / });
  await expect(plus.first()).toBeVisible();
  for (let i = 0; i < n; i++) await plus.nth(i).click();
}

/** Nhân viên đăng nhập ở trang /dang-nhap chung (tài khoản demo: admin, banhang, kho — mật khẩu Demo@1234) rồi tự sang /admin */
export async function adminLogin(page: Page, username: 'admin' | 'banhang' | 'kho') {
  await page.goto('/admin');
  await page.waitForURL(/\/dang-nhap/);
  await page.getByLabel(/Tên tài khoản/).fill(username);
  await page.getByLabel(/Mật khẩu/).fill('Demo@1234');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL(/\/admin$/);
}
