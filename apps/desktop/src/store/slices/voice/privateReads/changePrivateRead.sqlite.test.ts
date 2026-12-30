vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

import { getSetting, setSetting } from '@goodboy/db';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConsentChange } from '../../../../features/voice/privateReads/consentAfter';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../storyHarness';

type OtherParams = { readonly texts: ReadonlyArray<string> };

type ChangeParams = { readonly change: ConsentChange };

const KEY = 'voice.readsThreads';
const ON = JSON.stringify({ isOn: true, allowed: ['anthropic'], refused: [] });
const OFF = JSON.stringify({ isOn: false });
const NO_COPILOT = JSON.stringify({ isOn: true, allowed: ['anthropic'], refused: ['copilot'] });

let store: StoryStore;
let loadSetting: ReturnType<StoryStore['getState']>['loadSetting'];

const stored = (): Promise<string | null> => getSetting(storySqlite(), KEY);

const change = ({ change: wanted }: ChangeParams): Promise<boolean> =>
  store.getState().changePrivateRead({ settingKey: KEY, change: wanted });

const otherWindowSaves = ({ texts }: OtherParams): void => {
  const waiting = [...texts];
  store.setState({
    loadSetting: async (key) => {
      const raw = await loadSetting(key);
      const next = waiting.shift();
      if (next !== undefined) {
        await setSetting(storySqlite(), KEY, next);
      }
      return raw;
    },
  });
};

beforeAll(async () => {
  store = await importStore();
  loadSetting = store.getState().loadSetting;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  store.setState({ loadSetting });
});

afterEach(() => {
  store.setState({ loadSetting });
  vi.restoreAllMocks();
});

describe('a change of what Fido can read while another window changes it', () => {
  it('leaves the switch off when the other window turned it off', async () => {
    await setSetting(storySqlite(), KEY, ON);
    otherWindowSaves({ texts: [OFF] });

    const isSaved = await change({ change: { kind: 'allow', providers: ['copilot'] } });

    expect(isSaved).toBe(false);
    expect(await stored()).toBe(OFF);
    expect(store.getState().settings[KEY]).toBe(OFF);
  });

  it('keeps the no of the other window when it is turned on here', async () => {
    await setSetting(storySqlite(), KEY, OFF);
    otherWindowSaves({ texts: [NO_COPILOT] });

    const isSaved = await change({ change: { kind: 'on', providers: ['anthropic', 'copilot'] } });

    expect(isSaved).toBe(false);
    expect(await stored()).toBe(NO_COPILOT);
  });

  it('keeps the no of the other window when nothing was saved before', async () => {
    otherWindowSaves({ texts: [NO_COPILOT] });

    const isSaved = await change({ change: { kind: 'on', providers: ['anthropic', 'copilot'] } });

    expect(isSaved).toBe(false);
    expect(await stored()).toBe(NO_COPILOT);
  });

  it('still turns it off', async () => {
    await setSetting(storySqlite(), KEY, ON);
    otherWindowSaves({ texts: [NO_COPILOT] });

    expect(await change({ change: { kind: 'off' } })).toBe(true);
    expect(await stored()).toBe(OFF);
  });

  it('adds a no to what the other window saved', async () => {
    await setSetting(storySqlite(), KEY, ON);
    otherWindowSaves({ texts: [NO_COPILOT] });

    expect(await change({ change: { kind: 'refuse', providers: ['anthropic'] } })).toBe(true);
    expect(JSON.parse((await stored()) ?? 'null')).toEqual({
      isOn: true,
      allowed: [],
      refused: ['copilot', 'anthropic'],
    });
  });
});
