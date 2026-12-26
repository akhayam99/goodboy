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

const NOT_FOR_ME = JSON.stringify({ notForMe: true });

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;

type SayParams = {
  readonly text: string;
  readonly isOpenMic: boolean;
};

const say = ({ text, isOpenMic }: SayParams) =>
  store.getState().submitUtterance({
    text,
    language: 'en',
    source: 'voice',
    isOpenMic,
    ports: kit.ports,
  });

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

describe('a phrase that is not meant for the assistant', () => {
  it('runs nothing, answers nothing and stays faint when the mic was open', async () => {
    model.say({ text: NOT_FOR_ME });

    await expect(say({ text: 'what did you say to him', isOpenMic: true })).resolves.toBe(
      'notUnderstood',
    );

    const heard = store.getState().voiceHeard;
    expect(heard?.verdict).toBe('notForMe');
    expect(heard?.nearest).toBeUndefined();
    expect(store.getState().voicePlan).toBeNull();
    expect(store.getState().voiceLoop).toBeNull();
    expect(kit.log).toEqual([]);
  });

  it('is never dropped when the phrase came from a hold', async () => {
    model.say({ text: NOT_FOR_ME });
    model.say({
      text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Doing well, thanks.' } }] }),
    });

    await expect(say({ text: 'hey mate, how are you', isOpenMic: false })).resolves.toBe('planned');

    const id = store.getState().voiceHeard?.id ?? '';
    expect(store.getState().voiceTurns[id]?.items).toEqual([
      expect.objectContaining({ kind: 'answer', markdown: 'Doing well, thanks.' }),
    ]);
  });
});
