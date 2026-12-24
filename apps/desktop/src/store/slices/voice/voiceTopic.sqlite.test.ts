vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { listVoiceThreads, saveVoiceThread } from '@goodboy/db/voice-thread';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VoiceThreadRecord } from '@goodboy/types';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbHook,
  northwindFixture,
  openStorySqlite,
  resetStoryStore,
  scriptedVoiceModel,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type SayParams = {
  readonly text: string;
};

type AnswerParams = {
  readonly text: string;
};

type AskParams = {
  readonly question: string;
  readonly options: ReadonlyArray<string>;
};

type Gate = {
  readonly promise: Promise<void>;
  readonly open: () => void;
};

type OtherParams = {
  readonly threadId: string;
  readonly match?: RegExp;
};

type RowParams = {
  readonly id: string | undefined;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;
let fx: ReturnType<typeof northwindFixture>;

const OTHER_WINDOW = 'said in the other window';

const answer = ({ text }: AnswerParams): string =>
  JSON.stringify({ calls: [{ tool: 'say', args: { text } }] });

const askBack = ({ question, options }: AskParams): string =>
  JSON.stringify({
    calls: [
      {
        tool: 'ask',
        args: Object.fromEntries([
          ['question', question],
          ...options.map((option, index) => [`option${index + 1}`, option]),
        ]),
      },
    ],
  });

const say = ({ text }: SayParams) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports: kit.ports });

const thread = () => store.getState().voiceThread;

const saved = () => listVoiceThreads({ db: storySqlite(), workspaceId: fx.workspace.id });

const savedRow = async ({ id }: RowParams): Promise<VoiceThreadRecord | undefined> =>
  (await saved()).find((row) => row.id === id);

const gateOf = (): Gate => {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
};

const asked = () =>
  model.prompts.filter((prompt) => !prompt.systemPrompt.includes('running summary'));

const otherWindowWrites = ({ threadId, match = /voice_threads/ }: OtherParams): void => {
  injectDbHook({
    match,
    before: () =>
      saveVoiceThread({
        db: storySqlite(),
        id: threadId,
        change: ({ stored }) =>
          stored === null
            ? null
            : {
                ...stored,
                turns: [
                  ...stored.turns,
                  {
                    id: 'other-window',
                    said: OTHER_WINDOW,
                    headline: 'Done',
                    outcome: 'Done',
                    at: new Date().toISOString(),
                  },
                ],
              },
      }),
  });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  fx = northwindFixture();
  await storySqlite().execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
    [fx.workspace.id],
  );
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  store.setState(fx.state);
  kit = voiceTestKit({ store, names: { 'the webhook one': fx.s2.id } });
});

