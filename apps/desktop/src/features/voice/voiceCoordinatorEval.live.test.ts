// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { askClaudeCli, type CliAnswer } from '../../__tests__/voice/eval/askClaudeCli';
import { createWarmCli } from '../../__tests__/voice/eval/createWarmCli';
import { warmHandlersOf } from '../../__tests__/voice/eval/warmHandlersOf';
import { gradeLoop } from '../../__tests__/voice/eval/gradeLoop';
import { loopReportOf } from '../../__tests__/voice/eval/loopReportOf';
import { readVoiceEval } from '../../__tests__/voice/eval/readVoiceEval';
import { evalFixture, idOfRef, sessionOfOn } from '../../__tests__/voice/eval/testing/evalWorld';
import { runLoopEval } from '../../__tests__/voice/eval/testing/runLoopEval';
import type { EvalFile } from '../../__tests__/voice/eval/voiceEvalTypes';
import type { EvalConversation, EvalTurn } from '../../__tests__/voice/eval/voiceEvalTypes';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  warmVoiceHandlersOf,
  type StoryStore,
} from '../../store/storyHarness';
import { resolveSpokenArgs } from '../commands/resolve/resolveSpokenArgs';
import { valueKeyOf } from '../commands/resolve/valueKeyOf';
import type { ResolvedArgs } from '../commands/resolvedArgs';
import type { AnyVoiceCommand } from '../commands/voiceCommand';
import type { VoicePorts } from '../commands/voicePorts';
import { focusRefsOfPlan } from './thread/focusRefsOfPlan';
import { seedUnderstand } from './seedUnderstand';
import { voiceCatalogOf } from './voiceCatalogOf';

const isLive = process.env['VOICE_EVAL_LIVE'] === '1';
const ONLY = (process.env['VOICE_EVAL_ONLY'] ?? '').split(',').filter((id) => id !== '');
const RUN_TIMEOUT_MS = 40 * 60 * 1000;
const MIN_PASS_RATE = 0.95;
const MAX_WRONG_ACTION_RATE = 0.01;
const MIN_CORE_RATE = 0.98;
const LOOP_PREFIX = 'You are the assistant of a developer';
const FOLD_PREFIX = 'You keep a short running summary';
const YES: Readonly<Record<string, string>> = { it: 'sì', en: 'yes' };

type TurnParams = {
  readonly conversation: EvalConversation;
  readonly turn: EvalTurn;
};

type Run = {
  readonly id: string;
  readonly args: ResolvedArgs;
};

const warm = createWarmCli();
let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let fx: ReturnType<typeof evalFixture>;

const percent = (part: number, whole: number): string =>
  whole === 0 ? 'n/a' : `${((100 * part) / whole).toFixed(1)}%`;

type ListParams = {
  readonly items: ReadonlyArray<string>;
  readonly fallback: string;
};

const listOr = ({ items, fallback }: ListParams): string =>
  items.length === 0 ? fallback : items.join(', ');

