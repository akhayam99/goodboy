// @vitest-environment happy-dom
const reads = vi.hoisted((): Array<() => void> => []);

vi.mock('../../work/readLeadSpeeches', () => ({
  readLeadSpeeches: ({ agentIds }: { readonly agentIds: ReadonlyArray<string> }) =>
    new Promise((resolve) => {
      reads.push(() =>
        resolve(
          new Map(
            agentIds.map((id) => [id, { texts: [], readMs: [], fromMs: 1, missing: 'gone' }]),
          ),
        ),
      );
    }),
}));
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_ROOT, aView } from '../../../auto/testing/autoViewFixtures';
import { useLeadSpeeches } from '.';

afterEach(() => {
  cleanup();
  reads.length = 0;
});

type AtParams = {
  readonly updatedAt: number;
};

const viewsAt = ({ updatedAt }: AtParams) => {
  const view = aView({});
  return [{ ...view, tree: { ...view.tree, updatedAt } }];
};

const mount = () =>
  renderHook(({ views }) => useLeadSpeeches({ views }), {
    initialProps: { views: viewsAt({ updatedAt: 1 }) },
  });

const finishRead = ({ index }: { readonly index: number }): Promise<void> =>
  act(async () => reads[index]?.());

describe('reading while a run goes on', () => {
  it('shows an answer although the run changes faster than one read, then reads the last', async () => {
    const { result, rerender } = mount();
    for (let updatedAt = 2; updatedAt < 12; updatedAt += 1) {
      rerender({ views: viewsAt({ updatedAt }) });
    }
    expect(reads).toHaveLength(1);
    expect(result.current.get(FIXTURE_ROOT)?.missing).toBe('reading');

    await finishRead({ index: 0 });
    expect(result.current.get(FIXTURE_ROOT)?.missing).toBe('gone');
    expect(reads).toHaveLength(2);

    await finishRead({ index: 1 });
    expect(reads).toHaveLength(2);
  });

  it('does not read again for a new list of the same runs', async () => {
    const { rerender } = mount();
    for (let step = 0; step < 5; step += 1) {
      rerender({ views: viewsAt({ updatedAt: 1 }) });
    }
    await finishRead({ index: 0 });

    expect(reads).toHaveLength(1);
  });
});
