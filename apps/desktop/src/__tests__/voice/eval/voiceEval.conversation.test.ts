vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { VoiceHistorySource } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import { valueKeyOf } from '../../../features/commands/resolve/valueKeyOf';
import type { ResolvedArgs } from '../../../features/commands/resolvedArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { openChoiceOf } from '../../../features/voice/openChoiceOf';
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
} from '../../../store/storyHarness';
import { evalFixture, idOfRef } from './testing/evalWorld';

type ConversationTurn = {
  readonly said: string;
  readonly source: VoiceHistorySource;
  readonly model: ReadonlyArray<unknown>;
  readonly sees?: ReadonlyArray<string>;
  readonly hides?: ReadonlyArray<string>;
  readonly runs?: { readonly [commandId: string]: string };
  readonly isQuestion?: boolean;
  readonly picks?: number;
  readonly sentence?: string;
  readonly shown?: string;
  readonly isAfterRestart?: boolean;
  readonly idleHoursBefore?: number;
  readonly isNewTopic?: boolean;
};

type Conversation = {
  readonly id: string;
  readonly lang: string;
  readonly about: string;
  readonly turns: ReadonlyArray<ConversationTurn>;
};

type ConversationFile = {
  readonly conversations: ReadonlyArray<Conversation>;
};

type Run = {
  readonly id: string;
  readonly args: ResolvedArgs;
};

type TurnParams = {
  readonly conversation: Conversation;
  readonly turn: ConversationTurn;
};

const FILE: ConversationFile = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'voice-conversations.json'),
    'utf8',
  ),
);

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
  runs = [];
  model = scriptedVoiceModel();
  const spied = commands.map((command): AnyVoiceCommand => ({
    ...command,
    prepare: async () => undefined,
    run: async ({ args }) => {
      runs.push({ id: command.id, args });
      return { isOk: true, touched: [] };
    },
  }));
  ports = {
    ...voiceTestKit({ store, extra: commands }).ports,
    commands: spied,
    resolveArgs: resolveSpokenArgs,
    focusOf: ({ plan, state }) =>
      focusRefsOfPlan({ plan, commands: spied, state, now: Date.now() }),
    understand: async () => null,
  };
  store.setState({ ...fx.state, currentSessionId: null, currentWorkspaceId: fx.workspace.id });
});

const loopPrompts = (): ReadonlyArray<string> =>
  model.prompts
    .filter((prompt) => !prompt.systemPrompt.includes('running summary'))
    .map((prompt) => prompt.userMessage);

const restart = async (): Promise<void> => {
  store.setState({
    voiceThread: null,
    voiceTopics: [],
    voiceLoop: null,
    voicePlan: null,
    voiceHeard: null,
    voiceTurns: {},
    voiceTurnIds: [],
  });
  await store.getState().loadVoiceTurns({ workspaceId: fx.workspace.id });
  await store.getState().loadVoiceThread({ workspaceId: fx.workspace.id });
};

const age = ({ hours }: { readonly hours: number }): void => {
  const thread = store.getState().voiceThread;
  const lastAt = new Date(Date.now() - hours * 3_600_000).toISOString();
  store.setState({ voiceThread: thread === null ? null : { ...thread, lastAt } });
};

