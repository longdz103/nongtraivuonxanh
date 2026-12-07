/** CONTROLLER — thông báo nổi (toast). View chỉ gọi toast.ok/err; mọi thông điệp có chữ, không chỉ màu. */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type Kind = 'ok' | 'err' | 'info';
interface Toast {
  id: number;
  kind: Kind;
  text: string;
}
interface Ctx {
  toasts: Toast[];
  push: (kind: Kind, text: string) => void;
  dismiss: (id: number) => void;
}
const ToastCtx = createContext<Ctx | null>(null);
let seq = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (kind: Kind, text: string) => {
      const id = ++seq;
      setToasts((t) => [...t.slice(-3), { id, kind, text }]);
      setTimeout(() => dismiss(id), kind === 'err' ? 6000 : 3500);
    },
    [dismiss],
  );
  const value = useMemo(() => ({ toasts, push, dismiss }), [toasts, push, dismiss]);
  return <ToastCtx.Provider value={value}>{children}</ToastCtx.Provider>;
}

export function useToast() {
  const c = useContext(ToastCtx);
  if (!c) throw new Error('useToast phải nằm trong ToastProvider');
  return useMemo(
    () => ({ ok: (t: string) => c.push('ok', t), err: (t: string) => c.push('err', t), info: (t: string) => c.push('info', t) }),
    [c],
  );
}
export function useToastList() {
  const c = useContext(ToastCtx);
  return { toasts: c?.toasts ?? [], dismiss: c?.dismiss ?? (() => {}) };
}
