import { SEEN_CHANGED } from '../../../features/commands/map/seenChanged';
import { messageAboutOf } from './askedAbout/messageAboutOf';
import type { CoveredStep, PendingConfirm, PlanStep } from '../../../features/commands/plan';
import type { ResolvedArgs } from '../../../features/commands/resolvedArgs';
import { riskOf } from '../../../features/commands/riskOf';
import { settledCommandOf } from '../../../features/commands/settledCommandOf';
import type { StepOutcome } from '../../../features/commands/stepOutcome';
import { unquotedOf } from '../../../features/commands/unquotedOf';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { voiceWorkspaceOf } from '../../../features/voice/voiceWorkspaceOf';
import { lowerFirst } from '../../../shared/utils/lowerFirst';
import { commitAfterConfirm } from '../../runtime/state-writes/commitAfterConfirm';
import { conditionReasonOf } from './conditionReasonOf';
import { patchStep } from './patchStep';
import type { PlanRun } from './planPorts';
import { coveredStepsOf } from './planSteps/coveredStepsOf';
import { isGrantHeld } from './planSteps/isGrantHeld';
import { nameWaitingSteps } from './planSteps/nameWaitingSteps';
import { saidStepOf } from './planSteps/saidStepOf';
import { registerUndo } from './registerUndo';
import { SKIPPED_BY_FAILURE } from './skippedByFailure';
import { stepOf } from './stepOf';
import type { GetFn, SetFn } from './types';
import { syncPlanHistory } from './syncPlanHistory';
import { noteAskedTurn } from './noteAskedTurn';
import { notePlanTurn } from './notePlanTurn';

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

type GateParams = ArgsStepParams & {
  readonly covers: ReadonlyArray<CoveredStep>;
};

type FailParams = StepParams & {
  readonly reason: string;
};

type StepResult = 'next' | 'paused' | 'failed' | 'stop';

const NO_RISK_CONFIRMED = 'A confirm command can only run after an explicit confirm.';

