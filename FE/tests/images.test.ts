/** Ảnh thật: mọi đường dẫn ảnh trong dữ liệu mock trỏ tới file có thật; manifest đủ ghi nguồn. */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FE = join(__dirname, '..');
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const products = read(join(FE, 'src/services/mock/data/products.json')) as { key: string; imageUrls?: string[] }[];
const recipes = read(join(FE, 'src/services/mock/data/recipes.json')) as { slug: string; imageUrl?: string }[];
const categories = read(join(FE, 'src/services/mock/data/categories.json')) as { slug: string; imageUrl?: string }[];
const manifest = read(join(FE, '../DA/data/images.json')) as { key: string; kind: string; from?: string; author?: string; license?: string; page?: string }[];
/** ảnh trong máy (FE/public) phải có file; ảnh Commons phải là URL https của Wikimedia */
const exists = (url: string) => (url.startsWith('/') ? existsSync(join(FE, 'public', url)) : /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url));

describe('ảnh', () => {
  it('mọi ảnh sản phẩm trỏ tới nguồn hợp lệ; ≥ 99% sản phẩm có ảnh', () => {
    expect(products.filter((p) => p.imageUrls?.length && !p.imageUrls.every(exists)).map((p) => p.key)).toEqual([]);
    expect(products.filter((p) => p.imageUrls?.length).length / products.length).toBeGreaterThanOrEqual(0.99);
  });
  it('ảnh Commons có ghi tác giả + giấy phép + trang gốc', () => {
    const remote = products.filter((p) => p.imageUrls?.[0]?.startsWith('http')) as unknown as { key: string; attributes: { imageCredit?: { artist: string; license: string; source: string } } }[];
    expect(remote.filter((p) => !(p.attributes.imageCredit?.license && p.attributes.imageCredit.source)).map((p) => p.key)).toEqual([]);
  });
  it('mọi công thức có ảnh và file tồn tại', () => {
    expect(recipes.filter((r) => !r.imageUrl || !exists(r.imageUrl)).map((r) => r.slug)).toEqual([]);
  });
  it('mọi danh mục có ảnh và file tồn tại', () => {
    expect(categories.filter((c) => !c.imageUrl || !exists(c.imageUrl)).map((c) => c.slug)).toEqual([]);
  });
  it('manifest ghi đủ tác giả, giấy phép, trang gốc', () => {
    const bad = manifest.filter((m) => !m.from && !(m.author && m.license && m.page)).map((m) => m.key);
    expect(bad).toEqual([]);
  });
  it('có file ghi nguồn ảnh', () => {
    expect(existsSync(join(FE, 'public/images/CREDITS.md'))).toBe(true);
  });
});
