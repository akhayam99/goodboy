// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db/write-context-slot-quietly', async () =>
  (await import('../../storyHarness')).writeContextSlotQuietlyModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { nextSessionId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../storyHarness';

const SESSION = nextSessionId();
const OTHER = nextSessionId();
const URL_ONE = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.writeContextSlotQuietly.mockClear();
});

describe('setSessionFigmaFrame', () => {
  it('stores the url on the named session only and clears it on null', async () => {
    useAppStore.setState({ sessionSlots: { [OTHER]: [] } });
    await useAppStore.getState().setSessionFigmaFrame({ sessionId: SESSION, url: URL_ONE });
    const slots = useAppStore.getState().sessionSlots;
    expect(slots[SESSION]).toEqual([{ key: 'figma_frame', value: URL_ONE, enabled: true }]);
    expect(slots[OTHER]).toEqual([]);
    expect(storySpies.writeContextSlotQuietly).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION, key: 'figma_frame', value: URL_ONE }),
    );

    await useAppStore.getState().setSessionFigmaFrame({ sessionId: SESSION, url: null });
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([]);
  });

  it('keeps the old link when the write fails', async () => {
    await useAppStore.getState().setSessionFigmaFrame({ sessionId: SESSION, url: URL_ONE });
    storySpies.writeContextSlotQuietly.mockRejectedValueOnce(new Error('disk is full'));
    await expect(
      useAppStore.getState().setSessionFigmaFrame({ sessionId: SESSION, url: null }),
    ).rejects.toThrow('disk is full');
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: 'figma_frame', value: URL_ONE, enabled: true },
    ]);
  });
});
