/// <reference types="vitest/config" />
import { relative } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error plain JS module of the dev tooling (scripts/dev), typed by its JSDoc
import { readOnlyEnabled, readOnlyGuard } from './scripts/dev/readOnlyGuard.mjs';

/**
 * Vite emits every imported asset, even when tree-shaking then drops the module that imported it.
 * In an http build the demo photos of services/mock are emitted but referenced by nothing: remove them.
 */
function dropUnusedMockMedia(): Plugin {
  return {
    name: 'cardnd:drop-unused-mock-media',
    apply: 'build',
    generateBundle(_options, bundle) {
      const text = Object.values(bundle)
        .map((o) => (o.type === 'chunk' ? o.code : typeof o.source === 'string' ? o.source : ''))
        .join('\n');
      for (const [file, out] of Object.entries(bundle)) {
        const fromMock = out.type === 'asset' && out.originalFileNames.some((n) => n.includes('src/services/mock/'));
        if (fromMock && !text.includes(file.split('/').pop() ?? file)) Reflect.deleteProperty(bundle, file);
      }
    },
  };
}

const ROOT = fileURLToPath(new URL('.', import.meta.url));

/**
 * Server build only (`src/entry-server.tsx`): every dynamic `import()` first reports the source file it loads
 * (`src/features/…/Page.tsx`, the key of the client build's manifest) to `globalThis.__cardndRouteModule`.
 * `scripts/prerender.mjs` collects the files a page's routes load and links their CSS and JS chunks in its HTML.
 */
function reportDynamicImports(): Plugin {
  return {
    name: 'cardnd:report-dynamic-imports',
    apply: (_config, { command, isSsrBuild }) => command === 'build' && !!isSsrBuild,
    renderDynamicImport({ targetModuleId }) {
      if (!targetModuleId) return null;
      const id = JSON.stringify(relative(ROOT, targetModuleId).split('\\').join('/'));
      return { left: `(globalThis.__cardndRouteModule?.(${id}), import(`, right: '))' };
    },
  };
}

// REACT_APP_* is accepted so the DigitalOcean build variables of the current site carry over unchanged.
export default defineConfig(({ mode, isSsrBuild }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'REACT_APP_']);
  // Local backend by default; never the production API (set VITE_API_PROXY to target another one).
  const target = env.VITE_API_PROXY || process.env.VITE_API_PROXY || 'http://127.0.0.1:5055';
  // A real backend (any non-local target) is read-only from here: scripts/dev/readOnlyGuard.mjs.
  const readOnly = readOnlyEnabled(target, env.VITE_API_READONLY || process.env.VITE_API_READONLY);
  const proxy: Record<string, ProxyOptions> = {
    '/api': { target, changeOrigin: true },
    '/uploads': { target, changeOrigin: true },
    // Experience photos are served by the backend under /static/experiences.
    '/static': { target, changeOrigin: true },
    '/socket.io': { target, changeOrigin: true, ws: true },
  };
  // Same value in the client and the server build of one `npm run build` (both run the same day; across midnight a
  // prerendered date would not match and React would render those pages on the client: correct, only slower).
  const buildDay = process.env.CARDND_BUILD_DAY || new Date().toISOString().slice(0, 10);
  return {
    plugins: [react(), dropUnusedMockMedia(), reportDynamicImports(), readOnlyGuard({ target, enabled: readOnly })],
    envPrefix: ['VITE_', 'REACT_APP_'],
    define: { 'import.meta.env.CARDND_BUILD_DAY': JSON.stringify(buildDay) },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: { port: 5173, strictPort: true, proxy },
    preview: { port: 4173, strictPort: true, proxy },
    build: isSsrBuild
      ? {
          // `vite build --ssr src/entry-server.tsx`: the build-time renderer of scripts/prerender.mjs, never deployed.
          outDir: 'dist/ssr',
          emptyOutDir: true,
          copyPublicDir: false,
          sourcemap: false,
          target: 'node22',
          rollupOptions: { treeshake: { moduleSideEffects: (id) => !id.includes('/src/services/mock/') } },
        }
      : {
          // `build`, like the legacy CRA site: the existing DigitalOcean app serves this folder unchanged.
          outDir: 'build',
          // No source maps in the deployed site: they would publish the readable source (SEC-39).
          sourcemap: false,
          target: 'es2020',
          // `build/.vite/manifest.json`: each page's CSS and JS chunks, linked by scripts/prerender.mjs (which then
          // deletes it: it lists source file names).
          manifest: true,
          // The demo data source has no side effects: an http build (services/index.ts) drops it whole.
          rollupOptions: {
            treeshake: { moduleSideEffects: (id) => !id.includes('/src/services/mock/') },
            output: {
              // The live chat client (loaded on the first chat connection) under a known name: the chunk-reload
              // guard (src/app/preloadRecovery.ts) leaves its failure to the chat's own fallback (polling).
              manualChunks: (id) =>
                /node_modules\/(socket\.io-client|socket\.io-parser|engine\.io-client|engine\.io-parser|@socket\.io\/component-emitter)\//.test(
                  id,
                )
                  ? 'chat-client'
                  : undefined,
            },
          },
        },
    css: { modules: { localsConvention: 'camelCaseOnly' } },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      exclude: ['src/**/*.integration.test.ts', 'node_modules/**'],
      css: { modules: { classNameStrategy: 'non-scoped' } },
    },
  };
});
