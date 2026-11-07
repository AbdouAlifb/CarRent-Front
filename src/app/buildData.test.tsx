/**
 * Build-time data of a prerendered page (Decision 115): the browser's first render, from the embedded cache, equals
 * the build's, so `hydrateRoot` keeps the HTML; then the queries refetch the live values.
 */
import { dehydrate, QueryClient, QueryClientProvider, useQuery, type DehydratedState } from '@tanstack/react-query';
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUILD_DATA_ID, hydrateBuildData, readBuildData } from './buildData';
import { createQueryClient } from './queryClient';

const BUILT_AT = Date.UTC(2026, 10, 7, 12);

/** The build: one query fetched, dehydrated, through JSON (what `scripts/prerender.mjs` embeds). */
function buildState(price = 288) {
  const client = new QueryClient();
  client.setQueryData(['vehicles', 'online', 'Marrakech'], { from: price }, { updatedAt: BUILT_AT });
  client.setQueryData(['config'], { activitiesEnabled: true }, { updatedAt: BUILT_AT });
  return JSON.parse(JSON.stringify(dehydrate(client))) as DehydratedState;
}

function Price({ load }: { load: () => Promise<{ from: number }> }) {
  const q = useQuery({ queryKey: ['vehicles', 'online', 'Marrakech'], queryFn: load });
  const config = useQuery({ queryKey: ['config'], queryFn: () => ({ activitiesEnabled: false }), staleTime: Infinity });
  return (
    <p>
      {q.data ? `dès ${q.data.from} MAD` : 'loading'}|{String(config.data?.activitiesEnabled)}
    </p>
  );
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('readBuildData', () => {
  it('reads the embedded cache, and nothing from a missing or broken element', () => {
    expect(readBuildData()).toBeNull();
    document.body.innerHTML = `<script type="application/json" id="${BUILD_DATA_ID}">{"mutations":[],"queries":[]}</script>`;
    expect(readBuildData()).toEqual({ mutations: [], queries: [] });
    document.body.innerHTML = `<script type="application/json" id="${BUILD_DATA_ID}">{oops</script>`;
    expect(readBuildData()).toBeNull();
  });
});

describe('hydrateBuildData', () => {
  it('keeps the build time and marks every query stale, the whole-visit config too', () => {
    const client = createQueryClient();
    hydrateBuildData(client, buildState());
    for (const key of [['vehicles', 'online', 'Marrakech'], ['config']]) {
      const q = client.getQueryCache().find({ queryKey: key });
      expect(q?.state.dataUpdatedAt).toBe(BUILT_AT);
      expect(q?.isStaleByTime(Infinity)).toBe(true);
    }
  });

  it('hydrates the prerendered HTML without a mismatch, then refetches the live values', async () => {
    const server = createQueryClient();
    hydrateBuildData(server, buildState());
    const container = document.createElement('div');
    container.innerHTML = renderToString(
      <QueryClientProvider client={server}>
        <Price load={() => new Promise(() => {})} />
      </QueryClientProvider>,
    );
    expect(container.textContent).toBe('dès 288 MAD|true');
    document.body.appendChild(container);

    const client = createQueryClient();
    hydrateBuildData(client, buildState());
    const load = vi.fn(() => Promise.resolve({ from: 300 }));
    const errors: unknown[] = [];
    await act(async () => {
      hydrateRoot(
        container,
        <QueryClientProvider client={client}>
          <Price load={load} />
        </QueryClientProvider>,
        { onRecoverableError: (e) => void errors.push(e) },
      );
    });
    expect(errors).toEqual([]);
    expect(load).toHaveBeenCalledTimes(1);
    // The live values replace the build's, the config included. TanStack notifies its observers on its next
    // macrotask (its default scheduler), which `act` does not flush by itself: one turn of the event loop.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(container.textContent).toBe('dès 300 MAD|false');
  });
});
