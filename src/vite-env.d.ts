/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_SOURCE?: 'mock' | 'http';
  readonly VITE_FIXED_TODAY?: string;
  readonly VITE_MOCK_LATENCY?: string;
  readonly REACT_APP_BASE_URL?: string;
  readonly REACT_APP_GOOGLE_CLIENT_ID?: string;
  readonly REACT_APP_META_PIXEL_ID?: string;
  readonly REACT_APP_ACTIVITIES_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
