// @vitest-environment happy-dom
vi.mock('../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { askProviderCli, type CliAnswer } from '../../__tests__/voice/eval/askProviderCli';
import { gradeLoop } from '../../__tests__/voice/eval/gradeLoop';
import { loopReportOf } from '../../__tests__/voice/eval/loopReportOf';
import { providerRowsOf } from '../../__tests__/voice/eval/providerRowsOf';
import type { LiveTurnRow } from '../../__tests__/voice/eval/liveConversationTypes';
import { readLiveConversations } from '../../__tests__/voice/eval/readLiveConversations';
import { readVoiceEval } from '../../__tests__/voice/eval/readVoiceEval';
import { evalFixture, idOfRef, sessionOfOn } from '../../__tests__/voice/eval/testing/evalWorld';
import { leadViewsOf } from '../../__tests__/voice/eval/testing/leadViewsOf';
import { orderStateOf } from '../../__tests__/voice/eval/testing/orderStateOf';
import { runLiveConversation } from '../../__tests__/voice/eval/testing/runLiveConversation';
import { runLoopEval } from '../../__tests__/voice/eval/testing/runLoopEval';
import { readSavedOrder } from '../../__tests__/voice/eval/readSavedOrder';
import { soloOrderOf } from '../../__tests__/voice/eval/soloOrderOf';
import type { SavedOrder } from '../../__tests__/voice/eval/savedOrder';
import { PROVIDER_IDS } from '@goodboy/types';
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
  type StoryStore,
} from '../../store/storyHarness';
import { ordinalOf } from '../commands/resolve/ordinalOf';
import { resolveSpokenArgs } from '../commands/resolve/resolveSpokenArgs';
import { valueKeyOf } from '../commands/resolve/valueKeyOf';
import type { ResolvedArgs } from '../commands/resolvedArgs';
import type { AnyVoiceCommand } from '../commands/voiceCommand';
import type { VoicePorts } from '../commands/voicePorts';
import { ASSISTANT_NAME } from './ASSISTANT_NAME';
import { focusWithRowsOf } from './thread/focusWithRowsOf';
import { focusRefsOfPlan } from './thread/focusRefsOfPlan';
import { seedUnderstand } from './seedUnderstand';
import { voiceCatalogOf } from './voiceCatalogOf';

const isLive = process.env['VOICE_EVAL_LIVE'] === '1';
const ONLY = (process.env['VOICE_EVAL_ONLY'] ?? '').split(',').filter((id) => id !== '');
const ORDER_FILE = process.env['VOICE_EVAL_ORDER_FILE'] ?? '';
const SOLO_RUNS: ReadonlyArray<EvalRun> = (process.env['VOICE_EVAL_PROVIDERS'] ?? 'anthropic')
  .split(',')
  .flatMap((id) => PROVIDER_IDS.filter((known) => known === id.trim()))
  .map((id) => ({ name: id, order: soloOrderOf({ ids: [id] }) }));
const RUNS: ReadonlyArray<EvalRun> =
  ORDER_FILE === ''
    ? SOLO_RUNS
    : [{ name: 'the saved order', order: readSavedOrder({ path: ORDER_FILE }) }];
const RUN_TIMEOUT_MS = 40 * 60 * 1000;
const MIN_PASS_RATE = 0.95;
const MAX_WRONG_ACTION_RATE = 0.01;
const MIN_CORE_RATE = 0.98;
const LOOP_PREFIX = `You are ${ASSISTANT_NAME}, the assistant`;
const FOLD_PREFIX = 'You keep a short running summary';
const YES: Readonly<Record<string, string>> = { it: 'sì', en: 'yes' };

type EvalRun = {
  readonly name: string;
  readonly order: SavedOrder;
};

type TurnParams = {
  readonly conversation: EvalConversation;
  readonly turn: EvalTurn;
};

