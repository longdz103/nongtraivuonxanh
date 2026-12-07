/**
 * Logo Vườn Xanh: mái che sọc của sạp chợ phía trên, bó rau ba lá phía dưới.
 * variant "mark" = chỉ biểu tượng (favicon, header mobile); "full" = biểu tượng + chữ.
 * Cùng hình với public/logo-mark.svg.
 */
import { cn } from '@/lib/cn';

export function LogoMark({ className, title = 'Vườn Xanh' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('shrink-0', className)} {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}>
      {title && <title>{title}</title>}
      {/* cột sạp */}
      <rect x="10" y="22" width="4" height="34" rx="2" fill="#15803d" />
      <rect x="50" y="22" width="4" height="34" rx="2" fill="#15803d" />
      {/* mái che sọc xanh - trắng, mép lượn sóng */}
      <path d="M6 12 Q32 2 58 12 L58 22 H6 Z" fill="#16a34a" />
      <path d="M16.4 8.4 Q21 7 26.4 6.3 L26.4 22 H16.4 Z M37.6 6.3 Q43 7 47.6 8.4 L47.6 22 H37.6 Z" fill="#fff" />
      <path
        d="M6 22 a5.3 5.3 0 0 0 10.6 0 a5.3 5.3 0 0 0 10.6 0 a5.3 5.3 0 0 0 10.6 0 a5.3 5.3 0 0 0 10.6 0 a5.3 5.3 0 0 0 10.6 0 Z"
        fill="#16a34a"
      />
      <path d="M16.6 22 a5.3 5.3 0 0 0 10.6 0 Z M37.8 22 a5.3 5.3 0 0 0 10.6 0 Z" fill="#fff" />
      {/* bó rau */}
      <path d="M32 58 C24 50 21 40 25 31 C29 36 31 44 32 58 Z" fill="#22c55e" />
      <path d="M32 58 C40 50 43 40 39 31 C35 36 33 44 32 58 Z" fill="#22c55e" />
      <path d="M32 58 C28 47 28 36 32 27 C36 36 36 47 32 58 Z" fill="#4ade80" />
      <path d="M32 56 V32" stroke="#15803d" strokeWidth="1.6" strokeLinecap="round" />
      {/* lạt buộc */}
      <rect x="27" y="50" width="10" height="4" rx="2" fill="#ee4d2d" />
    </svg>
  );
}

export function Logo({ variant = 'full', className }: { variant?: 'full' | 'mark'; className?: string }) {
  if (variant === 'mark') return <LogoMark className={className} />;
  return (
    <span role="img" aria-label="Vườn Xanh" className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark className="h-full w-auto" title="" />
      <span className="font-heading text-[1.35em] font-extrabold leading-none tracking-tight">
        <span className="text-accent">Vườn</span> <span className="text-ink">Xanh</span>
      </span>
    </span>
  );
}
