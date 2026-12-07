/**
 * VIEW — lớp phủ: hộp thoại, ngăn kéo ☰, bottom sheet.
 * Bàn phím (26.12): khóa focus bên trong, Esc đóng và trả focus về nút đã mở; khóa cuộn nền (TC-NAV-02).
 * Bottom sheet cao tối đa 85% (60% khi xoay ngang), đóng bằng vuốt xuống, ✕ hoặc Esc (26.10).
 */
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useEscape, useLockBody } from '@/controllers/useUi';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function useFocusTrap(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useLockBody(open);
  useEscape(open, onClose);
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>('[data-autofocus]') ?? el?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !el) return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!items.length) return;
      const a = items[0];
      const z = items[items.length - 1];
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    };
    el?.addEventListener('keydown', onKey);
    return () => {
      el?.removeEventListener('keydown', onKey);
      opener.current?.focus?.();
    };
  }, [open]);
  return ref;
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useFocusTrap(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()} data-no-fx>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cn('anim-fade flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="grid size-10 place-items-center rounded-xl hover:bg-rule">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-rule px-5 py-3 safe-bottom">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, children, side = 'left' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; side?: 'left' | 'right' }) {
  const ref = useFocusTrap(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-ink/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()} data-no-fx>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cn('anim-drawer absolute top-0 flex h-full w-[min(88vw,360px)] flex-col bg-white shadow-2xl', side === 'left' ? 'left-0' : 'right-0')}>
        <div className="flex items-center justify-between border-b border-rule px-4 py-3">
          <span className="text-lg font-bold">{title}</span>
          <button type="button" onClick={onClose} aria-label="Đóng menu" className="grid size-11 place-items-center rounded-xl hover:bg-rule" data-autofocus>
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-2">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function BottomSheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useFocusTrap(open, onClose);
  const startY = useRef<number | null>(null);
  const onTouchStart = useCallback((e: React.TouchEvent) => (startY.current = e.touches[0].clientY), []);
  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (startY.current != null && e.changedTouches[0].clientY - startY.current > 80) onClose();
      startY.current = null;
    },
    [onClose],
  );
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-ink/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()} data-no-fx>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="anim-sheet absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-3xl bg-white shadow-2xl landscape:max-h-[60vh]">
        <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="flex items-center justify-between px-5 pb-2 pt-2">
          <span aria-hidden className="absolute left-1/2 top-2 h-1.5 w-12 -translate-x-1/2 rounded-full bg-ink/20" />
          <span className="pt-3 text-lg font-bold">{title}</span>
          <button type="button" onClick={onClose} aria-label="Đóng" className="mt-2 grid size-11 place-items-center rounded-xl hover:bg-rule">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-3">{children}</div>
        {footer && <div className="border-t border-rule px-5 pt-3 safe-bottom">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, children, confirmLabel = 'Xác nhận', danger, loading }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; children?: ReactNode; confirmLabel?: string; danger?: boolean; loading?: boolean }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button type="button" onClick={onClose} className="h-11 rounded-xl px-4 font-semibold ring-1 ring-rule hover:bg-rule">
            Đóng
          </button>
          <button type="button" onClick={onConfirm} disabled={loading} className={cn('h-11 rounded-xl px-4 font-semibold text-white disabled:opacity-50', danger ? 'bg-red-700' : 'bg-accent')}>
            {loading ? 'Đang xử lý…' : confirmLabel}
          </button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
