import type { PlanStep } from '../../../features/commands/plan';
import type { ResolvedArgs } from '../../../features/commands/resolvedArgs';
import { riskOf } from '../../../features/commands/riskOf';
import type { StepOutcome } from '../../../features/commands/stepOutcome';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { commitAfterConfirm } from '../../runtime/state-writes/commitAfterConfirm';
import { patchStep } from './patchStep';
import type { PlanRun } from './planPorts';
import { registerUndo } from './registerUndo';
import { SKIPPED_BY_FAILURE } from './skippedByFailure';
import { stepOf } from './stepOf';
import type { GetFn, SetFn } from './types';
import { writeHistory } from './writeHistory';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planId: string;
  readonly fromIndex: number;
  readonly run: PlanRun;
};

type StepParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planId: string;
  readonly index: number;
  readonly run: PlanRun;
};

type CommandStepParams = StepParams & {
  readonly step: PlanStep;
  readonly command: AnyVoiceCommand;
};

type ArgsStepParams = CommandStepParams & {
  readonly args: ResolvedArgs;
};

type FailParams = StepParams & {
  readonly commandId: string;
  readonly text: string;
  readonly reason: string;
};

type StepResult = 'next' | 'paused' | 'failed' | 'stop';

const NO_RISK_CONFIRMED = 'A confirm command can only run after an explicit confirm.';

const verbOf = ({ command }: CommandParams): string => {
  if (command.verb !== undefined) {
    return command.verb;
  }
  const word = command.id.split('.').at(-1) ?? command.id;
  const spaced = word.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return `${spaced.charAt(0).toUpperCase()}${spaced.slice(1)}`;
};

type CommandParams = {
  readonly command: AnyVoiceCommand;
};

type TextParams = {
  readonly text: string;
};

const lowerFirst = ({ text }: TextParams): string =>
  `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

const failStep = ({ set, get, planId, index, commandId, text, reason }: FailParams): StepResult => {
  const step = stepOf({ get, planId, index });
  patchStep({ set, planId, index, patch: { status: 'failed', reason, pending: null } });
  writeHistory({
    set,
    change: {
      kind: 'append',
      entry: {
        id: crypto.randomUUID(),
        planId,
        stepIndex: index,
        commandId,
        text,
        status: 'failed',
        reason,
        undoId: null,
        outcome: { isOk: false, reason },
        at: new Date().toISOString(),
      },
    },
  });
  return step === null ? 'stop' : 'failed';
};

const resolveStep = async ({
  set,
  get,
  planId,
  index,
  run,
  step,
  command,
}: CommandStepParams): Promise<ResolvedArgs | StepResult> => {
  if (step.resolved !== null) {
    return step.resolved;
  }
  const plan = get().voicePlan;
  const result = await run.ports.resolveArgs({
    schema: command.args,
    raw: step.raw,
    picked: step.picked,
    outcomes: plan?.steps.map((candidate) => candidate.outcome) ?? [],
    screen: plan?.screen ?? { sessionId: null },
    risk: riskOf({ command }),
    state: get(),
  });
  if (!run.isCurrent()) {
    return 'stop';
  }
  if (result.kind === 'clarify') {
    patchStep({
      set,
      planId,
      index,
      patch: {
        status: 'needs',
        pending: {
          kind: 'clarify',
          question: result.question,
          argName: result.argName,
          candidates: result.candidates.slice(0, 3),
        },
      },
    });
    return 'paused';
  }
  if (result.kind === 'notFound') {
    return failStep({
      set,
      get,
      planId,
      index,
      run,
      commandId: command.id,
      text: verbOf({ command }),
      reason: result.reason,
    });
  }
  patchStep({ set, planId, index, patch: { resolved: result.args } });
  return result.args;
};

const gateStep = ({
  set,
  get,
  planId,
  index,
  run,
  step,
  command,
  args,
}: ArgsStepParams): StepResult | null => {
  const state = get();
  const text = command.describe({ args, state });
  const blocked = command.pre({ args, state });
  if (blocked !== null) {
    return failStep({
      set,
      get,
      planId,
      index,
      run,
      commandId: command.id,
      text,
      reason: blocked.reason,
    });
  }
  const prompt =
    riskOf({ command }) === 'confirm'
      ? { text, verb: verbOf({ command }) }
      : (command.confirmNow?.({ args, state }) ?? null);
  if (prompt === null || step.isConfirmed) {
    patchStep({ set, planId, index, patch: { describe: text } });
    return null;
  }
  patchStep({
    set,
    planId,
    index,
    patch: {
      status: 'needs',
      describe: text,
      pending: { kind: 'confirm', text: prompt.text, verb: prompt.verb },
    },
  });
  return 'paused';
};

type Landed = {
  readonly outcome: StepOutcome;
};

type DoneParams = StepParams & {
  readonly command: AnyVoiceCommand;
  readonly text: string;
  readonly outcome: StepOutcome;
  readonly stackIdsBefore: ReadonlyArray<string>;
};

const recordDone = ({
  set,
  get,
  planId,
  index,
  run,
  command,
  text,
  outcome,
  stackIdsBefore,
}: DoneParams): void => {
  if (!outcome.isOk) {
    return;
  }
  const undoId = registerUndo({ get, command, outcome, text, stackIdsBefore, ports: run.ports });
  patchStep({ set, planId, index, patch: { status: 'done', outcome, undoId, reason: null } });
  writeHistory({
    set,
    change: {
      kind: 'append',
      entry: {
        id: crypto.randomUUID(),
        planId,
        stepIndex: index,
        commandId: command.id,
        text,
        status: 'done',
        reason: null,
        undoId,
        outcome,
        at: new Date().toISOString(),
      },
    },
  });
};

type RunParams = {
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
  readonly run: PlanRun;
};

const runCommand = async ({ command, args, run }: RunParams): Promise<StepOutcome> => {
  try {
    return await command.run({ args, env: run.ports.env });
  } catch {
    const text = command.describe({ args, state: run.ports.env.getState() });
    return { isOk: false, reason: `Couldn't ${lowerFirst({ text })}.` };
  }
};

