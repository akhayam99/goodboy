vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { evalFixture } from '../../../__tests__/voice/eval/testing/evalWorld';
import { terminalSeenWorld } from '../../../__tests__/voice/eval/testing/worlds/terminalSeenWorld';
import { leadViewsOf } from '../../../__tests__/voice/eval/testing/leadViewsOf';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { ResolvedArgs } from '../../../features/commands/resolvedArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { focusRefsOfPlan } from '../../../features/voice/thread/focusRefsOfPlan';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  scriptedVoiceModel,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type Run = {
  readonly id: string;
  readonly args: ResolvedArgs;
};

type SayParams = {
  readonly text: string;
};

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let fx: ReturnType<typeof evalFixture>;
let runs: Array<Run>;
let ports: VoicePorts;
let model: ReturnType<typeof scriptedVoiceModel>;

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  fx = evalFixture();
  await storySqlite().execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
    [fx.workspace.id],
  );
  const running = fx.state.agentTurnState?.[fx.a2.id];
  store.setState({
    ...fx.state,
    autoTreeViews: leadViewsOf({ fx }),
    agentTurnState: {
      ...fx.state.agentTurnState,
      ...(running === undefined ? {} : { [fx.a1.id]: running }),
    },
    currentSessionId: null,
    currentWorkspaceId: fx.workspace.id,
  });
  runs = [];
  const spied = commands.map((command): AnyVoiceCommand =>
    command.area === 'questions'
      ? command
      : {
          ...command,
          prepare: async () => undefined,
          run: async ({ args }) => {
            runs.push({ id: command.id, args });
            return { isOk: true, touched: [] };
          },
        },
  );
  ports = {
    ...voiceTestKit({ store, extra: spied }).ports,
    commands: spied,
    resolveArgs: resolveSpokenArgs,
    understand: async () => null,
    focusOf: ({ plan, state }) =>
      focusRefsOfPlan({ plan, commands: spied, state, now: Date.now() }),
  };
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
});

const say = async ({ text }: SayParams): Promise<void> => {
  await store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports });
};

const askWhatRuns = async (): Promise<void> => {
  model.say({ text: JSON.stringify({ calls: [{ tool: 'ask.running', args: {} }], final: true }) });
  await say({ text: "what's running?" });
};

