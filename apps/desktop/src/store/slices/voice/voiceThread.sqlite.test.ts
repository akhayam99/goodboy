vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { listVoiceThreads } from '@goodboy/db/voice-thread';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { PlanInputStep } from '../../../features/commands/plan';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import { focusRefsOfPlan } from '../../../features/voice/thread/focusRefsOfPlan';
import { githubPrRecordOf } from '../../../test/storyHarness/githubPrRecordOf';
import { linearTaskOf } from '../../../test/storyHarness/linearTaskOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const ROUNDING = aSession({
  goal: 'Fix the rounding drift in the settlement export',
  workspaceId: NORTHWIND,
});
const WEBHOOKS = aSession({ goal: 'Retry webhooks without double credit', workspaceId: NORTHWIND });

type AuxArgs = {
  readonly providerId: string;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

type AuxCall = {
  readonly args: AuxArgs;
};

type Reply = {
  readonly text?: string;
  readonly exitCode?: number;
  readonly gate?: Promise<void>;
};

type SayParams = {
  readonly text: string;
};

type MarkParams = {
  readonly spoken: string;
};

type TurnsParams = {
  readonly count: number;
};

type Gate = {
  readonly promise: Promise<void>;
  readonly open: () => void;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let ports: VoicePorts;
let replies: Array<Reply>;
let prompts: Array<AuxArgs>;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

const mark = ({ spoken }: MarkParams): ReadonlyArray<PlanInputStep> => [
  { commandId: 'test.mark', args: { sessionId: { spoken } } },
];

const PLANS: { readonly [said: string]: ReadonlyArray<PlanInputStep> } = {
  'mark the webhooks one': mark({ spoken: 'retry webhooks' }),
  'mark the rounding one': mark({ spoken: 'rounding drift' }),
  'mark it': mark({ spoken: 'it' }),
  'mark that session': mark({ spoken: 'that session' }),
  'send it': [{ commandId: 'test.send', args: { sessionId: { spoken: 'it' } } }],
};

const gateOf = (): Gate => {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
};

const summarize = async ({ args }: AuxCall) => {
  prompts.push(args);
  const reply = replies.shift() ?? { text: '{"steps":[],"notUnderstood":true}' };
  if (reply.gate !== undefined) {
    await reply.gate;
  }
  const text = reply.text ?? '';
  return {
    stdout:
      args.providerId === 'anthropic' ? JSON.stringify({ result: text, subtype: 'success' }) : text,
    stderr: reply.exitCode === undefined ? '' : 'provider down',
    exitCode: reply.exitCode ?? 0,
  };
};

const say = ({ text }: SayParams) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports });

const thread = () => store.getState().voiceThread;

const savedThreads = () => listVoiceThreads({ db: storySqlite(), workspaceId: NORTHWIND });

const foldCalls = () => prompts.filter((prompt) => prompt.systemPrompt.includes('running summary'));

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await storySqlite().execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
    [NORTHWIND],
  );
  replies = [];
  prompts = [];
  stubStoryInvoke({ summarize_session: summarize, summarize_cancel: null });
  store.setState({
    sessions: [ROUNDING, WEBHOOKS],
    currentSessionId: ROUNDING.id,
    currentWorkspaceId: NORTHWIND,
  });
  kit = voiceTestKit({ store, extra: commandMap });
  ports = {
    ...kit.ports,
    resolveArgs: resolveSpokenArgs,
    focusOf: ({ plan, state }) =>
      focusRefsOfPlan({ plan, commands: kit.ports.commands, state, now: Date.now() }),
    understand: async ({ text }) => PLANS[text] ?? null,
  };
});

