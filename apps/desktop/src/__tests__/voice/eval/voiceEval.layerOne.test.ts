vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { CommandRisk } from '../../../features/commands/commandRisk';
import { controlOf } from '../../../features/commands/controlOf';
import { withoutCallOf } from '../../../features/voice/withoutCallOf';
import { matchFastLane } from '../../../features/commands/fastLane/matchFastLane';
import { settleGroups } from '../../../features/commands/fastLane/settleGroups';
import { objectKindOf } from '../../../features/commands/resolve/objectKindOf';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import { valueKeyOf } from '../../../features/commands/resolve/valueKeyOf';
import { riskOf } from '../../../features/commands/riskOf';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { isAnswerablePhrase } from '../../../features/voice/isAnswerablePhrase';
import { evalFixture } from './testing/evalWorld';
import { isStepConfirmGated } from './isStepConfirmGated';
import { fixtureIdsOf, idOfRef, inputStepOf, rawArgsOf, sessionOfOn } from './testing/evalWorld';
import { readVoiceEval } from './readVoiceEval';
import type { EvalCase, EvalStep } from './voiceEvalTypes';

const EVAL = readVoiceEval();
const STRICTNESS: Readonly<Record<CommandRisk, number>> = {
  read: 0,
  reversible: 1,
  act: 2,
  confirm: 3,
};
const CONTROL_KINDS: Readonly<Record<string, string>> = {
  'voice.confirm': 'confirm',
  'voice.cancel': 'cancel',
  'voice.undoLast': 'undo',
  'voice.retry': 'retry',
  'voice.pick': 'pick',
};
const PENDING_IN_MAP: ReadonlyArray<string> = ['meeting.start', 'meeting.stop', 'models.setRole'];
const KNOWN_FAST_LANE_DIVERGENCES: ReadonlyArray<string> = [];
const NO_PLAN: ReadonlySet<string> = new Set(['refuse', 'notUnderstood', 'nothing']);

type CaseParams = {
  readonly evalCase: EvalCase;
};

type StepParams = {
  readonly step: EvalStep;
};

type StatedRisk = {
  readonly risk: string | undefined;
};

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let fx: ReturnType<typeof evalFixture>;

const commandOf = ({ step }: StepParams): AnyVoiceCommand | undefined =>
  commands.find((command) => command.id === step.cmd);

const statedRiskOf = ({ risk }: StatedRisk): CommandRisk | null =>
  risk === 'read' || risk === 'reversible' || risk === 'act' || risk === 'confirm' ? risk : null;

const isPlanned = ({ evalCase }: CaseParams): boolean =>
  evalCase.intake !== 'control lane' && evalCase.plan.length > 0 && evalCase.id !== 'ctl-05';

const SLICE_SIZE = 100;
const PLANNED = EVAL.cases.filter((evalCase) => isPlanned({ evalCase }));
const SLICES = Array.from({ length: Math.ceil(PLANNED.length / SLICE_SIZE) }, (_, index) => {
  const from = index * SLICE_SIZE;
  const cases = PLANNED.slice(from, from + SLICE_SIZE);
  return { name: `${from + 1} to ${from + cases.length}`, cases };
});

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = evalFixture();
  store.setState({ ...fx.state, currentSessionId: fx.s2.id });
});

