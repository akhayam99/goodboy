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
import { brandId, type ChatId } from '@goodboy/types';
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

type SayParams = SentenceParams & {
  readonly source?: 'voice' | 'typed';
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;

const send = ({ text }: SentenceParams): string =>
  JSON.stringify({
    calls: [{ tool: 'chat.send', args: { text, workspace: { spoken: 'here' } } }],
    final: true,
  });

const say = ({ text, source = 'voice' }: SayParams) =>
  store.getState().submitUtterance({ text, language: 'en', source, ports: kit.ports });

const plan = () => store.getState().voicePlan;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  const fx = northwindFixture();
  store.setState({ ...fx.state, currentWorkspaceId: fx.workspace.id });
  kit = voiceTestKit({ store, names: { here: fx.workspace.id }, extra: [CHAT_SEND] });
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

  it.each([
    [
      'Can you rename the... can you ask the lead to rename the branch name with a proper one?',
      'Rename the branch to something clearer',
      'rename the branch name with a proper one?',
    ],
    [
      'puoi rinominare la\u2026 puoi chiedere al Lead di rinominare la branch con un nome sensato?',
      'Rename the branch with a sensible name',
      'rinominare la branch con un nome sensato?',
    ],
  ])('leave out a false start, and the card shows what goes: %s', async (said, written, sent) => {
    model.say({ text: send({ text: written }) });

    await say({ text: said });

    expect(plan()?.steps[0]?.raw.text).toBe(sent);
    expect(plan()?.steps[0]?.describe).toContain(sent);
    expect(plan()?.steps[0]?.describe).not.toMatch(/can you|puoi/iu);
  });

  it.each([
    { source: 'voice' as const, sent: 'add training to the parser' },
    { source: 'typed' as const, sent: 'add hmm training to the the parser' },
  ])('lose a filler and a repeat only when spoken: $source', async ({ source, sent }) => {
    model.say({ text: send({ text: 'Train the parser' }) });

    await say({ text: 'ask the Lead to add hmm training to the the parser', source });

    expect(plan()?.steps[0]?.raw.text).toBe(sent);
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

  it('never come from an earlier phrase the question was not about', async () => {
    model.say({
      text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'It is late.' } }] }),
    });
    model.say({ text: send({ text: 'Fix the rounding of the settlement export' }) });

    await say({ text: 'the settlement export looks slow today' });
    await say({ text: 'yes please' });

    expect(plan()?.steps[0]?.raw.text).toBe(
      '(Written by Fido)\n\nFix the rounding of the settlement export',
    );
    expect(plan()?.steps[0]?.status).toBe('needs');
  });

  it('are the phrase the question was about, once it is answered', async () => {
    model.say({
      text: JSON.stringify({
        calls: [
          {
            tool: 'ask',
            args: { question: 'Which chat?', option1: 'webhooks', option2: 'exports' },
          },
        ],
      }),
    });
    model.say({ text: send({ text: 'Check the export and report back' }) });

    await say({ text: "chiedi in chat di controllare l'export e fammi sapere se regge" });
    expect(store.getState().voiceAskedAbout?.words).toContain('fammi sapere se regge');
    await say({ text: 'sì, procedi' });

    expect(plan()?.steps[0]?.raw.text).toBe("controllare l'export e fammi sapere se regge");
    expect(plan()?.steps[0]?.pending).toMatchObject({ kind: 'confirm' });
  });

  it('are gone once the message went, so a later yes sends them no more', async () => {
    const sent = vi.fn(async () => true);
    store.setState({
      createChat: async () => brandId<ChatId>({ value: 'chat-harborline' }),
      submitChatMessage: sent,
    });
    model.say({ text: send({ text: 'Run the tests' }) });

    await say({ text: 'chiedi al Lead di lanciare i test' });
    expect(store.getState().voiceAskedAbout).toMatchObject({ words: 'lanciare i test' });
    await store.getState().confirmStep({ planId: plan()?.id ?? '', stepIndex: 0 });

    expect(sent).toHaveBeenCalledWith(expect.objectContaining({ content: 'lanciare i test' }));
    expect(store.getState().voiceAskedAbout).toBeNull();
  });
});