const confirmVerbOf = ({ command }: CommandParams): string => {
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

type ClarifyResult = {
  readonly candidates: ReadonlyArray<unknown>;
  readonly more?: number;
};

type MoreField = {
  readonly more?: number;
};

type MoreParams = {
  readonly result: ClarifyResult;
};

const moreOf = ({ result }: MoreParams): MoreField => {
  const cut = Math.max(0, result.candidates.length - 3);
  const more = (result.more ?? 0) + cut;
  return more > 0 ? { more } : {};
};

const failStep = ({ set, get, planId, index, reason }: FailParams): StepResult => {
  const step = stepOf({ get, planId, index });
  patchStep({ set, planId, index, patch: { status: 'failed', reason, pending: null } });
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
  if (command.prepare !== undefined) {
    await command.prepare({ env: run.ports.env });
    if (!run.isCurrent()) {
      return 'stop';
    }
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
    focus: run.focus,
    ...(run.handles === undefined ? {} : { handles: run.handles }),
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
        askedIn: voiceWorkspaceOf({ state: get() }),
        askedAt: Date.now(),
        pending: {
          kind: 'clarify',
          question: result.question,
          argName: result.argName,
          candidates: result.candidates.slice(0, 3),
          ...moreOf({ result }),
        },
      },
    });
    await noteAskedTurn({
      get,
      planId,
      run,
      question: result.question,
      options: result.candidates.map((candidate) => candidate.label),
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
      reason: result.reason,
    });
  }
  patchStep({
    set,
    planId,
    index,
    patch: {
      resolved: result.args,
      ...(result.fromEarlier === undefined ? {} : { fromEarlier: result.fromEarlier }),
    },
  });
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
  covers,
}: GateParams): StepResult | null => {
  const state = get();
  const text = command.describe({ args, state });
  const told = { describe: text, quoted: command.quote?.({ args, state }) ?? null };
  const blocked = command.pre({ args, state, said: run.said });
  if (blocked === null && step.seen === null && command.seen !== undefined) {
    patchStep({ set, planId, index, patch: { seen: command.seen({ args, state }) } });
  }
  if (blocked !== null) {
    patchStep({ set, planId, index, patch: told });
    return failStep({ set, get, planId, index, run, reason: blocked.reason });
  }
  const risk = riskOf({ command });
  const isLeaving = command.isLeaving?.({ args, state }) === true;
  const isSaid =
    step.isReworded !== true &&
    run.said !== undefined &&
    command.isSaid?.({ args, state, said: run.said }) === true;
  const isFree =
    risk === 'read' || (command.canRunAfterOutsideText === true && run.isReadOfOthers?.() !== true);
  const isForcedNow = run.isTainted?.() === true && (!isFree || isLeaving);
  const isForcedByMemory =
    run.isMemoryTainted?.() === true && ((!isFree && command.undo === 'none') || isLeaving);
  const asked =
    risk === 'confirm'
      ? { text, verb: confirmVerbOf({ command }) }
      : (command.confirmNow?.({ args, state }) ?? null);
  const isHeld = command.isHeldAfterOutsideText === true && isForcedNow;
  const isOutside = isHeld || (!isSaid && (isForcedNow || isForcedByMemory));
  const isUnsaid = command.isSaid !== undefined && !isSaid;
  const isQuoteHidden = (isUnsaid || isHeld) && told.quoted !== null && !text.includes(told.quoted);
  const forced: PendingConfirm | null =
    asked === null && (isOutside || isUnsaid)
      ? {
          kind: 'confirm',
          text: isQuoteHidden ? `${text}: "${told.quoted}"` : text,
          verb: confirmVerbOf({ command }),
          ...(isOutside ? { reason: 'outsideText' as const } : {}),
        }
      : null;
  const prompt = asked ?? forced;
  const hasTextChanged =
    step.isConfirmed &&
    step.askedText !== undefined &&
    prompt !== null &&
    (prompt.text !== step.askedText || text !== step.describe);
  if (hasTextChanged) {
    patchStep({ set, planId, index, patch: told });
    return failStep({ set, get, planId, index, run, reason: SEEN_CHANGED });
  }
  if (prompt === null || step.isConfirmed) {
    patchStep({ set, planId, index, patch: told });
    return null;
  }
  patchStep({
    set,
    planId,
    index,
    patch: {
      status: 'needs',
      askedIn: voiceWorkspaceOf({ state: get() }),
      askedAt: Date.now(),
      ...told,
      pending: forced ?? {
        kind: 'confirm',
        text: prompt.text,
        verb: prompt.verb,
        ...(covers.length === 0 ? {} : { covers }),
      },
    },
  });
  const messageAbout = messageAboutOf({ command, args, workspaceId: voiceWorkspaceOf({ state }) });
  set({
    ...(messageAbout === null ? {} : { voiceAskedAbout: messageAbout }),
    voiceConfirmWait: {
      planId,
      stepIndex: index,
      askedAt: Date.now(),
      refusedWord: null,
      isCutOff: false,
    },
  });
  return 'paused';
};

const grantedStepOf = ({
  set,
  get,
  planId,
  index,
  step,
  command,
  args,
}: ArgsStepParams): PlanStep => {
  if (step.isConfirmed || step.grant == null) {
    return step;
  }
  const { grant } = step;
  const patch = isGrantHeld({ grant, command, args, state: get() })
    ? {
        grant: null,
        isConfirmed: true,
        askedText: grant.text,
        describe: grant.text,
        seen: grant.seen,
      }
    : { grant: null };
  patchStep({ set, planId, index, patch });
  return { ...step, ...patch };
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
  const undoId = registerUndo({
    set,
    get,
    planId,
    index,
    command,
    outcome,
    text,
    stackIdsBefore,
    ports: run.ports,
  });
  const inverse =
    typeof command.undo === 'object' && outcome.inverse !== undefined
      ? { commandId: command.undo.inverse, args: outcome.inverse.args }
      : null;
  patchStep({
    set,
    planId,
    index,
    patch: {
      status: 'done',
      outcome,
      undoId,
      inverse,
      reason: null,
      ...(command.restoredText === undefined ? {} : { restoredText: command.restoredText }),
      ...(command.keptNoun === undefined ? {} : { keptNoun: command.keptNoun }),
    },
  });
};

type RunParams = {
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
  readonly run: PlanRun;
  readonly seen: ResolvedArgs;
  readonly key: string;
};

