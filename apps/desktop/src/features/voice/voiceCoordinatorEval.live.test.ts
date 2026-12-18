// @vitest-environment node
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import {
  askVoiceCoordinator,
  buildVoicePrompt,
  parseVoiceAnswer,
  type VoiceCatalogEntry,
  type VoicePromptInput,
} from '@goodboy/core/voice';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { askClaudeCli } from '../../__tests__/voice/eval/askClaudeCli';
import { evalFixture, idOfRef, sessionOfOn } from '../../__tests__/voice/eval/testing/evalWorld';
import { gradeRoute } from '../../__tests__/voice/eval/gradeRoute';
import { readVoiceEval } from '../../__tests__/voice/eval/readVoiceEval';
import { runPool } from '../../__tests__/voice/eval/runPool';
import type {
  EvalCase,
  EvalConversation,
  EvalFile,
  EvalTurn,
} from '../../__tests__/voice/eval/voiceEvalTypes';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../store/storyHarness';
import type { UtteranceRoute } from '../../store/slices/voice/utteranceRoute';
import { understandUtterance } from '../../store/slices/voice/understandUtterance';
import type { PlanInputStep } from '../commands/plan';
import type { RawArg } from '../commands/rawArgs';
import { resolveSpokenArgs } from '../commands/resolve/resolveSpokenArgs';
import { riskOf } from '../commands/riskOf';
import { valueKeyOf } from '../commands/resolve/valueKeyOf';
import type { ResolvedArgs } from '../commands/resolvedArgs';
import type { AnyVoiceCommand } from '../commands/voiceCommand';
import type { VoicePorts } from '../commands/voicePorts';
import { controlOf } from '../commands/controlOf';
import { settleGuessedSteps } from '../commands/settleGuessedSteps';
import { coordinatorInputOf } from '../../__tests__/voice/eval/testing/coordinatorInputOf';
import { focusRefsOfPlan } from './thread/focusRefsOfPlan';
import { seedUnderstand } from './seedUnderstand';
import { voiceCatalogOf } from './voiceCatalogOf';

const isLive = process.env['VOICE_EVAL_LIVE'] === '1';
const LANES = 6;
const RUN_TIMEOUT_MS = 40 * 60 * 1000;
const MIN_PASS_RATE = 0.95;
const MAX_WRONG_ACTION_RATE = 0.01;
const MIN_CORE_RATE = 0.98;
const COORDINATOR_PREFIX = 'You turn one sentence';
const YES: Readonly<Record<string, string>> = { it: 'sì', en: 'yes' };

type Lane = 'local' | 'model';

type Routed = {
  readonly evalCase: EvalCase;
  readonly lane: Lane;
  readonly route: UtteranceRoute;
  readonly input: VoicePromptInput | null;
  readonly ms: number;
};

type CaseParams = {
  readonly evalCase: EvalCase;
};

type StepParams = {
  readonly step: PlanInputStep;
};

type Tally = {
  mapped: number;
  pass: number;
  wrong: number;
  wrongCommand: number;
  core: number;
  corePass: number;
  local: number;
  localPass: number;
  invented: number;
  failed: number;
};

type ModelParams = {
  readonly input: VoicePromptInput;
  readonly raws: Array<string>;
  readonly times: Array<number>;
};

type TurnParams = {
  readonly conversation: EvalConversation;
  readonly turn: EvalTurn;
};

type Run = {
  readonly id: string;
  readonly args: ResolvedArgs;
};

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let catalog: ReadonlyArray<VoiceCatalogEntry>;
let fx: ReturnType<typeof evalFixture>;

const percent = (part: number, whole: number): string =>
  whole === 0 ? 'n/a' : `${((100 * part) / whole).toFixed(1)}%`;

type ListParams = {
  readonly items: ReadonlyArray<string>;
  readonly fallback: string;
};

const listOr = ({ items, fallback }: ListParams): string =>
  items.length === 0 ? fallback : items.join(', ');

const placeOf = ({ evalCase }: CaseParams): string => evalCase.on.split(':')[0] ?? 'board';

const portsOf = (): VoicePorts => ({
  ...voiceTestKit({ store, extra: commands }).ports,
  commands,
  resolveArgs: resolveSpokenArgs,
  understand: seedUnderstand,
});