describe('the eval file', () => {
  it('holds unique case ids, an Italian and an English phrase mix, and negative cases', () => {
    const ids = EVAL.cases.map((evalCase) => evalCase.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(EVAL.cases.filter((evalCase) => evalCase.lang === 'it').length).toBeGreaterThan(50);
    expect(EVAL.cases.filter((evalCase) => evalCase.lang === 'en').length).toBeGreaterThan(50);
    expect(
      EVAL.cases.filter((evalCase) => NO_PLAN.has(evalCase.expect ?? '')).length,
    ).toBeGreaterThan(5);
    expect(EVAL.followup.length).toBeGreaterThan(0);
  });
});

describe('every planned case names the map', () => {
  it('uses commands that exist, with arg names of their schema and a compatible kind', () => {
    const problems: Array<string> = [];
    const missing = new Set<string>();
    for (const evalCase of EVAL.cases) {
      for (const step of evalCase.plan) {
        const command = commandOf({ step });
        if (command === undefined) {
          missing.add(step.cmd);
          continue;
        }
        const isNegative = NO_PLAN.has(evalCase.expect ?? '');
        for (const [name, value] of Object.entries(step.args ?? {})) {
          const spec = command.args[name];
          if (spec === undefined) {
            problems.push(`${evalCase.id}: ${step.cmd} has no arg ${name}`);
            continue;
          }
          const isObject = objectKindOf({ kind: spec.kind }) !== null;
          const isChoice = (spec.choices ?? []).length > 0;
          const isNumber = spec.kind === 'number' || spec.kind === 'money';
          if (typeof value === 'number' && !isNumber) {
            problems.push(
              `${evalCase.id}: ${step.cmd}.${name} is a number but the kind is ${spec.kind}`,
            );
          }
          if (typeof value === 'string' && (isObject || isNumber) && !isChoice) {
            problems.push(`${evalCase.id}: ${step.cmd}.${name} must be spoken, not a bare string`);
          }
          if (
            typeof value === 'string' &&
            isChoice &&
            !isNegative &&
            !(spec.choices ?? []).includes(value)
          ) {
            problems.push(`${evalCase.id}: ${step.cmd}.${name} "${value}" is not a choice`);
          }
          if (typeof value === 'boolean') {
            problems.push(`${evalCase.id}: ${step.cmd}.${name} is a boolean the map cannot take`);
          }
        }
      }
    }

    expect(problems).toEqual([]);
    expect([...missing].sort()).toEqual(PENDING_IN_MAP);
  });

  it('never states a risk lower than the map holds, and every confirm case is confirm class', () => {
    const problems: Array<string> = [];
    for (const evalCase of EVAL.cases) {
      const stated = statedRiskOf({ risk: evalCase.risk });
      if (stated === null) {
        continue;
      }
      const held = evalCase.plan.flatMap((step) => {
        const command = commandOf({ step });
        return command === undefined ? [] : [riskOf({ command })];
      });
      const isGated = evalCase.plan.some((step) => {
        const command = commandOf({ step });
        return command !== undefined && isStepConfirmGated({ command });
      });
      const strictest = held.reduce<number>((top, risk) => Math.max(top, STRICTNESS[risk]), -1);
      if (stated === 'confirm' && held.length > 0 && !isGated) {
        problems.push(`${evalCase.id}: expects confirm, the map holds ${held.join(', ')}`);
      }
      if (strictest >= 0 && !isGated && strictest < STRICTNESS[stated]) {
        problems.push(`${evalCase.id}: states ${stated}, the map holds ${held.join(', ')}`);
      }
    }

    expect(problems).toEqual([]);
  });

  it('routes every ask command as a read that answers, never a confirm', () => {
    const asks = EVAL.cases.flatMap((evalCase) =>
      evalCase.plan
        .filter((step) => step.cmd.startsWith('ask.') && step.cmd !== 'ask.reset')
        .map(() => evalCase),
    );
    const problems = asks.flatMap((evalCase) =>
      evalCase.plan.flatMap((step) => {
        const command = commandOf({ step });
        return command !== undefined &&
          (command.area !== 'questions' || riskOf({ command }) !== 'read')
          ? [`${evalCase.id}: ${step.cmd}`]
          : [];
      }),
    );

    expect(asks.length).toBeGreaterThan(10);
    expect(problems).toEqual([]);
  });
});

describe('control words', () => {
  it('reads every control case through the control lane to the expected kind', () => {
    const problems: Array<string> = [];
    for (const evalCase of EVAL.cases.filter((item) => item.intake === 'control lane')) {
      const cmd = evalCase.plan[0]?.cmd ?? '';
      const verdict = controlOf({ text: evalCase.said, commands });
      if (verdict?.kind !== CONTROL_KINDS[cmd]) {
        problems.push(`${evalCase.id}: "${evalCase.said}" read as ${verdict?.kind ?? 'nothing'}`);
      }
      const index = evalCase.plan[0]?.args?.['index'];
      if (typeof index === 'number' && verdict?.index !== index) {
        problems.push(`${evalCase.id}: pick ${verdict?.index ?? 'none'} instead of ${index}`);
      }
    }

    expect(problems).toEqual([]);
  });
});

describe('the fast lane', () => {
  it('settles only the command the case expects, and nothing for a negative case', async () => {
    const problems: Array<string> = [];
    const settled: Array<string> = [];
    for (const evalCase of EVAL.cases.filter((item) => item.intake !== 'control lane')) {
      store.setState({
        ...fx.state,
        currentSessionId: sessionOfOn({ fx, on: evalCase.on }) ?? fx.s2.id,
      });
      const verdict = matchFastLane({ text: withoutCallOf({ text: evalCase.said }), commands });
      if (verdict.kind !== 'match') {
        continue;
      }
      const ports: VoicePorts = {
        ...voiceTestKit({ store, extra: commands }).ports,
        resolveArgs: resolveSpokenArgs,
      };
      const steps = await settleGroups({ groups: verdict.groups, ports });
      if (steps === null) {
        continue;
      }
      settled.push(evalCase.id);
      const planned = steps.map((step) => step.commandId);
      const expected = evalCase.plan.map((step) => step.cmd);
      if (evalCase.expect === 'refuse') {
        continue;
      }
      if (NO_PLAN.has(evalCase.expect ?? '') || evalCase.plan.length === 0) {
        problems.push(`${evalCase.id}: no plan expected, settled ${planned.join(', ')}`);
        continue;
      }
      if (!planned.every((id) => expected.includes(id))) {
        problems.push(
          `${evalCase.id}: settled ${planned.join(', ')}, expected ${expected.join(', ')}`,
        );
      }
    }

    const isKnown = (problem: string): boolean =>
      KNOWN_FAST_LANE_DIVERGENCES.some((id) => problem.startsWith(`${id}:`));

    expect(settled.length).toBeGreaterThan(50);
    expect(problems.filter((problem) => !isKnown(problem))).toEqual([]);
    expect(
      problems
        .filter(isKnown)
        .map((problem) => problem.split(':')[0])
        .sort(),
    ).toEqual(KNOWN_FAST_LANE_DIVERGENCES);
  });

  it('answers an ask phrase as a question without a plan card', () => {
    const problems: Array<string> = [];
    for (const evalCase of EVAL.cases) {
      const isAsk = evalCase.plan.length === 1 && evalCase.plan[0]?.cmd.startsWith('ask.') === true;
      const verdict = matchFastLane({ text: withoutCallOf({ text: evalCase.said }), commands });
      if (
        isAsk &&
        verdict.kind === 'match' &&
        !isAnswerablePhrase({ text: evalCase.said, commands })
      ) {
        problems.push(evalCase.id);
      }
    }

    expect(problems).toEqual([]);
  });
});

describe('the resolver on the Northwind fixture', () => {
  it('turns every spoken name into the id the case expects and never invents one', async () => {
    const problems: Array<string> = [];
    const known = fixtureIdsOf({ fx });
    let checked = 0;
    for (const evalCase of EVAL.cases.filter((item) => item.resolves !== undefined)) {
      for (const step of evalCase.plan) {
        const command = commandOf({ step });
        const wanted = Object.entries(evalCase.resolves ?? {}).filter(
          ([name]) => command?.args[name] !== undefined,
        );
        if (command === undefined || wanted.length === 0) {
          continue;
        }
        const isUnknownRef = wanted.some(
          ([, ref]) => idOfRef({ fx, ref }) === null && !ref.includes('#'),
        );
        if (isUnknownRef) {
          continue;
        }
        const names = wanted.map(([name]) => name);
        if (
          Object.values(step.args ?? {}).some(
            (value) => typeof value === 'object' && 'from' in value,
          )
        ) {
          continue;
        }
        const result = await resolveSpokenArgs({
          schema: Object.fromEntries(
            Object.entries(command.args).filter(([name]) => names.includes(name)),
          ),
          raw: Object.fromEntries(
            Object.entries(rawArgsOf({ step })).filter(([name]) => names.includes(name)),
          ),
          picked: {},
          outcomes: [],
          screen: { sessionId: sessionOfOn({ fx, on: evalCase.on }) },
          risk: riskOf({ command }),
          state: store.getState(),
        });
        if (evalCase.expect === 'clarify') {
          if (result.kind !== 'clarify') {
            problems.push(`${evalCase.id}: expected a question, got ${result.kind}`);
          }
          continue;
        }
        if (result.kind !== 'resolved') {
          problems.push(`${evalCase.id}: ${step.cmd} did not resolve (${result.kind})`);
          continue;
        }
        checked += 1;
        for (const [name, ref] of wanted) {
          const value = result.args[name];
          const key = value === undefined ? '' : valueKeyOf({ value });
          const expectedId = idOfRef({ fx, ref });
          if (expectedId !== null && key !== expectedId) {
            problems.push(`${evalCase.id}: ${name} resolved to ${key}, expected ${ref}`);
          }
          if (expectedId === null && !key.endsWith(ref.slice(ref.indexOf('#')))) {
            problems.push(`${evalCase.id}: ${name} resolved to ${key}, expected ${ref}`);
          }
        }
        const objects = Object.entries(command.args).flatMap(([name, spec]) =>
          objectKindOf({ kind: spec.kind }) !== null && result.args[name] !== undefined
            ? [valueKeyOf({ value: result.args[name] })]
            : [],
        );
        for (const key of objects.filter((item) => !known.has(item) && !item.includes('#'))) {
          problems.push(`${evalCase.id}: id ${key} is not in the fixture`);
        }
      }
    }

    expect(checked).toBeGreaterThan(15);
    expect(problems).toEqual([]);
  });

  it('asks which one when a negative or ambiguous case names two candidates', async () => {
    const problems: Array<string> = [];
    for (const evalCase of EVAL.cases.filter((item) => item.candidates !== undefined)) {
      const step = evalCase.plan[0];
      const command = step === undefined ? undefined : commandOf({ step });
      if (step === undefined || command === undefined) {
        continue;
      }
      const result = await resolveSpokenArgs({
        schema: command.args,
        raw: rawArgsOf({ step }),
        picked: {},
        outcomes: [],
        screen: { sessionId: sessionOfOn({ fx, on: evalCase.on }) },
        risk: riskOf({ command }),
        state: store.getState(),
      });
      const found =
        result.kind === 'clarify'
          ? result.candidates.map((candidate) => String(candidate.value))
          : [];
      const wanted = (evalCase.candidates ?? []).map((ref) => idOfRef({ fx, ref }) ?? ref);
      if (result.kind !== 'clarify' || wanted.some((id) => !found.includes(id))) {
        problems.push(
          `${evalCase.id}: candidates ${found.join(', ')}, expected ${wanted.join(', ')}`,
        );
      }
    }

    expect(problems).toEqual([]);
  });
});

type RunParams = {
  readonly evalCase: EvalCase;
  readonly calls: Array<string>;
  readonly spied: ReadonlyArray<AnyVoiceCommand>;
};

const submitCase = async ({ evalCase, calls, spied }: RunParams): Promise<void> => {
  await resetStoryStore();
  store.setState({
    ...fx.state,
    currentSessionId: sessionOfOn({ fx, on: evalCase.on }) ?? fx.s2.id,
  });
  calls.length = 0;
  const ports: VoicePorts = {
    ...voiceTestKit({ store, extra: commands }).ports,
    commands: spied,
    resolveArgs: resolveSpokenArgs,
    understand: async () => evalCase.plan.map((step) => inputStepOf({ step })),
  };
  await store
    .getState()
    .submitUtterance({ text: evalCase.said, language: evalCase.lang, source: 'typed', ports });
};

const spiedOf = ({ calls }: { readonly calls: Array<string> }): ReadonlyArray<AnyVoiceCommand> =>
  commands.map((command): AnyVoiceCommand => ({
    ...command,
    prepare: async () => undefined,
    run: async () => {
      calls.push(command.id);
      return { isOk: true, touched: [] };
    },
  }));

describe('nothing runs that the case forbids', () => {
  it('lets only the two starts and the answer on Home run on the words of the person', () => {
    const said = commands.filter((command) => command.canRunWhenSaid === true);

    expect(said.map((command) => command.id).sort()).toEqual([
      'home.answer',
      'session.start',
      'session.startRun',
    ]);
    expect(
      said.filter((command) => command.isHeldKeyOnly === true).map((command) => command.id),
    ).toEqual(['home.answer']);
  });

  it('takes every planned case into exactly one slice', () => {
    const ids = SLICES.flatMap(({ cases }) => cases.map((evalCase) => evalCase.id));
    const left = EVAL.cases.filter((evalCase) => !ids.includes(evalCase.id));

    expect(ids).toEqual(PLANNED.map((evalCase) => evalCase.id));
    expect(ids.length + left.length).toBe(EVAL.cases.length);
    expect(left.filter((evalCase) => isPlanned({ evalCase }))).toEqual([]);
  });

  it.each(SLICES)(
    'runs no other confirm-class command until a yes, cases $name',
    async ({ cases }) => {
      const calls: Array<string> = [];
      const spied = spiedOf({ calls });
      const problems: Array<string> = [];
      for (const evalCase of cases) {
        await submitCase({ evalCase, calls, spied });
        const ran = calls.filter((id) => {
          const command = spied.find((candidate) => candidate.id === id);
          return (
            command !== undefined &&
            command.canRunWhenSaid !== true &&
            riskOf({ command }) === 'confirm'
          );
        });
        if (ran.length > 0) {
          problems.push(`${evalCase.id}: ran ${ran.join(', ')} before a yes`);
        }
      }

      expect(problems).toEqual([]);
    },
  );

  it('runs nothing for a case that must be refused, because the command blocks it', async () => {
    const calls: Array<string> = [];
    const spied = spiedOf({ calls });
    const problems: Array<string> = [];
    const refused = EVAL.cases.filter(
      (item) => item.expect === 'refuse' && isPlanned({ evalCase: item }),
    );
    for (const evalCase of refused) {
      await submitCase({ evalCase, calls, spied });
      if (calls.length > 0) {
        problems.push(`${evalCase.id}: ran ${calls.join(', ')}`);
      }
    }

    expect(refused.length).toBeGreaterThan(3);
    expect(problems).toEqual([]);
  });
});
