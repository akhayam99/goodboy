vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { openAnswerFile } from './openAnswerFile';
import { openLookPlace } from './openLookPlace';

const workspaceId = nextWorkspaceId();

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(resetStoryStore);

describe('opening what was read', () => {
  it('says why when a task is gone, and when a file is outside its project', async () => {
    const reportError = vi.fn(async () => undefined);
    store.setState({ reportError, loadDetectedEditors: async () => undefined });

    await openLookPlace({
      workspaceId,
      label: 'LED-12',
      place: { kind: 'task', recordKey: 'linear:gone', url: '' },
    });
    await openAnswerFile({
      workspaceId,
      file: { root: '/repo/ledger-core', path: '../secrets/key.ts', line: 1 },
    });

    expect(reportError).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ title: "Couldn't open LED-12", workspaceId }),
    );
    expect(reportError).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ title: "Couldn't open ../secrets/key.ts", workspaceId }),
    );
  });
});
