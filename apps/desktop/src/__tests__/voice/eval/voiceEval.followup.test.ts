vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { brandId, type VoiceFocusRef, type WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import { sessionPullRequestsOf } from '../../../features/commands/resolve/sessionPullRequestsOf';
import { valueKeyOf } from '../../../features/commands/resolve/valueKeyOf';
import type { ResolvedArgs } from '../../../features/commands/resolvedArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { focusRefsOfPlan } from '../../../features/voice/thread/focusRefsOfPlan';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { evalFixture, fixtureIdsOf, idOfRef, inputStepOf, sessionOfOn } from './testing/evalWorld';
import { readVoiceEval } from './readVoiceEval';
import type { EvalConversation, EvalTurn } from './voiceEvalTypes';

const EVAL = readVoiceEval();
const KNOWN_FOLLOWUP_GAPS: ReadonlyArray<string> = ['fu-02'];
const YES: Readonly<Record<string, string>> = { it: 'sì', en: 'yes' };

type Run = {
  readonly id: string;
  readonly args: ResolvedArgs;
};

type TurnParams = {
  readonly conversation: EvalConversation;
  readonly turn: EvalTurn;
};

type AboutParams = {
  readonly turn: EvalTurn;
};

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let fx: ReturnType<typeof evalFixture>;
let runs: Array<Run>;
let spied: ReadonlyArray<AnyVoiceCommand>;
let ports: VoicePorts;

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
  spied = commands.map((command): AnyVoiceCommand => ({
    ...command,
    prepare: async () => undefined,
    run: async ({ args }) => {
      runs.push({ id: command.id, args });
      return { isOk: true, touched: [] };
    },
  }));
});

const refsOfAbout = ({ turn }: AboutParams): ReadonlyArray<VoiceFocusRef> => {
  const refs: Array<VoiceFocusRef> = [];
  const wanted = [turn.about?.session, ...(turn.about?.sessions ?? [])];
  for (const ref of wanted) {
    const id = ref === undefined ? null : idOfRef({ fx, ref });
    const session = fx.state.sessions?.find((candidate) => candidate.id === id);
    if (id !== null && session !== undefined) {
      refs.push({ kind: 'session', id, label: session.goal });
    }
  }
  const number = turn.about?.pullRequest?.split('#')[1];
  const pullRequest = (fx.state.sessions ?? [])
    .flatMap((session) => sessionPullRequestsOf({ state: store.getState(), sessionId: session.id }))
    .find((candidate) => String(candidate.number) === number);
  if (pullRequest !== undefined) {
    refs.unshift({
      kind: 'pullRequest',
      id: `${pullRequest.repo}#${pullRequest.number}`,
      label: pullRequest.title,
    });
  }
  return refs;
};

const sayTurn = async ({ conversation, turn }: TurnParams): Promise<void> => {
  if (turn.expect === 'notUnderstood' || turn.expect === 'noBareQuestion') {
    return;
  }
  if (turn.plan.length === 0) {
    await store.getState().recordVoiceTurn({
      workspaceId: fx.workspace.id,
      threadId: store.getState().ensureVoiceTopic({ workspaceId: fx.workspace.id }),
      turn: {
        id: `answer-${turn.said}`,
        said: turn.said,
        headline: turn.said,
        outcome: 'Answered',
        refs: refsOfAbout({ turn }),
      },
    });
    return;
  }
  ports = {
    ...voiceTestKit({ store, extra: commands }).ports,
    commands: spied,
    resolveArgs: resolveSpokenArgs,
    focusOf: ({ plan, state }) =>
      focusRefsOfPlan({ plan, commands: spied, state, now: Date.now() }),
    understand: async () => turn.plan.map((step) => inputStepOf({ step })),
  };
  await store
    .getState()
    .submitUtterance({ text: turn.said, language: conversation.lang, source: 'typed', ports });
};

