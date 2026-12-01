// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { brandId, type IsoDateTime, type WorkflowOrchestrationStop } from '@goodboy/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { sceneInvoke, clearSceneInvoke } from '../../../../test/sceneInvoke';
import { resetWorktreeStatusCache } from '../../../../store/runtime/worktreeStatuses/cache';
import { AutoReleaseContext } from '../../../auto/autoReleaseContext';
import { BLOCKED_MOUNT_SESSION_ID } from '../../../../app/components/MockScene/scenes/u30/blockedMountStepSeed';
import { seedStoppedQuestions } from '../../../../app/components/MockScene/scenes/surfaces/stopped-questions/stoppedQuestionsSeed';

let useAppStore: Awaited<ReturnType<typeof importStore>>;
let CentralColumn: typeof import('./CentralColumn').CentralColumn;

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
  ({ CentralColumn } = await import('./CentralColumn'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(cleanup);

const STOPS: ReadonlyArray<{
  readonly name: string;
  readonly stop: WorkflowOrchestrationStop;
}> = [
  { name: 'paused at the limit', stop: { kind: 'budget', message: 'Paused at the $5 limit.' } },
  { name: 'failed', stop: { kind: 'failure', message: 'ledger-core could not be reached' } },
];

type ShowParams = {
  readonly stop: WorkflowOrchestrationStop;
  readonly isArchived?: boolean;
};

const showColumn = async ({ stop, isArchived = false }: ShowParams) => {
  seedStoppedQuestions({ stop });
  if (isArchived) {
    useAppStore.setState((state) => ({
      sessions: state.sessions.map((session) => ({
        ...session,
        archivedAt: brandId<IsoDateTime>({ value: '2026-10-31T15:00:00.000Z' }),
      })),
    }));
  }
  const session = useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === BLOCKED_MOUNT_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  render(
    <ToastProvider>
      <AutoReleaseContext.Provider value>
        <CentralColumn session={session} />
      </AutoReleaseContext.Provider>
    </ToastProvider>,
  );
  for (let round = 0; round < 3; round += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
};

const tiles = (): ReadonlyArray<HTMLElement> =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-needs-you-question]'));

describe('the real Overview of a run that stopped with open questions', () => {
  it.each(STOPS)('shows one tile for each of the two questions when $name', async ({ stop }) => {
    await showColumn({ stop });

    expect(tiles().map((tile) => tile.dataset.needsYouQuestion)).toEqual([
      'mock-u33-sq-window',
      'mock-u33-sq-size',
    ]);
  });

  it('shows no tile on an archived session', async () => {
    await showColumn({ stop: STOPS[0]!.stop, isArchived: true });

    expect(tiles()).toHaveLength(0);
  });
});