const withChoicesSettled = async ({ step }: StepParams): Promise<PlanInputStep> => {
  const command = commands.find((candidate) => candidate.id === step.commandId);
  if (command === undefined) {
    return step;
  }
  const ports = portsOf();
  const result = await resolveSpokenArgs({
    schema: command.args,
    raw: step.args,
    picked: {},
    outcomes: [],
    screen: ports.readScreen(),
    risk: riskOf({ command }),
    state: store.getState(),
  });
  if (result.kind !== 'resolved') {
    return step;
  }
  const args: { [name: string]: RawArg } = { ...step.args };
  for (const [name, spec] of Object.entries(command.args)) {
    const value = result.args[name];
    if ((spec.choices ?? []).length > 0 && typeof value === 'string') {
      args[name] = value;
    }
  }
  return { commandId: step.commandId, args };
};

const routeLocally = async ({ evalCase }: CaseParams): Promise<Routed> => {
  const sessionId = sessionOfOn({ fx, on: evalCase.on }) ?? fx.s2.id;
  store.setState({ ...fx.state, currentSessionId: sessionId });
  let input: VoicePromptInput | null = null;
  const started = Date.now();
  const control = controlOf({ text: evalCase.said, commands });
  const controlCommand =
    control === null ? undefined : commands.find((command) => command.control === control.kind);
  if (controlCommand !== undefined) {
    return {
      evalCase,
      lane: 'local',
      route: { kind: 'steps', steps: [{ commandId: controlCommand.id, args: {} }] },
      input,
      ms: Date.now() - started,
    };
  }
  const route = await understandUtterance({
    text: evalCase.said,
    language: evalCase.lang,
    ports: portsOf(),
    coordinate: async ({ text, language }) => {
      const built = coordinatorInputOf({
        commands,
        state: store.getState(),
        sessionId,
        text,
        language,
      });
      input = { ...built, screen: { ...built.screen, place: placeOf({ evalCase }) } };
      return { kind: 'notUnderstood' };
    },
  });
  const ms = Date.now() - started;
  if (route.kind !== 'steps' || input !== null) {
    return { evalCase, lane: input === null ? 'local' : 'model', route, input, ms };
  }
  const steps = await Promise.all(route.steps.map((step) => withChoicesSettled({ step })));
  return { evalCase, lane: 'local', route: { kind: 'steps', steps }, input, ms };
};

const askModel = async ({ input, raws, times }: ModelParams): Promise<UtteranceRoute> => {
  const answer = await askVoiceCoordinator({
    input,
    complete: async ({ prompt }) => {
      const reply = await askClaudeCli(prompt);
      raws.push(reply.text);
      times.push(reply.ms);
      return reply.text;
    },
  });
  if (answer.kind !== 'plan') {
    return answer;
  }
  const steps = settleGuessedSteps({
    text: input.utterance,
    steps: answer.steps.map((step) => ({ commandId: step.command, args: step.args })),
    commands,
    state: store.getState(),
  });
  return steps === null ? { kind: 'notUnderstood' } : { kind: 'steps', steps, isGuessed: true };
};

type RouteParams = {
  readonly route: UtteranceRoute;
};

const isUnresolved = async ({ route }: RouteParams): Promise<boolean> => {
  if (route.kind !== 'steps') {
    return false;
  }
  const ports = portsOf();
  for (const step of route.steps) {
    const command = commands.find((candidate) => candidate.id === step.commandId);
    if (command === undefined) {
      return true;
    }
    const result = await resolveSpokenArgs({
      schema: command.args,
      raw: step.args,
      picked: {},
      outcomes: [],
      screen: ports.readScreen(),
      risk: riskOf({ command }),
      state: store.getState(),
    });
    if (result.kind !== 'resolved') {
      return true;
    }
  }
  return false;
};

const quantile = (values: ReadonlyArray<number>, at: number): number => {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.floor(at * sorted.length))] ?? 0;
};

const isMapped = ({ evalCase }: CaseParams): boolean =>
  evalCase.plan.every((step) => commands.some((command) => command.id === step.cmd));

