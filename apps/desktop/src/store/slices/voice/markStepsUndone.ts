import { historyOutcomeOf } from '../../../features/voice/historyOutcomeOf';
import { patchStep } from './patchStep';
import type { VoiceHistoryEntry, VoiceHistoryStepEntry } from './state';
import type { GetFn, SetFn } from './types';
import { writeHistory } from './writeHistory';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly entryId: string;
  readonly undone: ReadonlyArray<number>;
  readonly gone: ReadonlyArray<number>;
};

type StepParams = {
  readonly step: VoiceHistoryStepEntry;
};

const canStillUndo = ({ step }: StepParams): boolean =>
  step.status === 'done' && (step.undoId !== null || step.inverse !== null);

export const markStepsUndone = async ({
  set,
  get,
  entryId,
  undone,
  gone,
}: Params): Promise<boolean> => {
  for (const index of undone) {
    patchStep({ set, planId: entryId, index, patch: { status: 'undone', undoId: null } });
  }
  const entry = get().voiceHistory.find((candidate) => candidate.id === entryId);
  if (entry === undefined) {
    return false;
  }
  const steps = entry.steps.map((step) => {
    if (undone.includes(step.index)) {
      return { ...step, status: 'undone' as const, undoId: null, inverse: null };
    }
    return gone.includes(step.index) ? { ...step, undoId: null, inverse: null } : step;
  });
  const isAllUndone =
    steps.some((step) => step.status === 'undone') && !steps.some((step) => canStillUndo({ step }));
  const status = isAllUndone ? 'undone' : entry.status;
  const next: VoiceHistoryEntry = {
    ...entry,
    status,
    steps,
    outcome: historyOutcomeOf({ status, steps }),
  };
  return writeHistory({ set, get, entry: next });
};
