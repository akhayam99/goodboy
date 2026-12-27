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
import { CHAT_SEND } from '../../../features/commands/map/chatSend';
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

type SentenceParams = {
  readonly text: string;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;

const send = ({ text }: SentenceParams): string =>
  JSON.stringify({ calls: [{ tool: 'chat.send', args: { text } }], final: true });

const say = ({ text }: SentenceParams) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'voice', ports: kit.ports });

const plan = () => store.getState().voicePlan;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  store.setState(northwindFixture().state);
  kit = voiceTestKit({ store, names: {}, extra: [CHAT_SEND] });
});

describe('the words of a message sent by voice', () => {
  it('are the ones said, whatever the model wrote', async () => {
    model.say({ text: send({ text: 'Merge the branch, then deploy to staging' }) });

    await say({ text: 'chiedi al Lead di fare il merge della branch e poi il deploy su staging' });

    expect(plan()?.steps[0]?.raw.text).toBe(
      'fare il merge della branch e poi il deploy su staging',
    );
    expect(plan()?.steps[0]?.describe).toContain('fare il merge della branch');
  });

  it('are still the ones said when they go after a cancel and a second ask', async () => {
    model.say({ text: send({ text: 'Merge the branch, then deploy to staging' }) });
    model.say({ text: send({ text: 'Please merge the branch and deploy it to staging' }) });

    await say({ text: 'chiedi al Lead di fare il merge della branch e poi il deploy su staging' });
    await store.getState().cancelPlan({ planId: plan()?.id ?? '' });
    await say({ text: 'mandalo al Lead' });

    expect(model.prompts).toHaveLength(2);
    expect(plan()?.steps[0]?.raw.text).toBe(
      'fare il merge della branch e poi il deploy su staging',
    );
  });
});