const checkTurn = ({ turn }: AboutParams): ReadonlyArray<string> => {
  const problems: Array<string> = [];
  const known = fixtureIdsOf({ fx });
  const last = runs.at(-1);
  if (last === undefined) {
    const steps = store.getState().voicePlan?.steps ?? [];
    return [
      `"${turn.said}": nothing ran: ${steps.map((step) => `${step.commandId} ${step.status} ${JSON.stringify(step.pending ?? step.outcome ?? step.reason)}`).join('; ')}`,
    ];
  }
  for (const [name, ref] of Object.entries(turn.resolves ?? {})) {
    const value = last.args[name];
    const key = value === undefined ? '' : valueKeyOf({ value });
    const expected = idOfRef({ fx, ref });
    const isRight =
      expected === null ? key.endsWith(ref.slice(ref.indexOf('#'))) : key === expected;
    if (!isRight) {
      problems.push(`"${turn.said}": ${name} is ${key}, expected ${ref}`);
    }
    if (expected !== null && !known.has(key)) {
      problems.push(`"${turn.said}": ${name} ${key} is not in the fixture`);
    }
  }
  for (const name of turn.fromEarlier ?? []) {
    const isMarked =
      store
        .getState()
        .voicePlan?.steps.some((step) => step.fromEarlier?.includes(name) === true) === true;
    if (!isMarked) {
      problems.push(`"${turn.said}": ${name} is not marked as from earlier`);
    }
  }
  return problems;
};

describe('the follow-up conversations of the eval', () => {
  it.each(EVAL.followup.map((conversation) => [conversation.id, conversation] as const))(
    '%s resolves what is said about "it" through the thread',
    async (_id, conversation) => {
      const isUnpinning = conversation.turns.some((turn) =>
        turn.plan.some((step) => step.cmd === 'session.unpin'),
      );
      store.setState({
        ...fx.state,
        ...(isUnpinning ? { sessionPins: { [fx.workspace.id]: [{ id: fx.s1.id, at: 1 }] } } : {}),
        currentSessionId: sessionOfOn({ fx, on: conversation.on }),
        currentWorkspaceId: fx.workspace.id,
      });
      const problems: Array<string> = [];
      for (const turn of conversation.turns) {
        if (turn.idleMinutesBefore !== undefined) {
          const thread = store.getState().voiceThread;
          const idle = new Date(Date.now() - turn.idleMinutesBefore * 60_000).toISOString();
          store.setState({ voiceThread: thread === null ? null : { ...thread, lastAt: idle } });
        }
        runs.length = 0;
        const before = store.getState().voiceThread?.id;
        await sayTurn({ conversation, turn });
        if (turn.plan.length === 0) {
          continue;
        }
        if (turn.plan.every((step) => step.cmd.startsWith('voice.'))) {
          if (store.getState().voiceThread?.id === before) {
            problems.push(`"${turn.said}": the topic did not change`);
          }
          continue;
        }
        const planned = turn.plan.flatMap((step) => {
          const command = spied.find((candidate) => candidate.id === step.cmd);
          return command === undefined ? [] : [command];
        });
        const isAsked =
          store.getState().voicePlan?.steps.some((step) => step.pending?.kind === 'confirm') ===
          true;
        if (turn.risk === 'confirm' && !isAsked) {
          problems.push(`"${turn.said}": a confirm step was not asked`);
        }
        if (isAsked) {
          if (runs.some((run) => planned.some((command) => command.id === run.id))) {
            problems.push(`"${turn.said}": ran before a yes`);
            continue;
          }
          await store.getState().submitUtterance({
            text: YES[conversation.lang] ?? 'yes',
            language: conversation.lang,
            source: 'typed',
            ports,
          });
        }
        problems.push(...checkTurn({ turn }));
      }

      if (KNOWN_FOLLOWUP_GAPS.includes(conversation.id)) {
        expect(problems).not.toEqual([]);
        return;
      }
      expect(problems).toEqual([]);
    },
  );
});

describe('the follow-up group', () => {
  it('holds conversations with a deixis turn in both languages', () => {
    expect(EVAL.followup.length).toBeGreaterThanOrEqual(8);
    expect(new Set(EVAL.followup.map((conversation) => conversation.lang))).toEqual(
      new Set(['it', 'en']),
    );
  });
});
