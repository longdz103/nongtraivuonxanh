/**
 * Tải ảnh theo DA/data/images.json → FE/public/images/<kind>/<key>.webp và sinh CREDITS.md.
 *   npm run fetch-images            # bỏ qua file đã có
 *   npm run fetch-images -- --force # tải lại tất cả
 * Sản phẩm / công thức / danh mục: cắt vuông 600×600. Banner: 1600×640. Bài viết: 1200×675.
 * Mục có "from" (danh mục) dùng lại ảnh sản phẩm cùng key.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const FE = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(FE, 'public', 'images');
const manifest = JSON.parse(readFileSync(join(FE, '..', 'DA', 'data', 'images.json'), 'utf8'));
const force = process.argv.includes('--force');
const SIZE = { product: [600, 600], recipe: [600, 600], category: [600, 600], banner: [1600, 640], article: [1200, 675] };
const UA = 'VuonXanhImageBot/1.0 (+https://github.com/UriShaw/nongtrai)';

const fileOf = (m) => join(OUT, m.kind, `${m.key}.webp`);

function downloadUrl(m) {
  if (m.source === 'unsplash') return `${m.sourceUrl}?w=${Math.max(...SIZE[m.kind]) + 200}&q=85&fm=jpg&fit=max`;
  return m.sourceUrl;
}

async function fetchOne(m) {
  const res = await fetch(downloadUrl(m), { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const [w, h] = SIZE[m.kind];
  mkdirSync(dirname(fileOf(m)), { recursive: true });
  await sharp(buf).rotate().resize(w, h, { fit: 'cover', position: 'attention' }).webp({ quality: 78 }).toFile(fileOf(m));
}

const failed = [];
for (const m of manifest.filter((x) => !x.from)) {
  if (!force && existsSync(fileOf(m))) continue;
  try {
    await fetchOne(m);
    process.stdout.write('.');
  } catch (e) {
    failed.push(`${m.key} (${e.message}) ${m.sourceUrl}`);
    process.stdout.write('x');
  }
}
for (const m of manifest.filter((x) => x.from)) {
  const src = join(OUT, 'product', `${m.from}.webp`);
  if (existsSync(src)) {
    mkdirSync(dirname(fileOf(m)), { recursive: true });
    copyFileSync(src, fileOf(m));
  } else failed.push(`${m.key} (thiếu ảnh nguồn ${m.from})`);
}

const rows = manifest
  .filter((m) => !m.from)
  .map((m) => `| ${m.kind}/${m.key} | ${String(m.author).replace(/\|/g, '/')} | [nguồn](${m.page}) | ${m.license} |`);
writeFileSync(
  join(OUT, 'CREDITS.md'),
  `# Nguồn ảnh\n\nẢnh từ [Unsplash](https://unsplash.com/license) (Unsplash License) và [Wikimedia Commons](https://commons.wikimedia.org) (giấy phép ghi ở từng dòng; CC BY/CC BY-SA yêu cầu ghi công tác giả). Ảnh đã được cắt và chuyển sang WebP.\nẢnh danh mục dùng lại ảnh sản phẩm tiêu biểu.\n\n| Ảnh | Tác giả | Trang gốc | Giấy phép |\n|---|---|---|---|\n${rows.join('\n')}\n`,
);
console.log(`\n${manifest.length - failed.length}/${manifest.length} ảnh sẵn sàng`);
if (failed.length) {
  console.error('Lỗi:\n' + failed.join('\n'));
  process.exit(1);
}
