/**
 * E2E Playwright (mục 12, 27.7): chạy trên FE với mock API (VITE_USE_MOCK=true) — không cần BE.
 * Khi BE xong: đặt VITE_USE_MOCK=false trong FE/.env và chạy lại, cùng bộ test.
 *   npm run e2e            (tự bật Vite dev ở cổng 5173)
 *   PW_EXEC=/đường/dẫn/chrome npm run e2e   (dùng Chromium có sẵn trên máy, nếu cần)
 */
import { defineConfig, devices } from '@playwright/test';

const exec = process.env.PW_EXEC ? { executablePath: process.env.PW_EXEC } : {};

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    launchOptions: { ...exec },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 }, launchOptions: { ...exec } }, testIgnore: /mobile\.spec/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, launchOptions: { ...exec } }, testMatch: /mobile\.spec/ },
  ],
  webServer: {
    command: 'npm --prefix ../FE run dev -- --host 127.0.0.1',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