const executeStep = async ({
  set,
  get,
  planId,
  index,
  run,
  step,
  command,
  args,
}: ArgsStepParams): Promise<StepResult> => {
  const text = command.describe({ args, state: get() });
  const isConfirmRequired =
    riskOf({ command }) === 'confirm' ||
    (command.confirmNow?.({ args, state: get() }) ?? null) !== null;
  if (isConfirmRequired && !step.isConfirmed) {
    failStep({
      set,
      get,
      planId,
      index,
      run,
      commandId: command.id,
      text,
      reason: NO_RISK_CONFIRMED,
    });
    throw new Error(NO_RISK_CONFIRMED);
  }
  const stackIdsBefore = get().undoStack.map((entry) => entry.id);
  patchStep({ set, planId, index, patch: { status: 'running', pending: null, reason: null } });
  const result = await commitAfterConfirm<Landed>({
    get,
    failureTitle: `Couldn't ${lowerFirst({ text })}`,
    target: {},
    step: async () => ({ outcome: await runCommand({ command, args, run }) }),
    commit: ({ outcome }) =>
      recordDone({ set, get, planId, index, run, command, text, outcome, stackIdsBefore }),
  });
  if (result.isOk && result.value.outcome.isOk) {
    return 'next';
  }
  const outcome = result.isOk ? result.value.outcome : null;
  const reason =
    outcome !== null && !outcome.isOk ? outcome.reason : `Couldn't ${lowerFirst({ text })}.`;
  return failStep({ set, get, planId, index, run, commandId: command.id, text, reason });
};

const runStep = async ({ set, get, planId, index, run }: StepParams): Promise<StepResult> => {
  const step = stepOf({ get, planId, index });
  if (step === null) {
    return 'stop';
  }
  const command = run.ports.commands.find((candidate) => candidate.id === step.commandId);
  if (command === undefined) {
    return failStep({
      set,
      get,
      planId,
      index,
      run,
      commandId: step.commandId,
      text: 'Unknown command',
      reason: "I don't know that command.",
    });
  }
  const base = { set, get, planId, index, run, step, command };
  const resolved = await resolveStep(base);
  if (typeof resolved === 'string') {
    return resolved;
  }
  const gated = gateStep({ ...base, args: resolved });
  if (gated !== null) {
    return gated;
  }
  return executeStep({ ...base, args: resolved });
};

export const runVoicePlan = async ({ set, get, planId, fromIndex, run }: Params): Promise<void> => {
  const count = get().voicePlan?.steps.length ?? 0;
  for (let index = fromIndex; index < count; index += 1) {
    if (!run.isCurrent()) {
      return;
    }
    const result = await runStep({ set, get, planId, index, run });
    if (result === 'failed') {
      set((state) => {
        const plan = state.voicePlan;
        if (plan === null || plan.id !== planId) {
          return {};
        }
        const steps = plan.steps.map((step) =>
          step.status === 'waiting'
            ? { ...step, status: 'skipped' as const, reason: SKIPPED_BY_FAILURE }
            : step,
        );
        return {
          voicePlan: {
            ...plan,
            steps,
            status: plan.status === 'cancelled' ? 'cancelled' : 'failed',
          },
        };
      });
      return;
    }
    if (result !== 'next') {
      return;
    }
  }
};
