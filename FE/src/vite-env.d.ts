/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_USE_MOCK?: string;
  readonly VITE_REAL_AUTH?: string;
  readonly VITE_REAL_API?: string;
  readonly VITE_QUICK_LOGIN?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
