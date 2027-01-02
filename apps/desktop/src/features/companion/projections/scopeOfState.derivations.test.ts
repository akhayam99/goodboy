// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PERF_COUNT_NAMES } from '../../../shared/lib/perfCountNames';
import { perfSeam } from '../../../shared/lib/perfSeam';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { harborline, seedColumn, sessionOf } from '../../workspace/testing/sessionColumn';
import { scopeOfState } from './scopeOfState';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const sessions = ['Retry window', 'Ledger export', 'Payout report'].map((goal) =>
    sessionOf({ goal }),
  );
  seedColumn({ store: useAppStore, sessions, questions: [], mounts: [] });
  useAppStore.setState({ workspaces: [harborline] });
});

afterEach(() => {
  perfSeam.counter = null;
});

it('shares the stage of each session with the board, so neither derives it again', () => {
  const state = useAppStore.getState();
  stageInfosOf({ state, sessions: state.sessions });
  let derived = 0;
  perfSeam.counter = ({ name }) => {
    derived += name === PERF_COUNT_NAMES.stageDerivations ? 1 : 0;
  };

  for (let round = 0; round < 3; round += 1) {
    scopeOfState({ workspace: harborline, state, sessions: state.sessions, isFullyLoaded: true });
    stageInfosOf({ state, sessions: state.sessions });
  }

  expect(derived).toBe(0);
});
