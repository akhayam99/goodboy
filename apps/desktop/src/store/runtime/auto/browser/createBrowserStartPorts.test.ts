// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../storyHarness';
import { READ_ONLY_FACTS } from '../../../../__tests__/helpers/lendFixtures';
import { createBrowserStartPorts } from './createBrowserStartPorts';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

const SITE = 'https://acme.test';
const SESSION = nextSessionId();
const TAB = { sessionId: SESSION, tabId: 'live-1', site: SITE };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  stubStoryInvoke({
    browser_tab_lends: () => {
      throw { kind: 'failed', message: 'closed' };
    },
  });
});

afterEach(() => {
  expect(console.warn).toHaveBeenCalledOnce();
  vi.restoreAllMocks();
});

const read = () => createBrowserStartPorts({ getState: store.getState }).readBrowserAsk(TAB);

describe('the question of a tab that could not be read', () => {
  it('names the one this window already knows', async () => {
    store.getState().applyBrowserLendEvent({
      event: {
        ...READ_ONLY_FACTS,
        tabId: 'live-1',
        sessionId: SESSION,
        origin: SITE,
        state: 'lent',
        endReason: null,
        lastRead: null,
        canAct: true,
        ask: {
          id: 'ask-1',
          kind: 'click',
          label: 'Send refund',
          text: null,
          askedAt: 1,
          also: null,
          to: null,
          fields: [],
          moreFields: 0,
          isReplacing: false,
          because: null,
        },
      },
    });

    expect(await read()).toEqual({
      kind: 'unread',
      seen: { askId: 'ask-1', label: 'Send refund' },
    });
  });

  it('is unread when this window knows none', async () => {
    expect(await read()).toEqual({ kind: 'unread', seen: null });
  });
});
