import { defineConfig } from 'vitest/config';
import base from './vite.config';

/** `npm run test:api`: the API integration tests, against the local backend (LOCAL_API_URL). */
export default defineConfig((env) => {
  const cfg = typeof base === 'function' ? base(env) : base;
  return {
    ...cfg,
    test: {
      ...cfg.test,
      include: ['src/services/http/**/*.integration.test.ts'],
      exclude: ['node_modules/**'],
      environment: 'node',
      setupFiles: [],
      testTimeout: 60_000,
      hookTimeout: 60_000,
      fileParallelism: false,
    },
  };
});
