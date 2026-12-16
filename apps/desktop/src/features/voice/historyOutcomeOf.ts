import type { VoiceHistoryStatus, VoiceHistoryStep } from '@goodboy/types';
import { CONFIRM_EXPIRED } from './confirmExpired';
import { doneTextOf } from './doneTextOf';

type OutcomeStep = VoiceHistoryStep & {
  readonly undoId?: string | null;
};

type Params = {
  readonly status: VoiceHistoryStatus;
  readonly steps: ReadonlyArray<OutcomeStep>;
};

type StepParams = {
  readonly step: OutcomeStep;
};

type TextParams = {
  readonly text: string;
};

export const NOT_UNDERSTOOD = 'No command matches these words';

const upperFirst = ({ text }: TextParams): string =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const clauseOf = ({ text }: TextParams): string => {
  const trimmed = text.trim().replace(/\.$/, '');
  return `${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`;
};

const stoppedOf = ({ steps }: Pick<Params, 'steps'>): string => {
  const at = steps.findIndex((step) => step.status === 'failed' || step.status === 'skipped');
  const step = steps[at];
  if (step === undefined) {
    return steps.length === 0 ? NOT_UNDERSTOOD : 'Stopped';
  }
  const reason =
    (step.status === 'failed' || step.reason === CONFIRM_EXPIRED) && step.reason !== null
      ? step.reason
      : 'you cancelled';
  return `Stopped at step ${at + 1}: ${clauseOf({ text: reason })}`;
};

const isUndoable = ({ step }: StepParams): boolean =>
  step.inverse !== null || (step.undoId ?? null) !== null;

const isLasting = ({ step }: StepParams): boolean =>
  step.touched.some((touched) => touched.kind !== 'place');

const undoneOf = ({ steps }: Pick<Params, 'steps'>): string => {
  const restored =
    steps.find((step) => step.status === 'undone' && step.restoredText !== undefined)
      ?.restoredText ?? 'Undone';
  const noun = steps.find(
    (step) => step.status === 'done' && isLasting({ step }) && step.keptNoun !== undefined,
  )?.keptNoun;
  return noun === undefined ? restored : `${restored} · The ${noun} stays`;
};

type DoneParams = {
  readonly done: ReadonlyArray<OutcomeStep>;
};

const doneLineOf = ({ done }: DoneParams): string => {
  const first = done[0];
  const past = first === undefined ? null : doneTextOf({ text: first.text });
  if (past === null) {
    return `${done.length} ${done.length === 1 ? 'step' : 'steps'} done`;
  }
  return done.length === 1 ? past : `${past} and ${done.length - 1} more`;
};

export const historyOutcomeOf = ({ status, steps }: Params): string => {
  if (status === 'stopped') {
    return 'Stopped when Goodboy quit';
  }
  if (status === 'failed' || status === 'cancelled') {
    return stoppedOf({ steps });
  }
  if (status === 'undone') {
    return undoneOf({ steps });
  }
  const done = steps.filter((step) => step.status === 'done');
  if (status === 'running') {
    return `Step ${Math.min(done.length + 1, steps.length)} of ${steps.length}`;
  }
  const noun = done.find(
    (step) => !isUndoable({ step }) && isLasting({ step }) && step.keptNoun !== undefined,
  )?.keptNoun;
  const count = doneLineOf({ done });
  const hasUndo = done.some((step) => isUndoable({ step }));
  return hasUndo && noun !== undefined
    ? `${count} · ${upperFirst({ text: noun })} cannot be undone`
    : count;
};
