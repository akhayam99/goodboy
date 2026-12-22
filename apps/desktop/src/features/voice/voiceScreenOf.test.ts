// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import {
  SESSION_ID,
  THREAD_IDS,
  seedResolveScene,
} from '../../app/components/MockScene/scenes/resolveSeed';
import { voiceScreenOf } from './voiceScreenOf';

let store: StoryStore;

const commentLinesOf = (): ReadonlyArray<string> =>
  voiceScreenOf({ state: store.getState(), sessionId: SESSION_ID }).titles.filter((title) =>
    title.startsWith('Review comment'),
  );

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('the review comments the model is told about', () => {
  it.each([THREAD_IDS.idempotency, THREAD_IDS.logRedact])(
    'puts the open comment %s first and says it is open',
    (threadId) => {
      seedResolveScene({ expandedThreadId: threadId });
      const lines = commentLinesOf();

      expect(lines[0]).toMatch(/^Review comment open now: /u);
      expect(lines.slice(1).every((line) => line.startsWith('Review comment: '))).toBe(true);
      expect(lines.length).toBeGreaterThan(1);
    },
  );

  it('marks none when no comment is open', () => {
    seedResolveScene({ expandedThreadId: null });

    expect(commentLinesOf().some((line) => line.includes('open now'))).toBe(false);
  });
});
