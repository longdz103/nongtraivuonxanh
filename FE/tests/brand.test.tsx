/** Thương hiệu Vườn Xanh: logo, không còn tên cũ, cửa hàng không dùng engine kính lỏng. */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import { Logo } from '@/views/components/common/Logo';

const ROOT = join(__dirname, '..');
function files(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(tsx?|html|json|css)$/.test(f)) out.push(p);
  }
  return out;
}

describe('thương hiệu', () => {
  it('logo có tên truy cập "Vườn Xanh"', () => {
    render(<Logo />);
    expect(screen.getByRole('img', { name: 'Vườn Xanh' })).toBeInTheDocument();
  });

  it('không còn "Chợ Sớm" trong mã nguồn FE và file html', () => {
    const hits = [...files(join(ROOT, 'src')), join(ROOT, 'index.html'), join(ROOT, 'admin.html')].filter((f) => readFileSync(f, 'utf8').includes('Chợ Sớm'));
    expect(hits).toEqual([]);
  });

  it('cửa hàng không còn dùng kính lỏng (glass/ hoặc vendor/liquid-glass)', () => {
    const hits = files(join(ROOT, 'src')).filter((f) => /from '@\/glass\/|from '\.\.?\/(\.\.\/)*glass\/|liquid-glass/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
