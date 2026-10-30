import type { Api } from './api';
import { createMockApi } from './mock/mockApi';

/**
 * The single data source of the app. Phase 1: mock. Phase 4 adds `createHttpApi()` and switches
 * on VITE_DATA_SOURCE=http. Pages never import this directly: they use the hooks in services/queries.
 */
export const api: Api = createMockApi();

export { ApiError } from './api';
export type { Api } from './api';
