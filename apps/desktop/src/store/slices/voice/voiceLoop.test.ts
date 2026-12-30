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

import { guideIndexSlot } from '../../../features/voice/guide/guideIndexSlot';
import { turnEntryOf } from '../../../features/voice/turnEntryOf';
import { turnsStateOf } from '../../../features/voice/turnsStateOf';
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

const WEBHOOK_TITLE = 'Retry webhooks without double credit';

type CallParams = {
  readonly tool: string;
  readonly args?: { readonly [name: string]: unknown };
  readonly onlyIf?: { readonly step: number; readonly outcome: 'ok' | 'failed' };
};

type RoundParams = {
  readonly calls: ReadonlyArray<CallParams>;
  readonly isFinal?: boolean;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;
let fx: ReturnType<typeof northwindFixture>;

const round = ({ calls, isFinal = false }: RoundParams): string =>
  JSON.stringify({
    calls: calls.map((call) => ({ tool: call.tool, args: call.args ?? {}, onlyIf: call.onlyIf })),
    ...(isFinal ? { final: true } : {}),
  });

const sayText = (text: string): string => round({ calls: [{ tool: 'say', args: { text } }] });

const handleOfWebhook = (userMessage: string): string =>
  new RegExp(`"handle":"(s\\d+)","title":"[^"]*${WEBHOOK_TITLE}`).exec(userMessage)?.[1] ?? 'none';

const markTheWebhook = (userMessage: string): string =>
  round({
    calls: [{ tool: 'test.mark', args: { sessionId: { handle: handleOfWebhook(userMessage) } } }],
    isFinal: true,
  });

const markBySpoken = round({
  calls: [{ tool: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } }],
  isFinal: true,
});

const say = (text: string) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports: kit.ports });

const loop = () => store.getState().voiceLoop;

const kinds = () => loop()?.items.map((item) => item.kind) ?? [];

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  fx = northwindFixture();
  store.setState(fx.state);
  kit = voiceTestKit({ store, names: { 'the webhook one': fx.s2.id } });
});

