// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextAgentId, nextSessionId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { runTracked } from '../../hooks/useTrackedSelector/runTracked';
import { sessionLocationOf } from './sessionLocationOf';

const SHOWN = nextSessionId();
const BESIDE = nextSessionId();
const AGENT = nextAgentId();

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ currentSessionId: SHOWN, selectedAgentId: { [BESIDE]: AGENT } });
});

describe('sessionLocationOf', () => {
  it('reads the page of a session that is not the current one', () => {
    const { place } = sessionLocationOf({ state: useAppStore.getState(), sessionId: BESIDE });

    expect(place).toMatchObject({ at: 'session', sessionId: BESIDE, view: { agentId: AGENT } });
  });

  it('reads only the keys it needs, so a component that asks does not run on every write', () => {
    const { keys } = runTracked({
      selector: (state) => sessionLocationOf({ state, sessionId: BESIDE }).place.at,
      state: useAppStore.getState(),
    });

    expect(keys?.has('selectedAgentId')).toBe(true);
    expect(keys?.has('transcripts')).toBe(false);
  });
});
