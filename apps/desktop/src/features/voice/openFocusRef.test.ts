import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { noteEntryOf } from '../capture/testing/noteEntryOf';
import { openFocusRef } from './openFocusRef';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(resetStoryStore);

describe('the row of a reminder in the chat', () => {
  it('opens the note, also one with no date, and leaves the page as it is', () => {
    const entry = noteEntryOf({ id: 'line-robin', text: 'Call Robin' });
    store.setState({ captureEntries: [entry] });

    openFocusRef({ ref: { kind: 'reminder', id: entry.id, label: entry.text } });

    expect(store.getState().notesPanel).toEqual({ isOpen: true, entryId: entry.id });
    expect(store.getState().appStudio).toBeNull();
  });
});
