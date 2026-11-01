/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_SOURCE?: 'mock' | 'http';
  readonly VITE_FIXED_TODAY?: string;
  readonly VITE_MOCK_LATENCY?: string;
  /** Backend the dev / preview server proxies /api, /uploads, /static and /socket.io to. */
  readonly VITE_API_PROXY?: string;
  /** `true`: call the API on the page's own origin (a `vite preview` build behind the proxy). */
  readonly VITE_API_SAME_ORIGIN?: string;
  readonly REACT_APP_BASE_URL?: string;
  readonly REACT_APP_GOOGLE_CLIENT_ID?: string;
  readonly REACT_APP_META_PIXEL_ID?: string;
  readonly REACT_APP_ACTIVITIES_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
