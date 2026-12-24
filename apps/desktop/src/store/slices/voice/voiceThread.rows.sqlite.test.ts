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

  it('never takes a row for "it": a list has no single thing to point at', async () => {
    await askWhatRuns();

    await say({ text: 'pin it' });

    expect(runs).toEqual([]);
  });
});
