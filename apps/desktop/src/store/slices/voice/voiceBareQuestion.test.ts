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
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  scriptedVoiceModel,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

const BARE = JSON.stringify({
  calls: [{ tool: 'say', args: { text: 'Which should I do again?' } }],
});

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  store.setState(northwindFixture().state);
  kit = voiceTestKit({ store });
});

describe('a question that comes with no choices', () => {
  it('is asked in its own words and runs nothing', async () => {
    model.say({ text: BARE });

    await expect(
      store.getState().submitUtterance({
        text: 'the same thing',
        language: 'en',
        source: 'voice',
        ports: kit.ports,
      }),
    ).resolves.toBe('notUnderstood');

    const heard = store.getState().voiceHeard;
    expect(heard?.verdict).toBe('notUnderstood');
    expect(heard?.question).toBe('Which should I do again?');
    expect(heard?.nearest).toBeUndefined();
    expect(store.getState().voiceLoop).toBeNull();
    expect(kit.log).toEqual([]);
  });
});