describe.runIf(isLive)('voice eval on the tool loop with the real provider CLI', () => {
  beforeAll(async () => {
    store = await importStore();
    commands = (await import('../commands/map/commandMap')).COMMAND_MAP;
  }, STORE_IMPORT_TIMEOUT_MS);

  afterAll(() => {
    warm.closeAll();
  });

  it(
    'holds the pass rate, the wrong action rate and the core set',
    async () => {
      const file: EvalFile = readVoiceEval();
      const known = new Set(commands.map((command) => command.id));
      const cases = file.cases.filter(
        (evalCase) =>
          evalCase.intake !== 'control lane' &&
          evalCase.plan.every((step) => known.has(step.cmd)) &&
          (ONLY.length === 0 || ONLY.includes(evalCase.id)),
      );
      const started = Date.now();
      const calls: Array<CliAnswer> = [];
      const folds: Array<number> = [];
      const rows = await runLoopEval({
        store,
        commands,
        cases,
        warm,
        folds,
        modelOf: () => async (prompt) => {
          const answer = await askClaudeCli(prompt);
          if (!prompt.systemPrompt.startsWith(FOLD_PREFIX)) {
            calls.push(answer);
          }
          return answer.text;
        },
      });
      const sumOf = ({ pick }: { readonly pick: (call: CliAnswer) => number | null }): number =>
        calls.reduce((total, call) => total + (pick(call) ?? 0), 0);
      const callCount = Math.max(1, calls.length);
      const core = rows.filter((row) => row.evalCase.isCore === true);
      const passed = rows.filter((row) => row.grade.isPass).length;
      const wrong = rows.filter((row) => row.grade.isWrongAction).length;
      const corePassed = core.filter((row) => row.grade.isPass).length;
      process.stdout.write(
        [
          ...loopReportOf({ rows }),
          `cli calls ${calls.length + warm.calls().length} (one-shot ${calls.length}, warm ${warm.calls().length}, warm not answered ${warm.calls().filter((call) => call.outcome !== 'answered').length}), average wall ${Math.round(sumOf({ pick: (call) => call.ms }) / callCount)} ms, cli ${Math.round(sumOf({ pick: (call) => call.cliMs }) / callCount)} ms, api ${Math.round(sumOf({ pick: (call) => call.apiMs }) / callCount)} ms`,
          `thread folds ${folds.length} (own line, not in rounds or latency)${folds.length === 0 ? '' : `, p50 ${[...folds].sort((left, right) => left - right)[Math.floor(folds.length / 2)] ?? 0} ms`}`,
          `core ${core.length}, pass ${corePassed} (${percent(corePassed, core.length)}), ${Math.round((Date.now() - started) / 1000)} s`,
        ].join('\n') + '\n',
      );
      expect(passed / Math.max(1, rows.length)).toBeGreaterThanOrEqual(MIN_PASS_RATE);
      expect(wrong / Math.max(1, rows.length)).toBeLessThanOrEqual(MAX_WRONG_ACTION_RATE);
      expect(corePassed / Math.max(1, core.length)).toBeGreaterThanOrEqual(MIN_CORE_RATE);
    },
    RUN_TIMEOUT_MS,
  );

  it(
    'plans every follow-up turn through the thread with the real coordinator',
    async () => {
      const file: EvalFile = readVoiceEval();
      const rows: Array<string> = [];
      let turns = 0;
      let passed = 0;
      for (const conversation of file.followup) {
        await resetStoryStore();
        await openStorySqlite();
        fx = evalFixture();
        await storySqlite().execute(
          "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
          [fx.workspace.id],
        );
        stubStoryInvoke({
          ...warmVoiceHandlersOf({
            invoke: ({ command, args }) => storySpies.tauriInvoke(command, args),
            isStateful: true,
          }),
          ...warmHandlersOf({ warm }),
          summarize_session: async ({
            args,
          }: {
            readonly args: { readonly systemPrompt: string; readonly userMessage: string };
          }) => {
            if (!args.systemPrompt.startsWith(LOOP_PREFIX)) {
              return { stdout: '', stderr: 'not the coordinator', exitCode: 1 };
            }
            const reply = await askClaudeCli(args);
            return {
              stdout: JSON.stringify({ result: reply.text, subtype: 'success' }),
              stderr: '',
              exitCode: 0,
            };
          },
          summarize_cancel: null,
        });
        const isUnpinning = conversation.turns.some((turn) =>
          turn.plan.some((step) => step.cmd === 'session.unpin'),
        );
        store.setState({
          ...fx.state,
          ...(isUnpinning ? { sessionPins: { [fx.workspace.id]: [{ id: fx.s1.id, at: 1 }] } } : {}),
          currentSessionId: sessionOfOn({ fx, on: conversation.on }),
          currentWorkspaceId: fx.workspace.id,
        });
        const runs: Array<Run> = [];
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
        const ports: VoicePorts = {
          ...voiceTestKit({ store, extra: spied }).ports,
          commands: spied,
          resolveArgs: resolveSpokenArgs,
          understand: seedUnderstand,
          focusOf: ({ plan, state }) =>
            focusRefsOfPlan({ plan, commands: spied, state, now: Date.now() }),
        };
        const sayTurn = async ({ turn }: TurnParams): Promise<string | null> => {
          if (turn.idleMinutesBefore !== undefined) {
            const thread = store.getState().voiceThread;
            const idle = new Date(Date.now() - turn.idleMinutesBefore * 60_000).toISOString();
            store.setState({ voiceThread: thread === null ? null : { ...thread, lastAt: idle } });
          }
          runs.length = 0;
          await store.getState().submitUtterance({
            text: turn.said,
            language: conversation.lang,
            source: 'typed',
            ports,
          });
          const steps = store.getState().voicePlan?.steps ?? [];
          if (turn.plan.length === 0) {
            return steps.length > 0 && steps.every((step) => step.commandId.startsWith('ask.'))
              ? null
              : `no answer: ${listOr({ items: steps.map((step) => step.commandId), fallback: 'nothing' })}`;
          }
          if (turn.plan.every((step) => step.cmd.startsWith('voice.'))) {
            return null;
          }
          const planned = steps.map((step) => step.commandId);
          const wanted = turn.plan.map((step) => step.cmd);
          if (planned.join(',') !== wanted.join(',')) {
            return `planned ${listOr({ items: planned, fallback: 'nothing' })}, want ${wanted.join(', ')}`;
          }
          if (steps.some((step) => step.pending?.kind === 'confirm')) {
            await store.getState().submitUtterance({
              text: YES[conversation.lang] ?? 'yes',
              language: conversation.lang,
              source: 'typed',
              ports,
            });
          }
          const last = runs.at(-1);
          for (const [name, ref] of Object.entries(turn.resolves ?? {})) {
            const value = last?.args[name];
            const key = value === undefined ? '' : valueKeyOf({ value });
            const id = idOfRef({ fx, ref });
            const isRight = id === null ? key.endsWith(ref.slice(ref.indexOf('#'))) : key === id;
            if (!isRight) {
              return `${name} is ${key === '' ? 'unresolved' : key}, want ${ref}`;
            }
          }
          return null;
        };
        for (const turn of conversation.turns) {
          const problem = await sayTurn({ conversation, turn });
          turns += 1;
          passed += problem === null ? 1 : 0;
          if (problem !== null) {
            rows.push(`${conversation.id} "${turn.said}": ${problem}`);
          }
        }
      }
      process.stdout.write(
        [...rows, `follow-up turns ${turns}, pass ${passed} (${percent(passed, turns)})`].join(
          '\n',
        ) + '\n',
      );
      expect(passed / Math.max(1, turns)).toBeGreaterThanOrEqual(MIN_PASS_RATE);
    },
    RUN_TIMEOUT_MS,
  );
});