const runCommand = async ({ command, args, run, seen, key }: RunParams): Promise<StepOutcome> => {
  try {
    return await command.run({ args, env: run.ports.env, seen, key });
  } catch {
    const state = run.ports.env.getState();
    const text = unquotedOf({
      text: command.describe({ args, state }),
      quoted: command.quote?.({ args, state }),
    });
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
  const plain = unquotedOf({ text, quoted: command.quote?.({ args, state: get() }) });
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
      reason: NO_RISK_CONFIRMED,
    });
    throw new Error(NO_RISK_CONFIRMED);
  }
  const stackIdsBefore = get().undoStack.map((entry) => entry.id);
  patchStep({ set, planId, index, patch: { status: 'running', pending: null, reason: null } });
  const result = await commitAfterConfirm<Landed>({
    get,
    failureTitle: `Couldn't ${lowerFirst({ text: plain })}`,
    target: {},
    step: async () => ({
      outcome: await runCommand({
        command,
        args,
        run,
        seen: stepOf({ get, planId, index })?.seen ?? {},
        key: `voice:${planId}:${index}`,
      }),
    }),
    commit: ({ outcome }) =>
      recordDone({ set, get, planId, index, run, command, text, outcome, stackIdsBefore }),
  });
  if (result.isOk && result.value.outcome.isOk) {
    return 'next';
  }
  const outcome = result.isOk ? result.value.outcome : null;
  const reason =
    outcome !== null && !outcome.isOk ? outcome.reason : `Couldn't ${lowerFirst({ text })}.`;
  return failStep({ set, get, planId, index, run, reason });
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
      reason: "I don't know that command.",
    });
  }
  const unmet = conditionReasonOf({ step, steps: get().voicePlan?.steps ?? [] });
  if (unmet !== null) {
    patchStep({ set, planId, index, patch: { status: 'skipped', reason: unmet, pending: null } });
    return 'next';
  }
  const base = { set, get, planId, index, run, step, command };
  const resolved = await resolveStep(base);
  if (typeof resolved === 'string') {
    return resolved;
  }
  const moved = settledCommandOf({
    command,
    args: resolved,
    commands: run.ports.commands,
    state: get(),
  });
  if (moved.command !== command) {
    const patch = { commandId: moved.command.id, resolved: moved.args };
    patchStep({ set, planId, index, patch });
  }
  const granted = grantedStepOf({ ...base, ...moved });
  const said = saidStepOf({ ...moved, step: granted, run, state: get() });
  if (said !== granted) {
    patchStep({ set, planId, index, patch: { isConfirmed: true } });
  }
  const settled = { ...base, ...moved, step: said };
  const covers = await coveredStepsOf({
    ...settled,
    text: moved.command.describe({ args: moved.args, state: get() }),
  });
  if (!run.isCurrent()) {
    return 'stop';
  }
  const gated = gateStep({ ...settled, covers });
  if (gated !== null) {
    return gated;
  }
  return executeStep(settled);
};

type FailureParams = {
  readonly set: SetFn;
  readonly planId: string;
};

const skipAfterFailure = ({ set, planId }: FailureParams): void => {
  set((state) => {
    const plan = state.voicePlan;
    if (plan === null || plan.id !== planId) {
      return {};
    }
    const steps = plan.steps.map((step) =>
      step.status === 'waiting' && step.onlyIf === undefined
        ? { ...step, status: 'skipped' as const, reason: SKIPPED_BY_FAILURE }
        : step,
    );
    const hasMore = steps.some((step) => step.status === 'waiting');
    const status = plan.status === 'cancelled' ? 'cancelled' : hasMore ? 'running' : 'failed';
    return { voicePlan: { ...plan, steps, status } };
  });
};

type SettleParams = {
  readonly get: GetFn;
  readonly planId: string;
  readonly run: PlanRun;
};

const settlePlan = async ({ get, planId, run }: SettleParams): Promise<void> => {
  if (!run.isCurrent()) {
    return;
  }
  await notePlanTurn({ get, planId, run });
  await run.onSettled?.({ planId });
};

export const runVoicePlan = async ({ set, get, planId, fromIndex, run }: Params): Promise<void> => {
  await nameWaitingSteps({ set, get, planId, afterIndex: fromIndex, run });
  const count = get().voicePlan?.steps.length ?? 0;
  for (let index = fromIndex; index < count; index += 1) {
    if (!run.isCurrent()) {
      return;
    }
    if (stepOf({ get, planId, index })?.status === 'skipped') {
      continue;
    }
    const result = await runStep({ set, get, planId, index, run });
    if (result !== 'failed') {
      await syncPlanHistory({ set, get, planId });
    }
    if (result === 'failed') {
      skipAfterFailure({ set, planId });
      await syncPlanHistory({ set, get, planId });
      if (get().voicePlan?.steps.some((step) => step.status === 'waiting') === true) {
        continue;
      }
      await settlePlan({ get, planId, run });
      return;
    }
    if (result !== 'next') {
      return;
    }
  }
  await settlePlan({ get, planId, run });
};