describe('a topic two windows write at once', () => {
  it('keeps the turn of the other window when this one records a turn', async () => {
    model.say({ text: answer({ text: 'One.' }) });
    await say({ text: 'first thing' });
    otherWindowWrites({ threadId: thread()?.id ?? '' });

    model.say({ text: answer({ text: 'Two.' }) });
    await say({ text: 'second thing' });

    const all = ['first thing', OTHER_WINDOW, 'second thing'];
    expect((await saved())[0]?.turns.map((turn) => turn.said)).toEqual(all);
    expect(thread()?.turns.map((turn) => turn.said)).toEqual(all);
  });

  it('keeps the turn of the other window when this one saves a pick', async () => {
    model.say({ text: askBack({ question: 'Which one?', options: ['Ledger', 'Relay'] }) });
    await say({ text: 'open one' });
    const turnId = thread()?.turns[0]?.id ?? '';
    otherWindowWrites({ threadId: thread()?.id ?? '' });

    await store
      .getState()
      .noteVoicePick({ workspaceId: fx.workspace.id, turnId, picked: 'Ledger' });

    const row = (await saved())[0];
    expect(row?.turns.map((turn) => turn.said)).toEqual(['open one', OTHER_WINDOW]);
    expect(row?.turns[0]?.asked?.picked).toBe('Ledger');
  });

  it('keeps the turn of the other window when the old topic is folded and closed', async () => {
    model.say({ text: answer({ text: 'One.' }) });
    await say({ text: 'first thing' });
    const first = thread();
    model.say({ text: 'They did a first thing.' });
    otherWindowWrites({ threadId: first?.id ?? '', match: /UPDATE voice_threads/ });

    await store.getState().startVoiceTopic({ workspaceId: fx.workspace.id });

    await vi.waitFor(async () => {
      const row = await savedRow({ id: first?.id });
      expect(row?.summary).toBe('They did a first thing.');
    });
    const row = await savedRow({ id: first?.id });
    expect(row?.turns.map((turn) => turn.said)).toEqual([OTHER_WINDOW]);
  });

  it('shows the existing error when the topic keeps changing under the save', async () => {
    model.say({ text: answer({ text: 'One.' }) });
    await say({ text: 'first thing' });
    const before = thread();
    for (let index = 0; index < 4; index += 1) {
      otherWindowWrites({ threadId: before?.id ?? '' });
    }

    model.say({ text: answer({ text: 'Two.' }) });
    await say({ text: 'second thing' });

    await vi.waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe(
        "Couldn't save the voice conversation",
      ),
    );
    expect(thread()).toEqual(before);
  });
});

describe('the topic of a first request', () => {
  it('keeps its answer when a new topic starts before the answer comes', async () => {
    const gate = gateOf();
    model.say({ text: answer({ text: 'Two sessions wait for you.' }), gate: gate.promise });
    const late = say({ text: 'what needs me' });
    await vi.waitFor(() => expect(asked()).toHaveLength(1));

    await store.getState().startVoiceTopic({ workspaceId: fx.workspace.id });
    const fresh = thread();
    gate.open();
    await late;

    expect(thread()?.id).toBe(fresh?.id);
    expect(thread()?.turns).toEqual([]);
    const rows = await saved();
    expect(rows.map((row) => row.turns.map((turn) => turn.said))).toEqual([[], ['what needs me']]);
    expect(rows[0]?.id).toBe(fresh?.id);
  });

  it('keeps a question asked back by a step in the topic where it was said', async () => {
    model.say({ text: answer({ text: 'One.' }) });
    await say({ text: 'first thing' });
    const first = thread();
    const gate = gateOf();
    const ports: VoicePorts = {
      ...kit.ports,
      resolveArgs: async () => {
        await gate.promise;
        return {
          kind: 'clarify',
          question: 'Which session?',
          argName: 'sessionId',
          candidates: [],
        };
      },
    };
    const late = store.getState().startPlan({
      utterance: 'mark it',
      ports,
      steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'it' } } }],
      workspaceId: fx.workspace.id,
    });

    await store.getState().startVoiceTopic({ workspaceId: fx.workspace.id });
    const fresh = thread();
    gate.open();
    await late;

    expect(thread()?.id).toBe(fresh?.id);
    expect(thread()?.turns).toEqual([]);
    const old = await savedRow({ id: first?.id });
    const kept = `${old?.summary ?? ''} ${JSON.stringify(old?.turns ?? [])}`;
    expect(kept).toContain('Which session?');
  });

  it('leaves no topic behind when the request did nothing', async () => {
    model.say({ text: JSON.stringify({ steps: [], notUnderstood: true }) });
    await say({ text: 'blorp' });

    expect(await saved()).toEqual([]);
    expect(thread()).toBeNull();
    expect(Object.values(store.getState().voiceTurns).map((turn) => turn.threadId)).toEqual([null]);

    model.say({ text: answer({ text: 'Two sessions wait for you.' }) });
    await say({ text: 'what needs me' });

    const rows = await saved();
    expect(rows.map((row) => row.turns.map((turn) => turn.said))).toEqual([['what needs me']]);
    expect(thread()?.id).toBe(rows[0]?.id);
  });
});