describe('the conversation focus', () => {
  it('pushes what each finished plan touched, newest first and without duplicates', async () => {
    await say({ text: 'mark the webhooks one' });
    await say({ text: 'mark the rounding one' });
    await say({ text: 'mark the webhooks one' });

    expect(thread()?.workspaceId).toBe(NORTHWIND);
    expect(thread()?.focus).toEqual([
      { kind: 'session', id: WEBHOOKS.id, label: WEBHOOKS.goal },
      { kind: 'session', id: ROUNDING.id, label: ROUNDING.goal },
    ]);
    expect(thread()?.turns.map((turn) => turn.said)).toEqual([
      'mark the webhooks one',
      'mark the rounding one',
      'mark the webhooks one',
    ]);
    expect(await savedThreads()).toEqual([thread()]);
  });

  it('reads "it" from the focus before the screen and says so on the step', async () => {
    await say({ text: 'mark the webhooks one' });
    kit.log.length = 0;

    await say({ text: 'mark it' });

    expect(store.getState().currentSessionId).toBe(ROUNDING.id);
    expect(kit.log).toEqual([`mark:${WEBHOOKS.id}`]);
    expect(store.getState().voicePlan?.steps[0]?.fromEarlier).toEqual(['sessionId']);
  });

  it('reads "that session" from the focus by kind', async () => {
    await say({ text: 'mark the webhooks one' });
    kit.log.length = 0;

    await say({ text: 'mark that session' });

    expect(kit.log).toEqual([`mark:${WEBHOOKS.id}`]);
  });

  it('asks which one before a confirm step when "it" and the screen disagree', async () => {
    await say({ text: 'mark the webhooks one' });
    kit.log.length = 0;

    await say({ text: 'send it' });

    const pending = store.getState().voicePlan?.steps[0]?.pending;
    expect(kit.log).toEqual([]);
    expect(pending?.kind === 'clarify' ? pending.question : null).toBe(
      'Which session? The screen shows another one.',
    );
    expect(
      pending?.kind === 'clarify'
        ? pending.candidates.map((candidate) => [candidate.label, candidate.detail])
        : [],
    ).toEqual([
      [WEBHOOKS.goal, 'Talked about'],
      [ROUNDING.goal, 'On screen'],
    ]);
  });

  it('runs the confirm step on the one talked about when the screen shows the same', async () => {
    store.setState({ currentSessionId: WEBHOOKS.id });
    await say({ text: 'mark the webhooks one' });
    kit.log.length = 0;

    await say({ text: 'send it' });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    expect(store.getState().voicePlan?.steps[0]?.fromEarlier).toEqual(['sessionId']);
  });

  it('falls back to the screen when nothing was talked about', async () => {
    await say({ text: 'mark it' });

    expect(kit.log).toEqual([`mark:${ROUNDING.id}`]);
    expect(store.getState().voicePlan?.steps[0]?.fromEarlier).toBeUndefined();
  });

  it('gives the coordinator the labels talked about, never the ids', async () => {
    await say({ text: 'mark the webhooks one' });
    replies.push({ text: '{"steps":[],"notUnderstood":true}' });

    await say({ text: 'is its pull request green?' });

    const message = prompts.at(-1)?.userMessage ?? '';
    expect(message).toContain(`Talking about, newest first: ${WEBHOOKS.goal} (session)`);
    expect(message).toMatch(/Turn \d{4}-\d{2}-\d{2} \d{2}:\d{2}: said "mark the webhooks one"/);
    const talkingLine = message.split('\n').find((line) => line.startsWith('Talking about'));
    expect(talkingLine).not.toContain(WEBHOOKS.id);
  });
});