const sayTurn = async ({ conversation, turn }: TurnParams): Promise<ReadonlyArray<string>> => {
  const problems: Array<string> = [];
  if (turn.isAfterRestart === true) {
    await restart();
  }
  if (turn.idleHoursBefore !== undefined) {
    age({ hours: turn.idleHoursBefore });
  }
  const askedId = store.getState().voiceTurnIds[0] ?? '';
  const threadBefore = store.getState().voiceThread?.id;
  runs.length = 0;
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  turn.model.forEach((answer) => model.say({ text: JSON.stringify(answer) }));

  await store.getState().submitUtterance({
    text: turn.said,
    language: conversation.lang,
    source: turn.source,
    ports,
  });

  const prompt = loopPrompts()[0] ?? '';
  const turnId = store.getState().voiceTurnIds[0] ?? '';
  const row = store.getState().voiceTurns[turnId];
  if (loopPrompts().length !== turn.model.length) {
    problems.push(
      `"${turn.said}": ${loopPrompts().length} model rounds ran, expected ${turn.model.length}`,
    );
  }
  for (const text of turn.sees ?? []) {
    if (!prompt.includes(text)) {
      problems.push(`"${turn.said}": the prompt does not hold ${text}`);
    }
  }
  for (const text of turn.hides ?? []) {
    if (prompt.includes(text)) {
      problems.push(`"${turn.said}": the prompt still holds ${text}`);
    }
  }
  if (
    turn.sentence !== undefined &&
    !prompt.includes(`Sentence: ${JSON.stringify(turn.sentence)}`)
  ) {
    problems.push(`"${turn.said}": the model did not get ${turn.sentence}`);
  }
  if (turn.isQuestion === true && openChoiceOf({ items: row?.items ?? [] }) === null) {
    problems.push(`"${turn.said}": no question is open`);
  }
  if (turn.picks !== undefined) {
    const asked = store.getState().voiceTurns[askedId];
    const picked = asked?.items.flatMap((item) => (item.kind === 'choice' ? [item.picked] : []));
    if (picked?.[0] !== turn.picks) {
      problems.push(`"${turn.said}": picked ${String(picked?.[0])}, expected ${turn.picks}`);
    }
  }
  if (turn.shown !== undefined && row?.said !== turn.shown) {
    problems.push(`"${turn.said}": the bubble shows ${String(row?.said)}`);
  }
  if (turn.isNewTopic === true && store.getState().voiceThread?.id === threadBefore) {
    problems.push(`"${turn.said}": the topic did not change`);
  }
  for (const [commandId, ref] of Object.entries(turn.runs ?? {})) {
    const ran = runs.find((run) => run.id === commandId);
    const value = ran?.args.session;
    const key = value === undefined ? '' : valueKeyOf({ value });
    if (key !== idOfRef({ fx, ref })) {
      const steps = store.getState().voicePlan?.steps ?? [];
      problems.push(
        `"${turn.said}": ${commandId} got ${key === '' ? 'nothing' : key}, expected ${ref}: ${steps.map((step) => `${step.commandId} ${step.status} ${step.reason ?? ''}`).join('; ')}`,
      );
    }
  }
  if (turn.runs === undefined && runs.length > 0) {
    problems.push(`"${turn.said}": ${runs.map((run) => run.id).join(', ')} ran`);
  }
  return problems;
};

describe('the conversations of several turns', () => {
  it.each(FILE.conversations.map((conversation) => [conversation.id, conversation] as const))(
    '%s keeps what the next sentence needs',
    async (_id, conversation) => {
      const problems: Array<string> = [];
      for (const turn of conversation.turns) {
        problems.push(...(await sayTurn({ conversation, turn })));
      }

      expect(problems).toEqual([]);
    },
  );

  it('covers a reply, a pronoun, a correction, a restart and a new topic, in both languages', () => {
    const turns = FILE.conversations.flatMap((conversation) => conversation.turns);
    expect(FILE.conversations.length).toBeGreaterThanOrEqual(12);
    expect(new Set(FILE.conversations.map((conversation) => conversation.lang))).toEqual(
      new Set(['it', 'en']),
    );
    expect(turns.some((turn) => turn.isQuestion === true)).toBe(true);
    expect(turns.some((turn) => turn.picks !== undefined)).toBe(true);
    expect(turns.some((turn) => turn.isAfterRestart === true)).toBe(true);
    expect(turns.some((turn) => turn.isNewTopic === true)).toBe(true);
    expect(turns.some((turn) => turn.said.startsWith('no, '))).toBe(true);
    expect(turns.some((turn) => turn.shown !== undefined)).toBe(true);
  });
});
