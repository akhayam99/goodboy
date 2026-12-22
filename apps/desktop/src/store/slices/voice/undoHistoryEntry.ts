import { riskOf } from '../../../features/commands/riskOf';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { markStepsUndone } from './markStepsUndone';
import { runInverse } from './runInverse';
import type { VoiceTurnEntry, VoiceHistoryStepEntry } from './state';
import type { GetFn, SetFn, UndoHistoryEntryParams } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type StepUndoParams = {
  readonly get: GetFn;
  readonly entryId: string;
  readonly step: VoiceHistoryStepEntry;
  readonly ports: VoicePorts;
};

type Undid = 'undone' | 'kept' | 'gone';

type ResultsParams = {
  readonly results: ReadonlyMap<number, Undid>;
  readonly wanted: Undid;
};

const undoStep = async ({ get, entryId, step, ports }: StepUndoParams): Promise<Undid> => {
  const { undoId, inverse } = step;
  if (undoId !== null) {
    if (!get().undoStack.some((operation) => operation.id === undoId)) {
      return 'gone';
    }
    if (await get().undoLastOperation({ id: undoId })) {
      return 'undone';
    }
    return get().undoStack.some((operation) => operation.id === undoId) ? 'kept' : 'gone';
  }
  if (inverse === null) {
    return 'gone';
  }
  const command = ports.commands.find((candidate) => candidate.id === inverse.commandId);
  if (command === undefined || riskOf({ command }) === 'confirm') {
    return 'gone';
  }
  const outcome = await runInverse({
    get,
    inverse: command,
    args: inverse.args,
    ports,
    key: `voice:undo:${entryId}:${step.index}`,
  });
  if (outcome === null) {
    return 'gone';
  }
  return outcome.isOk ? 'undone' : 'kept';
};

type EntryParams = {
  readonly entry: VoiceTurnEntry;
  readonly stepIndex: number | undefined;
};

const undoableStepsOf = ({ entry, stepIndex }: EntryParams): ReadonlyArray<VoiceHistoryStepEntry> =>
  entry.steps.filter(
    (step) =>
      (stepIndex === undefined || step.index === stepIndex) &&
      step.status === 'done' &&
      (step.undoId !== null || step.inverse !== null),
  );

const indexesOf = ({ results, wanted }: ResultsParams): ReadonlyArray<number> =>
  [...results].filter(([, result]) => result === wanted).map(([index]) => index);

export const undoHistoryEntry =
  ({ set, get }: Deps) =>
  async ({ entryId, ports, stepIndex }: UndoHistoryEntryParams): Promise<boolean> => {
    const entry = get().voiceTurns[entryId];
    if (entry === undefined || entry.status === 'running' || entry.status === 'undone') {
      return false;
    }
    const results = new Map<number, Undid>();
    for (const step of [...undoableStepsOf({ entry, stepIndex })].reverse()) {
      results.set(step.index, await undoStep({ get, entryId, step, ports }));
    }
    const undone = indexesOf({ results, wanted: 'undone' });
    const gone = indexesOf({ results, wanted: 'gone' });
    const marked = entry.steps.filter((step) => step.undoId !== null).map((step) => step.index);
    const unmarked = undone.filter((index) => !marked.includes(index));
    if (unmarked.length > 0 || gone.length > 0) {
      await markStepsUndone({ set, get, entryId, undone: unmarked, gone });
    }
    return undone.length > 0 && indexesOf({ results, wanted: 'kept' }).length === 0;
  };
