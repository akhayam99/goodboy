import type { VoiceHistoryStatus, VoiceHistoryStep } from '@goodboy/types';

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

const verbOf = ({ step }: StepParams): string => step.text.split(' ')[0] ?? step.text;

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
  const reason = step.status === 'failed' && step.reason !== null ? step.reason : 'you cancelled';
  return `Stopped at step ${at + 1}: ${clauseOf({ text: reason })}`;
};

const isUndoable = ({ step }: StepParams): boolean =>
  step.inverse !== null || (step.undoId ?? null) !== null;

export const historyOutcomeOf = ({ status, steps }: Params): string => {
  const done = steps.filter((step) => step.status === 'done');
  const kept = done.find((step) => !isUndoable({ step }));
  if (status === 'stopped') {
    return 'Stopped when Goodboy quit';
  }
  if (status === 'failed' || status === 'cancelled') {
    return stoppedOf({ steps });
  }
  if (status === 'undone') {
    return kept === undefined ? 'Undone' : `Undone · ${verbOf({ step: kept })} stays`;
  }
  if (status === 'running') {
    return `Step ${Math.min(done.length + 1, steps.length)} of ${steps.length}`;
  }
  const count = `${done.length} ${done.length === 1 ? 'step' : 'steps'} done`;
  const hasUndo = done.some((step) => isUndoable({ step }));
  return hasUndo && kept !== undefined
    ? `${count} · ${verbOf({ step: kept })} cannot be undone`
    : count;
};
