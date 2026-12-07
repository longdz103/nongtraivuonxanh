/**
 * Nút "Đăng nhập bằng Google" chính chủ (Google Identity Services). Nạp script một lần, trả ID token qua onCredential.
 *  - Không có VITE_GOOGLE_CLIENT_ID: mock → nút demo (đăng nhập khach@demo); BE thật → không hiển thị.
 */
import { useEffect, useRef } from 'react';
import { env } from '@/config/env';
import { GoogleButton } from './bits';

interface GsiApi {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
}
declare global {
  interface Window {
    google?: GsiApi;
  }
}

let gsiPromise: Promise<GsiApi> | null = null;
function loadGsi(): Promise<GsiApi> {
  gsiPromise ??= new Promise((resolve, reject) => {
    if (window.google?.accounts) return resolve(window.google);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (window.google ? resolve(window.google) : reject(new Error('GSI')));
    s.onerror = () => {
      gsiPromise = null;
      reject(new Error('Không tải được Google Sign-In'));
    };
    document.head.appendChild(s);
  });
  return gsiPromise;
}

export function GoogleSignIn({ onCredential, busy }: { onCredential: (idToken: string) => void; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  useEffect(() => {
    cb.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!env.googleClientId || !ref.current) return;
    let alive = true;
    loadGsi()
      .then((g) => {
        if (!alive || !ref.current) return;
        g.accounts.id.initialize({ client_id: env.googleClientId, callback: (r) => cb.current(r.credential) });
        g.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'vi', width: 320 });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (env.googleClientId) return <div ref={ref} className="flex min-h-11 justify-center" />;
  if (env.useMock && !env.realAuth) return <GoogleButton className="w-full justify-center" loading={busy} label="Tiếp tục với Google (demo)" onClick={() => onCredential('mock')} />;
  return null;
}
