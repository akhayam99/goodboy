// @vitest-environment happy-dom
vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 18, 10, 31, 0));
});

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
import { sceneInvoke, clearSceneInvoke } from '../../../test/sceneInvoke';
import { resetWorktreeStatusCache } from '../../../store/runtime/worktreeStatuses/cache';
import { AutoReleaseContext } from '../../auto/autoReleaseContext';
import {
  COLUMN_SESSION_ID,
  seedCentralColumn,
} from '../../../app/components/MockScene/scenes/u26/centralColumnSeed';

let useAppStore: Awaited<ReturnType<typeof importStore>>;
let OverviewHeaderActions: typeof import('../components/SessionOverviewPane/OverviewHeaderActions').OverviewHeaderActions;

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
  ({ OverviewHeaderActions } =
    await import('../components/SessionOverviewPane/OverviewHeaderActions'));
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

afterAll(() => {
  vi.useRealTimers();
});

const mountedSession = () => {
  const session = useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === COLUMN_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  return session;
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

type MergeParams = {
  readonly state: 'merged' | 'closed' | 'open';
};

const setRequestState = ({ state }: MergeParams) => {
  act(() => {
    useAppStore.setState((store) => {
      const mountEntries = Object.entries(store.mountGithub);
      return {
        sessionGithub: Object.fromEntries(
          Object.entries(store.sessionGithub).map(([id, github]) => [
            id,
            github.pr === null ? github : { ...github, pr: { ...github.pr, state } },
          ]),
        ),
        mountGithub: Object.fromEntries(
          mountEntries.map(([id, github]) => [
            id,
            {
              ...github,
              pr: github.pr === null ? null : { ...github.pr, state },
              prs: github.prs.map((pr) => ({ ...pr, state })),
            },
          ]),
        ),
      };
    });
  });
};

const show = async () => {
  render(
    <ToastProvider>
      <AutoReleaseContext.Provider value>
        <OverviewHeaderActions session={mountedSession()} />
      </AutoReleaseContext.Provider>
    </ToastProvider>,
  );
  await settle();
};

describe('the header holds no Archive session button', () => {
  it('draws none while the pull request is open', async () => {
    seedCentralColumn({ kind: 'finished' });
    await show();

    expect(screen.queryByRole('button', { name: 'Archive session' })).toBeNull();
  });

  it('draws none once every branch is merged and nothing works or waits', async () => {
    seedCentralColumn({ kind: 'finished' });
    setRequestState({ state: 'merged' });
    await show();

    expect(screen.queryByRole('button', { name: 'Archive session' })).toBeNull();
  });
});
