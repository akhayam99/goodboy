// @vitest-environment happy-dom
const reads = vi.hoisted(() => ({ calls: 0, waitMs: 50 }));
vi.mock('../../work/readLeadSpeeches', () => ({
  readLeadSpeeches: async ({ agentIds }: { readonly agentIds: ReadonlyArray<string> }) => {
    reads.calls += 1;
    await new Promise((done) => setTimeout(done, reads.waitMs));
    return new Map(
      agentIds.map((id) => [id, { texts: [], readMs: [], fromMs: 1, missing: 'gone' }]),
    );
  },
}));
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { cleanup, renderHook, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_ROOT, aView } from '../../../auto/testing/autoViewFixtures';
import { useLeadSpeeches } from '.';

afterEach(cleanup);

type AtParams = {
  readonly updatedAt: number;
};

const viewsAt = ({ updatedAt }: AtParams) => {
  const view = aView({});
  return [{ ...view, tree: { ...view.tree, updatedAt } }];
};

describe('reading while a run goes on', () => {
  it('shows an answer although the run changes faster than one read', async () => {
    const { result, rerender } = renderHook(({ views }) => useLeadSpeeches({ views }), {
      initialProps: { views: viewsAt({ updatedAt: 1 }) },
    });
    for (let step = 2; step < 12; step += 1) {
      await act(() => new Promise((done) => setTimeout(done, 30)));
      rerender({ views: viewsAt({ updatedAt: step }) });
    }
    expect({ gap: result.current.get(FIXTURE_ROOT)?.missing }).toEqual({ gap: 'gone' });
  });
  it('does not read again for a new list of the same runs', async () => {
    reads.calls = 0;
    const { rerender } = renderHook(({ views }) => useLeadSpeeches({ views }), {
      initialProps: { views: viewsAt({ updatedAt: 1 }) },
    });
    for (let step = 0; step < 5; step += 1) {
      rerender({ views: viewsAt({ updatedAt: 1 }) });
    }
    await act(() => new Promise((done) => setTimeout(done, 80)));
    expect(reads.calls).toBe(1);
  });
});
