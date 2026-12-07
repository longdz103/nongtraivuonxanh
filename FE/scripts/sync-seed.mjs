// Chép dữ liệu mẫu CHUẨN từ DA/data/seed sang mock API của FE (rút gọn JSON).
// Nguồn dữ liệu do DA sở hữu: python DA/scripts/build_seed.py  →  npm run sync-seed
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', '..', 'DA', 'data', 'seed');
const dst = join(here, '..', 'src', 'services', 'mock', 'data');
mkdirSync(dst, { recursive: true });
let n = 0;
for (const f of readdirSync(src)) {
  if (!f.endsWith('.json') || f.startsWith('_')) continue;
  writeFileSync(join(dst, f), JSON.stringify(JSON.parse(readFileSync(join(src, f), 'utf8'))));
  n++;
}
console.log(`Đã chép ${n} file seed vào ${dst}`);