describe('a new thread', () => {
  it('does not start after a long pause: the conversation goes on', async () => {
    await say({ text: 'mark the webhooks one' });
    const old = thread();
    const idle = new Date(Date.now() - 31 * 60_000).toISOString();
    store.setState({ voiceThread: old === null ? null : { ...old, lastAt: idle } });
    kit.log.length = 0;

    await say({ text: 'mark it' });

    expect(kit.log).toEqual([`mark:${WEBHOOKS.id}`]);
    expect(thread()?.id).toBe(old?.id);
    expect(thread()?.turns).toHaveLength(2);
    expect((await savedThreads()).map((row) => row.id)).toEqual([old?.id]);
  });

  it('starts when the developer says new topic, and nothing else runs', async () => {
    await say({ text: 'mark the webhooks one' });
    const old = thread();
    kit.log.length = 0;

    await expect(say({ text: 'new topic' })).resolves.toBe('planned');

    expect(kit.log).toEqual([]);
    expect(thread()?.id).not.toBe(old?.id);
    expect(thread()?.focus).toEqual([]);
    expect(await savedThreads()).toHaveLength(2);

    await say({ text: 'mark it' });
    expect(kit.log).toEqual([`mark:${ROUNDING.id}`]);
  });

  it('starts on nuovo argomento too', async () => {
    await say({ text: 'mark the webhooks one' });
    const old = thread();

    await say({ text: 'nuovo argomento' });

    expect(thread()?.id).not.toBe(old?.id);
  });

  it('folds the old topic into its summary in the background when a new topic starts', async () => {
    await say({ text: 'mark the webhooks one' });
    const old = thread();
    replies.push({ text: 'Marked the webhooks session.' });

    await say({ text: 'new topic' });

    await vi.waitFor(async () => {
      const closed = (await savedThreads()).find((row) => row.id === old?.id);
      expect(closed?.summary).toBe('Marked the webhooks session.');
    });
    const closed = (await savedThreads()).find((row) => row.id === old?.id);
    expect(closed?.turns).toEqual([]);
    const topics = store.getState().voiceTopics;
    expect(topics.map((topic) => topic.id).sort()).toEqual([thread()?.id, old?.id].sort());
    expect(topics.find((topic) => topic.id === old?.id)?.summary).toBe(
      'Marked the webhooks session.',
    );
  });

  it('keeps the old topic turns when its fold fails and warns once', async () => {
    await say({ text: 'mark the webhooks one' });
    const old = thread();
    replies.push({ text: '' });

    await say({ text: 'new topic' });

    await vi.waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe(
        "Couldn't shorten the voice conversation",
      ),
    );
    const kept = (await savedThreads()).find((row) => row.id === old?.id);
    expect(kept?.turns).toHaveLength(1);
    expect(kept?.summary).toBe('');
  });

  it('picks up the saved thread after a restart', async () => {
    await say({ text: 'mark the webhooks one' });
    store.setState({ voiceThread: null });
    kit.log.length = 0;

    await say({ text: 'mark it' });

    expect(kit.log).toEqual([`mark:${WEBHOOKS.id}`]);
  });
});

describe('the summary', () => {
  const sayTurns = async ({ count }: TurnsParams) => {
    for (let turn = 0; turn < count; turn += 1) {
      await say({ text: turn % 2 === 0 ? 'mark the webhooks one' : 'mark the rounding one' });
    }
  };

  it('makes no fold call before the twelfth turn, then folds the oldest six', async () => {
    await sayTurns({ count: 11 });
    expect(foldCalls()).toHaveLength(0);
    expect(thread()?.turns).toHaveLength(11);
    const first = thread()?.turns[0];
    replies.push({ text: 'Marked the webhooks and rounding sessions on Northwind.' });

    await sayTurns({ count: 1 });

    await vi.waitFor(() => expect(thread()?.summary).not.toBe(''));
    expect(thread()?.summary).toBe('Marked the webhooks and rounding sessions on Northwind.');
    expect(thread()?.turns).toHaveLength(6);
    expect(foldCalls()).toHaveLength(1);
    expect(thread()?.turns.some((turn) => turn.id === first?.id)).toBe(false);
    expect(foldCalls()[0]?.userMessage).toContain('said "mark the webhooks one"');
    const [saved] = await savedThreads();
    expect(saved?.summary).toBe('Marked the webhooks and rounding sessions on Northwind.');
  });

  it('keeps the turns when the fold fails and folds them on the next turn', async () => {
    await sayTurns({ count: 11 });
    replies.push({ text: '' });

    await sayTurns({ count: 1 });

    await vi.waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe(
        "Couldn't shorten the voice conversation",
      ),
    );
    expect(foldCalls()).toHaveLength(1);
    expect(thread()?.turns).toHaveLength(12);
    expect(thread()?.summary).toBe('');

    replies.push({ text: 'Marked two sessions.' });
    await sayTurns({ count: 1 });

    await vi.waitFor(() => expect(thread()?.summary).toBe('Marked two sessions.'));
    expect(thread()?.turns).toHaveLength(6);
  });

  it('warns once per topic while the provider is down, not on every turn', async () => {
    await sayTurns({ count: 11 });
    replies.push({ text: '' });
    await sayTurns({ count: 1 });
    await vi.waitFor(() => expect(foldCalls()).toHaveLength(1));
    await vi.waitFor(() =>
      expect(
        store
          .getState()
          .notifications.filter((note) => note.title === "Couldn't shorten the voice conversation"),
      ).toHaveLength(1),
    );
    replies.push({ text: '' });

    await sayTurns({ count: 1 });

    await vi.waitFor(() => expect(foldCalls()).toHaveLength(2));
    replies.push({ text: '' });
    await sayTurns({ count: 1 });
    await vi.waitFor(() => expect(foldCalls()).toHaveLength(3));
    expect(
      store
        .getState()
        .notifications.filter((note) => note.title === "Couldn't shorten the voice conversation"),
    ).toHaveLength(1);
  });

  it('drops a late summary for a thread that was replaced meanwhile', async () => {
    await sayTurns({ count: 11 });
    replies.push({ text: '' });
    await sayTurns({ count: 1 });
    await vi.waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe(
        "Couldn't shorten the voice conversation",
      ),
    );
    const old = thread();
    const gate = gateOf();
    replies.push({ text: 'Too late.', gate: gate.promise });

    const late = store.getState().foldVoiceThread({
      workspaceId: NORTHWIND,
      threadId: old?.id ?? '',
    });
    await vi.waitFor(() => expect(foldCalls()).toHaveLength(2));
    await say({ text: 'new topic' });
    const fresh = thread();
    gate.open();

    await expect(late).resolves.toBe(false);
    expect(thread()).toEqual(fresh);
    expect((await savedThreads()).some((row) => row.summary === 'Too late.')).toBe(false);
  });
});

