// Tiện ích chụp màn hình nhanh: node shot.mjs <url-path> <tên> [rộng] [cao]
import { chromium } from '@playwright/test';
const [, , path = '/', name = 'home', w = '1280', h = '900', full = '0'] = process.argv;
const out = process.env.SHOT_DIR || '.';
const browser = await chromium.launch({ executablePath: process.env.PW_EXEC || undefined, args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${process.env.PORT || 5173}${path}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(+(process.env.WAIT || 2500));
await page.screenshot({ path: `${out}/${name}.png`, fullPage: full === '1' });
console.log(name, 'errors:', errors.length ? errors.join('\n') : 'none');
await browser.close();