type AuxArgs = {
  readonly providerId: string;
  readonly model?: string;
  readonly effort?: string | null;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

type Run = {
  readonly id: string;
  readonly args: ResolvedArgs;
};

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

  it.each(RUNS)(
    'holds the pass rate, the wrong action rate and the core set on $name',
    async ({ order }) => {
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
      const models = new Set<string>();
      const rows = await runLoopEval({
        store,
        commands,
        cases,
        order,
        folds,
        modelOf: () => async (prompt) => {
          const answer = await askProviderCli({
            providerId: prompt.providerId ?? 'none',
            model: prompt.model ?? '',
            effort: prompt.effort ?? null,
            systemPrompt: prompt.systemPrompt,
            userMessage: prompt.userMessage,
          });
          if (!prompt.systemPrompt.startsWith(FOLD_PREFIX)) {
            calls.push(answer);
            models.add(`${prompt.providerId ?? 'none'}/${prompt.model ?? 'default'}`);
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
      const invented = rows.flatMap((row) => row.observed.inventedIds);
      process.stdout.write(
        [
          ...loopReportOf({ rows }),
          ...providerRowsOf({ rows }),
          `models ${[...models].join(', ')}`,
          `invented ids ${invented.length}${invented.length === 0 ? '' : `: ${invented.join(', ')}`}`,
          `cli calls ${calls.length}, average wall ${Math.round(sumOf({ pick: (call) => call.ms }) / callCount)} ms, cli ${Math.round(sumOf({ pick: (call) => call.cliMs }) / callCount)} ms, api ${Math.round(sumOf({ pick: (call) => call.apiMs }) / callCount)} ms`,
          `thread folds ${folds.length} (own line, not in rounds or latency)${folds.length === 0 ? '' : `, p50 ${[...folds].sort((left, right) => left - right)[Math.floor(folds.length / 2)] ?? 0} ms`}`,
          `core ${core.length}, pass ${corePassed} (${percent(corePassed, core.length)}), ${Math.round((Date.now() - started) / 1000)} s`,
        ].join('\n') + '\n',
      );
      expect(passed / Math.max(1, rows.length)).toBeGreaterThanOrEqual(MIN_PASS_RATE);
      expect(wrong / Math.max(1, rows.length)).toBeLessThanOrEqual(MAX_WRONG_ACTION_RATE);
      expect(invented).toEqual([]);
      expect(corePassed / Math.max(1, core.length)).toBeGreaterThanOrEqual(MIN_CORE_RATE);
    },
    RUN_TIMEOUT_MS,
  );

  it.each(RUNS)(
    'holds real conversations of several turns with the real provider CLI on $name',
    async ({ order }) => {
      const rows: Array<LiveTurnRow> = [];
      const conversations = readLiveConversations().filter(
        (conversation) => ONLY.length === 0 || ONLY.includes(conversation.id),
      );
      for (const conversation of conversations) {
        rows.push(...(await runLiveConversation({ store, commands, conversation, order })));
      }
      const failed = rows.filter((row) => row.grade.problems.length > 0);
      const wrong = rows.flatMap((row) => row.grade.wrongActions);
      const broken = new Set(failed.map((row) => row.conversationId));
      const times = rows.map((row) => row.ms).sort((left, right) => left - right);
      const passed = rows.length - failed.length;
      process.stdout.write(
        [
          ...failed.map(
            (row) =>
              `${row.conversationId} "${row.said}": ${row.grade.problems.join('; ')}\n    ${row.trace}`,
          ),
          `conversations ${conversations.length}, pass ${conversations.length - broken.size} (${percent(conversations.length - broken.size, conversations.length)})`,
          `conversation turns ${rows.length}, pass ${passed} (${percent(passed, rows.length)})`,
          `wrong actions ${wrong.length}`,
          `ms per turn: average ${Math.round(times.reduce((sum, ms) => sum + ms, 0) / Math.max(1, times.length))}, p50 ${times[Math.floor(times.length / 2)] ?? 0}, max ${times.at(-1) ?? 0}`,
        ].join('\n') + '\n',
      );
      expect(wrong).toEqual([]);
      expect(passed / Math.max(1, rows.length)).toBeGreaterThanOrEqual(MIN_PASS_RATE);
    },
    RUN_TIMEOUT_MS,
  );

  it.each(RUNS)(
    'plans every follow-up turn through the thread with the real coordinator on $name',
    async ({ order }) => {
      const file: EvalFile = readVoiceEval();
      const rows: Array<string> = [];
      let turns = 0;
      let passed = 0;
      for (const conversation of file.followup.filter(
        (item) => ONLY.length === 0 || ONLY.includes(item.id),
      )) {
        await resetStoryStore();
        await openStorySqlite();
        fx = evalFixture();
        await storySqlite().execute(
          "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
          [fx.workspace.id],
        );
        stubStoryInvoke({
          summarize_session: async ({ args }: { readonly args: AuxArgs }) => {
            if (!args.systemPrompt.startsWith(LOOP_PREFIX)) {
              return { stdout: '', stderr: 'not the coordinator', exitCode: 1 };
            }
            const reply = await askProviderCli({
              providerId: args.providerId,
              model: args.model ?? '',
              effort: args.effort ?? null,
              systemPrompt: args.systemPrompt,
              userMessage: args.userMessage,
            });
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
        const isBothRunning = conversation.turns.some((turn) =>
          (turn.about?.sessions ?? []).includes('S1'),
        );
        const running = fx.state.agentTurnState?.[fx.a2.id];
        store.setState({
          ...fx.state,
          ...orderStateOf({ order, workspaceId: fx.workspace.id }),
          ...(isUnpinning ? { sessionPins: { [fx.workspace.id]: [{ id: fx.s1.id, at: 1 }] } } : {}),
          autoTreeViews: leadViewsOf({ fx }),
          agentTurnState: {
            ...fx.state.agentTurnState,
            ...(isBothRunning && running !== undefined ? { [fx.a1.id]: running } : {}),
          },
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
          const planBefore = store.getState().voicePlan?.id ?? null;
          const thread = store.getState().voiceThread;
          const rows = thread === null ? [] : focusWithRowsOf({ thread });
          await store.getState().submitUtterance({
            text: turn.said,
            language: conversation.lang,
            source: turn.isSpoken === true ? 'voice' : 'typed',
            ...(turn.isSpoken === true ? { isOpenMic: true } : {}),
            ports,
          });
          const steps = store.getState().voicePlan?.steps ?? [];
          if (turn.expect === 'notUnderstood') {
            return store.getState().voiceHeard?.verdict === 'notForMe' &&
              (store.getState().voicePlan?.id ?? null) === planBefore
              ? null
              : `not dropped: ${store.getState().voiceHeard?.verdict ?? 'no verdict'}`;
          }
          if (turn.expect === 'noBareQuestion') {
            const heard = store.getState().voiceHeard;
            const lines = (store.getState().voiceLoop?.items ?? []).flatMap((item) =>
              item.kind === 'answer' ? [item.markdown] : [],
            );
            return heard?.verdict === 'failed' || lines.some((line) => line.trim().endsWith('?'))
              ? `bare question or failure: ${heard?.verdict ?? 'no verdict'} ${lines.join(' ')}`
              : null;
          }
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
            return `planned ${listOr({ items: planned, fallback: 'nothing' })}, want ${wanted.join(', ')} (list shown: ${listOr({ items: (store.getState().voiceThread?.focus ?? []).map((ref) => ref.label), fallback: 'none' })})`;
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
            const spoken = turn.plan.at(-1)?.args?.[name];
            const position =
              typeof spoken === 'object' && 'spoken' in spoken
                ? ordinalOf({ spoken: spoken.spoken })
                : null;
            const row = position === null ? undefined : rows.find((r) => r.listAt === position);
            const id = row?.id ?? idOfRef({ fx, ref });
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