describe('the rows of a list the assistant just showed', () => {
  it('stops the Lead of the second row for "stop the second one", with no model round', async () => {
    await askWhatRuns();
    const rounds = model.prompts.length;

    await say({ text: 'stop the second one' });

    expect(store.getState().voiceThread?.turns[0]?.rows?.map((row) => row.id)).toEqual([
      fx.s1.id,
      fx.s2.id,
    ]);
    expect(model.prompts.length).toBe(rounds);
    expect(runs.map((run) => [run.id, run.args.session])).toEqual([['lead.stop', fx.s2.id]]);
  });

  it('gives the model the rows in the order shown', async () => {
    await askWhatRuns();
    model.say({ text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Ok.' } }] }) });

    await say({ text: 'and which one costs more?' });

    expect(model.prompts.at(-1)?.userMessage).toContain(
      `listed in this order: 1. ${fx.s1.goal} | 2. ${fx.s2.goal}`,
    );
  });

  it('takes the only row for "stop the first one" when one session runs', async () => {
    store.setState({ agentTurnState: fx.state.agentTurnState ?? {} });
    await askWhatRuns();

    await say({ text: 'stop the first one' });

    expect(runs.map((run) => [run.id, run.args.session])).toEqual([['lead.stop', fx.s2.id]]);
  });

  it('never takes a row for "it": a list has no single thing to point at', async () => {
    await askWhatRuns();

    await say({ text: 'pin it' });

    expect(runs).toEqual([]);
  });
});

describe('a question the app asked back', () => {
  it('is in the memory with its choices, and still there after a restart', async () => {
    model.say({
      text: JSON.stringify({
        calls: [{ tool: 'session.pin', args: { session: { spoken: 'this' } } }],
        final: true,
      }),
    });
    await say({ text: 'pin one' });
    const asked = store.getState().voiceThread?.turns.at(-1)?.asked;
    store.setState({ voiceThread: null, voiceTopics: [], voiceLoop: null, voicePlan: null });
    await store.getState().loadVoiceThread({ workspaceId: fx.workspace.id });
    model.say({ text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Ok.' } }] }) });

    await say({ text: 'the one about the retries' });

    expect(asked?.question).toBe('Which session?');
    expect(asked?.options.length).toBeGreaterThan(1);
    expect(model.prompts.at(-1)?.userMessage).toContain('asked "Which session?" (options: ');
    expect(model.prompts.at(-1)?.userMessage).toContain('no reply yet');
  });
});

describe('a correction of the turn before', () => {
  it('offers the model the tool that turn used, whatever the new words are', async () => {
    model.say({
      text: JSON.stringify({
        calls: [{ tool: 'session.unpin', args: { session: { spoken: 'webhook retry' } } }],
        final: true,
      }),
    });
    await say({ text: 'take the webhook retry session off the top' });
    model.say({ text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Ok.' } }] }) });

    await say({ text: 'no, I meant the settlement export one' });

    expect(model.prompts.at(-1)?.userMessage).toContain('- session.unpin(');
  });
});

describe('words that point through the session talked about', () => {
  it('finds "its reviewer" as the reviewer', async () => {
    const command = commands.find((candidate) => candidate.id === 'agent.message');

    const result = await resolveSpokenArgs({
      schema: command?.args ?? {},
      raw: { agent: { spoken: 'its reviewer' }, text: 'check the retry guard again' },
      picked: {},
      outcomes: [],
      screen: { sessionId: null },
      risk: 'confirm',
      state: store.getState(),
      focus: [{ kind: 'session', id: fx.s2.id, label: fx.s2.goal }],
    });

    expect(result.kind === 'resolved' && result.args.agent).toBe(fx.a2.id);
  });

  it('takes the one Lead of the session for "it", with no question', async () => {
    const command = commands.find((candidate) => candidate.id === 'lead.send');

    const result = await resolveSpokenArgs({
      schema: command?.args ?? {},
      raw: { session: { spoken: 'it' }, lead: { spoken: 'it' }, text: 'add a test' },
      picked: {},
      outcomes: [],
      screen: { sessionId: fx.s1.id },
      risk: 'confirm',
      state: store.getState(),
      focus: [{ kind: 'session', id: fx.s1.id, label: fx.s1.goal }],
    });

    expect(result.kind).toBe('resolved');
  });
});

describe('a terminal tab named by what it does', () => {
  it.each(['quello che aspetta', 'the one that waits', 'the waiting one'])(
    'finds the tab that waits for input for "%s"',
    async (spoken) => {
      const world = terminalSeenWorld({
        fx,
        evalCase: { id: 'v3-waits', lang: 'en', on: 'board', said: '', plan: [] },
      });
      stubStoryInvoke({ ...world?.invoke });
      store.setState({ ...world?.state });
      await world?.warm();
      const command = commands.find((candidate) => candidate.id === 'terminal.press');

      const result = await resolveSpokenArgs({
        schema: command?.args ?? {},
        raw: { tab: { spoken }, keys: 'enter' },
        picked: {},
        outcomes: [],
        screen: { sessionId: null },
        risk: 'act',
        state: store.getState(),
      });

      expect(result.kind === 'resolved' && result.args.tab).toBe('tab-deploy');
    },
  );
});

describe('a request for coding work', () => {
  it('shows the model the Lead of the open session as the one to hand the work to', async () => {
    store.setState({ currentSessionId: fx.s1.id, autoTreeViews: leadViewsOf({ fx }) });
    model.say({ text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Ok.' } }] }) });

    await say({ text: 'add a test for the half even rounding' });

    expect(model.prompts.at(-1)?.userMessage).toContain('- lead.send(');
    expect(model.prompts.at(-1)?.userMessage).not.toContain('- session.start(');
    expect(model.prompts.at(-1)?.userMessage).not.toContain('- session.startRun(');
  });

  it('shows the model a new run when the open session has no Lead', async () => {
    store.setState({ currentSessionId: fx.s1.id, autoTreeViews: {} });
    model.say({ text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Ok.' } }] }) });

    await say({ text: 'add a test for the half even rounding' });

    expect(model.prompts.at(-1)?.userMessage).toContain('- session.startRun(');
    expect(model.prompts.at(-1)?.userMessage).not.toContain('- lead.send(');
    expect(model.prompts.at(-1)?.userMessage).not.toContain('- session.start(');
  });

  it('shows the model a new session as the way to hand the work over with no session open', async () => {
    store.setState({ currentSessionId: null });
    model.say({ text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Ok.' } }] }) });

    await say({ text: 'add a test for the half even rounding' });

    expect(model.prompts.at(-1)?.userMessage).toContain('- session.start(');
    expect(model.prompts.at(-1)?.userMessage).not.toContain('- session.startRun(');
  });
});