describe.runIf(isLive)('voice eval on the product path with the real provider CLI', () => {
  beforeAll(async () => {
    store = await importStore();
    commands = (await import('../commands/map/commandMap')).COMMAND_MAP;
    catalog = voiceCatalogOf({ commands });
  }, STORE_IMPORT_TIMEOUT_MS);

  it(
    'holds the pass rate, the wrong action rate and the core set',
    async () => {
      await resetStoryStore();
      fx = evalFixture();
      const file: EvalFile = readVoiceEval();
      const cases = file.cases.filter((evalCase) => evalCase.intake !== 'control lane');
      const routed: Array<Routed> = [];
      for (const evalCase of cases) {
        routed.push(await routeLocally({ evalCase }));
      }
      const raws: Array<string> = [];
      const times: Array<number> = [];
      const tally: Tally = {
        mapped: 0,
        pass: 0,
        wrong: 0,
        wrongCommand: 0,
        core: 0,
        corePass: 0,
        local: 0,
        localPass: 0,
        invented: 0,
        failed: 0,
      };
      const rows: Array<string> = [];
      const started = Date.now();
      await runPool({
        items: routed,
        lanes: LANES,
        work: async ({ evalCase, lane, route, input }) => {
          const finalRoute =
            input === null
              ? route
              : await askModel({ input, raws, times }).catch((error: unknown): UtteranceRoute => ({
                  kind: 'failed',
                  reason: String(error),
                }));
          tally.failed += finalRoute.kind === 'failed' ? 1 : 0;
          const isNothingFound =
            evalCase.expect === 'notFound' && (await isUnresolved({ route: finalRoute }));
          const grade = isNothingFound
            ? { isPass: true, isWrongAction: false, isWrongCommand: false }
            : gradeRoute({
                expected: evalCase.plan,
                ...(evalCase.expect === undefined ? {} : { expect: evalCase.expect }),
                route: finalRoute,
                catalog,
                commands,
              });
          const isInMap = isMapped({ evalCase });
          tally.mapped += isInMap ? 1 : 0;
          tally.pass += isInMap && grade.isPass ? 1 : 0;
          tally.wrong += grade.isWrongAction ? 1 : 0;
          tally.wrongCommand += grade.isWrongCommand ? 1 : 0;
          tally.core += evalCase.isCore === true ? 1 : 0;
          tally.corePass += evalCase.isCore === true && grade.isPass ? 1 : 0;
          tally.local += lane === 'local' ? 1 : 0;
          tally.localPass += lane === 'local' && grade.isPass ? 1 : 0;
          if (!grade.isPass || grade.isWrongAction) {
            const got =
              finalRoute.kind === 'steps'
                ? finalRoute.steps.map((step) => `${step.commandId} ${JSON.stringify(step.args)}`)
                : [finalRoute.kind];
            rows.push(
              `${evalCase.id} ${lane}${isInMap ? '' : ' (not in map)'}${grade.isWrongAction ? ' WRONG ACTION' : ''}${evalCase.isCore === true ? ' CORE' : ''} "${evalCase.said}" want ${listOr({ items: evalCase.plan.map((step) => step.cmd), fallback: evalCase.expect ?? 'nothing' })} got ${got.join(' ; ')}`,
            );
          }
        },
      });
      tally.invented = raws
        .map((text) => parseVoiceAnswer({ text, catalog }))
        .filter((parsed) => parsed.kind === 'invalid' && parsed.error.includes('id')).length;
      const prompts = routed.flatMap((item) => (item.input === null ? [] : [item.input]));
      const promptEntries = prompts.map((input) => input.catalog.length);
      const promptChars = prompts.map((input) => {
        const prompt = buildVoicePrompt(input);
        return prompt.systemPrompt.length + prompt.userMessage.length;
      });
      process.stdout.write(
        [
          ...rows.sort(),
          `cases ${cases.length}, mapped ${tally.mapped}, pass ${tally.pass} (${percent(tally.pass, tally.mapped)})`,
          `wrong action ${tally.wrong} (${percent(tally.wrong, cases.length)}), wrong command planned ${tally.wrongCommand} (${percent(tally.wrongCommand, cases.length)})`,
          `core ${tally.core}, pass ${tally.corePass} (${percent(tally.corePass, tally.core)})`,
          `local lane owns ${tally.local} (${percent(tally.local, cases.length)}), pass ${tally.localPass}; model lane ${cases.length - tally.local}`,
          `model calls ${times.length}, p50 ${quantile(times, 0.5)} ms, p90 ${quantile(times, 0.9)} ms, catalog entries per prompt p50 ${quantile(promptEntries, 0.5)}, prompt chars p50 ${quantile(promptChars, 0.5)} max ${quantile(promptChars, 1)}`,
          `invented ids ${tally.invented}, failed calls ${tally.failed}, ${Math.round((Date.now() - started) / 1000)} s`,
        ].join('\n') + '\n',
      );
      expect(tally.pass / tally.mapped).toBeGreaterThanOrEqual(MIN_PASS_RATE);
      expect(tally.wrong / cases.length).toBeLessThanOrEqual(MAX_WRONG_ACTION_RATE);
      expect(tally.corePass / Math.max(1, tally.core)).toBeGreaterThanOrEqual(MIN_CORE_RATE);
      expect(tally.invented).toBe(0);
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
          summarize_session: async ({
            args,
          }: {
            readonly args: { readonly systemPrompt: string; readonly userMessage: string };
          }) => {
            if (!args.systemPrompt.startsWith(COORDINATOR_PREFIX)) {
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
