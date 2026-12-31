import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);

import type { BrowserStart } from '../../../slices/browser-lend/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { createBrowserStartPorts } from './createBrowserStartPorts';

const SESSION = brandId<SessionId>({ value: 'session-1' });
const COVER = {
  message: 'message-1',
  saidAt: 1,
  sentence: 'Add the block.',
  kind: 'save',
  pages: [],
  files: [],
  isAgain: false,
} as const;
const START: BrowserStart = {
  delegationId: 'scout-1',
  url: 'https://reports.acme.test/',
  site: 'https://reports.acme.test',
  by: 'level',
  step: 'opening',
  tabId: null,
  generation: null,
  error: null,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ browser_saves_close: null });
});

describe('a new message closes the saves of the message before', () => {
  it.each([
    ['drops a start that still carries one', { ...START, cover: COVER }, false],
    ['keeps a start without one', START, true],
    [
      'keeps a tab that is lent, whose save the host closes',
      {
        ...START,
        cover: COVER,
        step: 'waiting',
        tabId: 'live-1',
      },
      true,
    ],
  ] as const)('%s', async (_name, start, isKept) => {
    store.setState({ browserStarts: { [SESSION]: start } });

    await createBrowserStartPorts({ getState: store.getState }).closeSaves({ sessionId: SESSION });

    expect(store.getState().browserStarts[SESSION]).toEqual(isKept ? start : undefined);
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('browser_saves_close', {
      args: { sessionId: SESSION },
    });
  });
});