describe('a failed save', () => {
  it('keeps the old thread and shows the error', async () => {
    await say({ text: 'mark the webhooks one' });
    const before = thread();
    injectDbFault({ match: /INSERT INTO voice_threads/ });

    await say({ text: 'mark the rounding one' });

    expect(thread()).toEqual(before);
    await vi.waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe(
        "Couldn't save the voice conversation",
      ),
    );
  });
});

describe('a follow-up about tracker work', () => {
  const OWNER_PHRASE = 'ma la card nuova degli appuntamenti a che stato è?';

  const seedTracker = () => {
    const at = Date.now();
    store.getState().noteTrackerFetch({
      workspaceId: NORTHWIND,
      provider: 'linear',
      records: [
        linearTaskOf({
          id: 'lin-42',
          identifier: 'NW-42',
          title: 'New appointments card',
          updatedAt: '2026-12-15T12:00:00.000Z',
        }),
      ],
      fetchedAt: at,
    });
    store.getState().noteTrackerFetch({
      workspaceId: NORTHWIND,
      provider: 'github',
      records: [
        githubPrRecordOf({
          number: 57,
          title: 'Show the new appointments card',
          headBranch: 'nw/NW-42-appointments-card',
          updatedAt: '2026-12-15T12:30:00.000Z',
          checks: 'failure',
        }),
      ],
      fetchedAt: at,
    });
  };

  it('puts the task and its pull request on the focus, then answers its PR from earlier', async () => {
    seedTracker();
    ports = {
      ...ports,
      understand: async ({ text }) =>
        text === OWNER_PHRASE
          ? [
              {
                commandId: 'ask.status',
                args: {
                  thing: { spoken: 'la card nuova degli appuntamenti' },
                  gloss: 'the new appointments card',
                },
              },
            ]
          : null,
    };

    await say({ text: OWNER_PHRASE });

    expect(thread()?.focus.map((ref) => ref.kind)).toEqual(['task', 'pullRequest']);
    expect(thread()?.focus[0]?.label).toBe('New appointments card');

    await say({ text: 'e la sua PR è verde?' });

    const step = store.getState().voicePlan?.steps[0];
    expect(step?.commandId).toBe('ask.prChecks');
    expect(step?.fromEarlier).toEqual(['pullRequest']);
    const outcome = step?.outcome;
    const answer = outcome !== null && outcome?.isOk === true ? outcome.answer : undefined;
    expect(answer?.headline).toBe('No: checks failing on Show the new appointments card');
  });

  it('stores what the card answered on the turn, not what was asked', async () => {
    seedTracker();
    ports = {
      ...ports,
      understand: async ({ text }) =>
        text === OWNER_PHRASE
          ? [
              {
                commandId: 'ask.status',
                args: { thing: { spoken: 'NW-42' } },
              },
            ]
          : (PLANS[text] ?? null),
    };

    await say({ text: OWNER_PHRASE });
    await say({ text: 'mark the webhooks one' });

    const saved = (await savedThreads())[0];
    expect(saved?.turns.map((turn) => turn.headline)).toEqual([
      'New appointments card is in progress; its pull request is failing checks (pull request #57 · Open, checks failing)',
      voiceTurnListOf({ state: store.getState() })[0]?.outcome,
    ]);
  });
});