describe('the tool loop', () => {
  it('looks first, then acts on the handle it was given, then ends on its own line', async () => {
    model.say({ text: round({ calls: [{ tool: 'look.sessions' }] }) });
    model.say({ text: markTheWebhook });

    await expect(say('mark the webhook retry')).resolves.toBe('planned');

    expect(kit.log).toEqual([`mark:${fx.s2.id}`]);
    expect(model.prompts).toHaveLength(2);
    expect(model.prompts[1]?.userMessage).toContain('look.sessions');
    expect(model.prompts[1]?.userMessage).not.toContain(fx.s2.id);
    expect(kinds()).toEqual(['read', 'action', 'end']);
    expect(loop()?.status).toBe('done');
    expect(loop()?.items[0]).toMatchObject({
      kind: 'read',
      tool: 'look.sessions',
      isUntrusted: false,
    });
  });

  it('lists only the tools the sentence can need, and keeps the rest one look away', async () => {
    model.say({
      text: round({ calls: [{ tool: 'look.tools', args: { query: 'mark a session' } }] }),
    });
    model.say({ text: markBySpoken });

    await expect(say('flag the webhook retry')).resolves.toBe('planned');

    expect(model.prompts[0]?.userMessage).not.toContain('- test.mark(');
    expect(model.prompts[0]?.userMessage).toContain('more do tools exist');
    expect(model.prompts[1]?.userMessage).toContain('look.tools({"query":"mark a session"})');
    expect(model.prompts[1]?.userMessage).toContain('- test.mark(');
    expect(kit.log).toEqual([`mark:${fx.s2.id}`]);
    expect(kinds()).toEqual(['action', 'end']);
  });

  it('counts a look.tools call against the call limit and tells the model when nothing matches', async () => {
    model.say({ text: round({ calls: [{ tool: 'look.tools', args: { query: 'qqqq' } }] }) });
    model.say({ text: sayText('I cannot do that.') });

    await say('flag the webhook retry');

    expect(model.prompts[1]?.userMessage).toContain('No do tool matches those words');
    expect(loop()?.calls).toBe(1);
    expect(kit.log).toEqual([]);
  });

  it('answers a question with the looks and one say, and keeps the refs of its target', async () => {
    model.say({ text: round({ calls: [{ tool: 'look.sessions' }] }) });
    model.say({
      text: (userMessage) =>
        round({
          calls: [
            {
              tool: 'say',
              args: {
                text: 'The webhook retry is open.',
                target: { handle: handleOfWebhook(userMessage) },
              },
            },
          ],
        }),
    });

    await say('what is the newest session');

    expect(kit.log).toEqual([]);
    expect(kinds()).toEqual(['read', 'answer']);
    expect(loop()?.items[1]).toMatchObject({
      kind: 'answer',
      markdown: 'The webhook retry is open.',
      refs: [{ kind: 'session', id: fx.s2.id }],
    });
    expect(loop()?.status).toBe('done');
  });

  it('writes the language of most of the last phrases, but follows a long phrase in its own', async () => {
    const earlier = (id: string, language: string) =>
      turnEntryOf({
        id,
        said: 'una frase',
        languages: [language],
        source: 'voice',
        outcome: 'Done',
        status: 'done',
        steps: [],
        createdAt: '2026-10-07T08:00:00.000Z',
        workspaceId: fx.workspace.id,
        threadId: null,
      });
    store.setState(turnsStateOf({ entries: ['a', 'b', 'c', 'd'].map((id) => earlier(id, 'it')) }));
    model.say({ text: sayText('Fatto.') });
    model.say({ text: sayText('Done.') });

    await store
      .getState()
      .submitUtterance({ text: "Let's go", language: 'en', source: 'voice', ports: kit.ports });
    await store.getState().submitUtterance({
      text: 'please update the main branch of payments-api',
      language: 'en',
      source: 'voice',
      ports: kit.ports,
    });

    expect(model.prompts[0]?.userMessage).toContain('Language: it');
    expect(model.prompts[1]?.userMessage).toContain('Language: en');
  });

  it('shows no row for a lone target the sentence already names, and still remembers it', async () => {
    model.say({ text: round({ calls: [{ tool: 'look.sessions' }] }) });
    model.say({
      text: (userMessage) =>
        round({
          calls: [
            {
              tool: 'say',
              args: {
                text: `${WEBHOOK_TITLE} is open.`,
                target: { handle: handleOfWebhook(userMessage) },
              },
            },
          ],
        }),
    });

    await say('what is the newest session');

    expect(loop()?.items[1]).toMatchObject({ kind: 'answer', refs: [] });
    expect(store.getState().voiceThread?.focus).toEqual([
      expect.objectContaining({ kind: 'session', id: fx.s2.id }),
    ]);
  });

  it('answers a question on the app from the guide, with the page as a row that is not a topic', async () => {
    model.say({
      text: round({ calls: [{ tool: 'look.guide', args: { query: 'rebase conflict' } }] }),
    });
    model.say({
      text: (userMessage) =>
        round({
          calls: [
            {
              tool: 'say',
              args: {
                text: 'A rebase conflict keeps the branch and asks what to do.',
                target: { handle: /"opens":"(g\d+)"/.exec(userMessage)?.[1] ?? 'none' },
              },
            },
          ],
        }),
    });

    await say('how does a rebase conflict work');

    expect(model.prompts[1]?.userMessage).toContain('look.guide({"query":"rebase conflict"})');
    expect(model.prompts[1]?.userMessage).toContain('"page":"Guide: Commits"');
    expect(kinds()).toEqual(['read', 'answer']);
    expect(loop()?.items[0]).toMatchObject({ kind: 'read', label: 'Guide', isUntrusted: false });
    expect(loop()?.items[1]).toMatchObject({
      kind: 'answer',
      refs: [{ kind: 'guide', id: 'commits', label: 'Guide: Commits' }],
    });
    expect(store.getState().voiceThread?.focus.some((ref) => ref.kind === 'guide')).toBe(false);
    expect(kit.log).toEqual([]);
  });

  it('says the guide can not be read when it failed to load, never that it has nothing', async () => {
    const loaded = guideIndexSlot.index;
    guideIndexSlot.index = null;
    vi.doMock('../../../features/voice/guide/guideIndex', () => {
      throw new Error('chunk load failed');
    });
    model.say({
      text: round({ calls: [{ tool: 'look.guide', args: { query: 'rebase conflict' } }] }),
    });

    await say('how does a rebase conflict work');
    vi.doUnmock('../../../features/voice/guide/guideIndex');
    guideIndexSlot.index = loaded;

    expect(model.prompts[1]?.userMessage).toContain("The guide can't be read right now.");
    expect(model.prompts[1]?.userMessage).not.toContain('The guide has nothing');
  });

  it('refuses a fifth round with an end line', async () => {
    for (let index = 0; index < 5; index += 1) {
      model.say({ text: round({ calls: [{ tool: 'look.board' }] }) });
    }

    await say('keep looking at the board');

    expect(model.prompts).toHaveLength(4);
    expect(loop()?.status).toBe('failed');
    expect(loop()?.items.at(-1)).toEqual({ kind: 'end', text: 'I stopped after 4 rounds.' });
  });

  it('refuses a round that would pass eight tool calls', async () => {
    model.say({
      text: round({ calls: Array.from({ length: 5 }, () => ({ tool: 'look.board' })) }),
    });
    model.say({
      text: round({ calls: Array.from({ length: 4 }, () => ({ tool: 'look.settings' })) }),
    });

    await say('look at everything');

    expect(model.prompts).toHaveLength(2);
    expect(loop()?.items.at(-1)).toEqual({ kind: 'end', text: 'I stopped after 8 tool calls.' });
    expect(loop()?.calls).toBe(5);
  });

  const savedTurn = () => store.getState().voiceTurns[loop()?.id ?? ''];

  it('fails in one line when two answers after a look break and the look listed nothing', async () => {
    model.say({ text: round({ calls: [{ tool: 'look.settings' }] }) });
    model.say({ text: 'the theme is dark' });
    model.say({ text: 'the theme is dark' });

    await say('which theme is on');

    expect(loop()?.items.at(-1)).toEqual({
      kind: 'end',
      text: "That didn't work. Ask again in other words.",
    });
    expect(savedTurn()?.status).toBe('failed');
  });

  it('shows what the look listed when two answers after it break', async () => {
    model.say({ text: round({ calls: [{ tool: 'look.sessions' }] }) });
    model.say({ text: 'two of them' });
    model.say({ text: 'two of them' });

    await say('what is open');

    expect(kinds()).toEqual(['read', 'answer']);
    expect(loop()?.items[1]).toMatchObject({
      markdown: "I found these, but couldn't finish the answer.",
      refs: expect.arrayContaining([expect.objectContaining({ kind: 'session', id: fx.s2.id })]),
    });
    expect(savedTurn()?.status).toBe('failed');
  });

  it.each([
    {
      how: 'two answers after a step break',
      after: ['marked', 'marked'],
      text: "The rest didn't work. Ask for it again.",
    },
    {
      how: 'the calls run out after a step',
      after: [round({ calls: Array.from({ length: 8 }, () => ({ tool: 'look.board' })) })],
      text: 'I stopped after 8 tool calls.',
    },
    {
      how: 'the rounds run out after a step',
      before: ['look.board', 'look.settings', 'look.sessions'],
      after: [],
      text: 'I stopped after 4 rounds.',
    },
  ])('never ends green when $how', async ({ before = [], after, text }) => {
    before.forEach((tool) => model.say({ text: round({ calls: [{ tool }] }) }));
    model.say({
      text: round({
        calls: [{ tool: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } }],
      }),
    });
    after.forEach((answer) => model.say({ text: answer }));

    await say('mark the webhook one and tell me what is left');

    expect(kit.log).toEqual([`mark:${fx.s2.id}`]);
    expect(savedTurn()?.status).toBe('done');
    expect(savedTurn()?.items.at(-1)).toEqual({ kind: 'end', text, isStopped: true });
  });

  it('reads the same look again only when a step ran in between', async () => {
    const look = round({ calls: [{ tool: 'look.sessions' }] });
    model.say({ text: look });
    model.say({
      text: round({
        calls: [{ tool: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } }],
      }),
    });
    model.say({ text: look });
    model.say({ text: sayText('Marked.') });

    await say('mark the webhook one and check it');

    expect(kinds()).toEqual(['read', 'action', 'read', 'answer', 'end']);
  });

  it('keeps the phrase alive when a look fails', async () => {
    model.say({
      text: round({
        calls: [{ tool: 'look.checkLog', args: { pullRequest: { handle: 'pr1' }, check: 'lint' } }],
      }),
    });
    model.say({ text: sayText('I could not read the log.') });

    await say('why is lint red');

    expect(loop()?.items[0]).toMatchObject({
      kind: 'read',
      concluded: "That handle isn't a pull request.",
    });
    expect(model.prompts[1]?.userMessage).toContain('Could not read');
    expect(loop()?.status).toBe('done');
  });

  it('keeps the phrase alive when a step fails and tells the model', async () => {
    kit.failNext({ times: 1 });
    model.say({
      text: round({
        calls: [{ tool: 'test.flaky', args: { sessionId: { spoken: 'the webhook one' } } }],
      }),
    });
    model.say({ text: sayText('That failed.') });

    await say('flake the webhook one');

    expect(model.prompts[1]?.userMessage).toContain('Failed: The host said no.');
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(kinds()).toEqual(['action', 'answer', 'end']);
    expect(loop()?.status).toBe('failed');
  });

  it('skips a step whose condition is not met and writes the reason', async () => {
    kit.failNext({ times: 1 });
    model.say({
      text: round({
        calls: [
          { tool: 'test.flaky', args: { sessionId: { spoken: 'the webhook one' } } },
          {
            tool: 'test.mark',
            args: { sessionId: { spoken: 'the webhook one' } },
            onlyIf: { step: 1, outcome: 'ok' },
          },
        ],
        isFinal: true,
      }),
    });

    await say('flake it and then mark it');

    const steps = store.getState().voicePlan?.steps ?? [];
    expect(steps.map((step) => step.status)).toEqual(['failed', 'skipped']);
    expect(steps[1]?.reason).toBe('Skipped: step 1 did not finish.');
    expect(kit.log).toEqual([`flaky:${fx.s2.id}`]);
  });

  it('runs a step that waits for a failure, and skips it when nothing failed', async () => {
    kit.failNext({ times: 1 });
    model.say({
      text: round({
        calls: [
          { tool: 'test.flaky', args: { sessionId: { spoken: 'the webhook one' } } },
          {
            tool: 'test.mark',
            args: { sessionId: { spoken: 'the webhook one' } },
            onlyIf: { step: 1, outcome: 'failed' },
          },
        ],
        isFinal: true,
      }),
    });

    await say('flake it and mark it if that fails');

    expect(kit.log).toEqual([`flaky:${fx.s2.id}`, `mark:${fx.s2.id}`]);
    expect(store.getState().voicePlan?.steps.map((step) => step.status)).toEqual([
      'failed',
      'done',
    ]);
  });

  it('skips the step that waits for a failure when the first step worked', async () => {
    model.say({
      text: round({
        calls: [
          { tool: 'test.flaky', args: { sessionId: { spoken: 'the webhook one' } } },
          {
            tool: 'test.mark',
            args: { sessionId: { spoken: 'the webhook one' } },
            onlyIf: { step: 1, outcome: 'failed' },
          },
        ],
        isFinal: true,
      }),
    });

    await say('flake it and mark it if that fails');

    const steps = store.getState().voicePlan?.steps ?? [];
    expect(steps.map((step) => step.status)).toEqual(['done', 'skipped']);
    expect(steps[1]?.reason).toBe('Skipped: step 1 did not fail.');
  });

  it('keeps going when the hotkey writes a new heard line during a round', async () => {
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    model.say({ text: markBySpoken, gate });

    const first = say('mark the newest one');
    await vi.waitFor(() => expect(model.prompts).toHaveLength(1));
    store.getState().voiceShowHeard({
      heard: {
        id: 'another-phrase',
        captureId: null,
        said: 'something else',
        pendingWords: '',
        source: 'typed',
        language: 'en',
        verdict: 'working',
        error: null,
      },
    });
    open();

    await expect(first).resolves.toBe('planned');
    expect(kit.log).toEqual([`mark:${fx.s2.id}`]);
    expect(loop()?.status).toBe('done');
  });

  it('drops the older loop when a newer phrase takes the loop', async () => {
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    model.say({ text: markBySpoken, gate });
    model.say({ text: sayText('Newer answer.') });

    const first = say('mark the newest one');
    await vi.waitFor(() => expect(model.prompts).toHaveLength(1));
    const second = say('what is on the board');
    await second;
    open();

    await expect(first).resolves.toBe('empty');
    expect(kit.log).toEqual([]);
    expect(loop()?.said).toBe('what is on the board');
  });

  const hangAfterLooking = async (): Promise<void> => {
    model.say({ text: round({ calls: [{ tool: 'look.sessions' }] }) });
    model.say({ text: markBySpoken, gate: new Promise<void>(() => undefined) });
    void say('mark the webhook retry');
    await vi.waitFor(() => expect(model.prompts).toHaveLength(2));
  };

  const turnSaid = (text: string) =>
    Object.values(store.getState().voiceTurns).find((turn) => turn.said === text);

  it('closes the saved turn when Esc stops it while it still looks', async () => {
    await hangAfterLooking();
    expect(turnSaid('mark the webhook retry')?.status).toBe('running');

    await store.getState().cancelVoiceLoop();

    await vi.waitFor(() =>
      expect(turnSaid('mark the webhook retry')).toMatchObject({
        status: 'cancelled',
        outcome: 'Cancelled.',
      }),
    );
    expect(turnSaid('mark the webhook retry')?.items.at(-1)).toEqual({
      kind: 'end',
      text: 'Cancelled.',
    });
  });

  it('closes the saved turn when a newer phrase takes over while it still looks', async () => {
    await hangAfterLooking();
    model.say({ text: sayText('Nothing else waits.') });

    await say('what else waits on me today');

    await vi.waitFor(() =>
      expect(turnSaid('mark the webhook retry')).toMatchObject({
        status: 'cancelled',
        outcome: 'Replaced by a newer phrase.',
      }),
    );
    expect(kit.log).toEqual([]);
  });

  it('ends a fourth round as done when its steps are the whole job', async () => {
    const mark = { tool: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } };
    model.say({ text: round({ calls: [{ tool: 'look.board' }] }) });
    model.say({ text: round({ calls: [{ tool: 'look.settings' }] }) });
    model.say({ text: round({ calls: [{ tool: 'look.sessions' }] }) });
    model.say({ text: round({ calls: [mark], isFinal: true }) });

    await say('mark the webhook one');

    expect(model.prompts).toHaveLength(4);
    expect(kit.log).toEqual([`mark:${fx.s2.id}`]);
    expect(loop()?.status).toBe('done');
    expect(loop()?.items.at(-1)).not.toEqual({ kind: 'end', text: 'I stopped after 4 rounds.' });
  });

  it('keeps the model numbering when two calls are identical and a condition points past them', async () => {
    kit.failNext({ times: 1 });
    const flaky = { tool: 'test.flaky', args: { sessionId: { spoken: 'the webhook one' } } };
    model.say({
      text: round({
        calls: [
          flaky,
          { ...flaky, onlyIf: { step: 1, outcome: 'failed' } },
          {
            tool: 'test.mark',
            args: { sessionId: { spoken: 'the webhook one' } },
            onlyIf: { step: 2, outcome: 'ok' },
          },
        ],
        isFinal: true,
      }),
    });

    await say('flake it, flake it again if it fails, then mark it');

    expect(kit.log).toEqual([`flaky:${fx.s2.id}`, `flaky:${fx.s2.id}`, `mark:${fx.s2.id}`]);
    expect(store.getState().voicePlan?.steps.map((step) => step.status)).toEqual([
      'failed',
      'done',
      'done',
    ]);
  });

  it('plans against the screen of the moment the phrase was said', async () => {
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    store.setState({ currentSessionId: fx.s1.id });
    model.say({ text: markBySpoken, gate });

    const first = say('mark the webhook one');
    await vi.waitFor(() => expect(model.prompts).toHaveLength(1));
    store.setState({ currentSessionId: fx.s2.id });
    open();
    await first;

    expect(store.getState().voicePlan?.screen.sessionId).toBe(fx.s1.id);
  });
});
