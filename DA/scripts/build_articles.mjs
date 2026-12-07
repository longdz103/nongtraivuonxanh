// DA/data/articles.md → DA/data/seed/articles.json   (node DA/scripts/build_articles.mjs)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DA = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(DA, 'data', 'articles.md'), 'utf8').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/, '');
const blocks = src.split(/^---\n/m).slice(1);
const images = new Set(JSON.parse(readFileSync(join(DA, 'data', 'images.json'), 'utf8')).filter((m) => m.kind === 'article').map((m) => m.key));
const list = (v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);

const out = [];
for (let i = 0; i < blocks.length; i += 2) {
  const meta = Object.fromEntries(
    blocks[i].trim().split('\n').map((l) => {
      const k = l.indexOf(':');
      return [l.slice(0, k).trim(), l.slice(k + 1).trim()];
    }),
  );
  out.push({
    id: out.length + 1,
    slug: meta.slug,
    title: meta.title,
    category: meta.category,
    excerpt: meta.excerpt,
    bodyMd: (blocks[i + 1] ?? '').trim(),
    coverUrl: images.has(meta.slug) ? `/images/article/${meta.slug}.webp` : null,
    productKeys: list(meta.products),
    recipeSlugs: list(meta.recipes),
    publishedAt: meta.publishedAt,
    status: 'PUBLISHED',
  });
}
const dst = join(DA, 'data', 'seed', 'articles.json');
writeFileSync(dst, JSON.stringify(out, null, 1));
console.log(`${out.length} bài → ${dst}${existsSync(dst) ? '' : ''}`);
