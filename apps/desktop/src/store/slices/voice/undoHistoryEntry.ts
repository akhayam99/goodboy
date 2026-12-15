import { riskOf } from '../../../features/commands/riskOf';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { historyOutcomeOf } from '../../../features/voice/historyOutcomeOf';
import { patchStep } from './patchStep';
import type { VoiceHistoryEntry, VoiceHistoryStepEntry } from './state';
import type { GetFn, SetFn, UndoHistoryEntryParams } from './types';
import { writeHistory } from './writeHistory';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type StepUndoParams = Deps & {
  readonly step: VoiceHistoryStepEntry;
  readonly ports: VoicePorts;
};

type Undid = 'undone' | 'kept' | 'gone';

const undoStep = async ({ get, step, ports }: StepUndoParams): Promise<Undid> => {
  const { undoId, inverse } = step;
  if (undoId !== null && get().undoStack.some((operation) => operation.id === undoId)) {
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
  if (
    command.pre({ args: inverse.args, state: get() }) !== null ||
    (command.confirmNow?.({ args: inverse.args, state: get() }) ?? null) !== null
  ) {
    return 'gone';
  }
  const outcome = await command.run({ args: inverse.args, env: ports.env });
  return outcome.isOk ? 'undone' : 'kept';
};

type EntryParams = {
  readonly entry: VoiceHistoryEntry;
};

const undoableStepsOf = ({ entry }: EntryParams): ReadonlyArray<VoiceHistoryStepEntry> =>
  entry.steps.filter(
    (step) => step.status === 'done' && (step.undoId !== null || step.inverse !== null),
  );

export const undoHistoryEntry =
  ({ set, get }: Deps) =>
  async ({ entryId, ports }: UndoHistoryEntryParams): Promise<boolean> => {
    const entry = get().voiceHistory.find((candidate) => candidate.id === entryId);
    if (entry === undefined || (entry.status !== 'done' && entry.status !== 'failed')) {
      return false;
    }
    const results = new Map<number, Undid>();
    for (const step of [...undoableStepsOf({ entry })].reverse()) {
      results.set(step.index, await undoStep({ set, get, step, ports }));
    }
    const steps = entry.steps.map((step) => {
      const result = results.get(step.index);
      if (result === 'undone') {
        return { ...step, status: 'undone' as const, undoId: null, inverse: null };
      }
      return result === 'gone' ? { ...step, undoId: null, inverse: null } : step;
    });
    const isAnyUndone = [...results.values()].includes('undone');
    const isAnyKept = [...results.values()].includes('kept');
    const status = isAnyUndone && !isAnyKept ? 'undone' : entry.status;
    const next: VoiceHistoryEntry = {
      ...entry,
      status,
      steps,
      outcome: historyOutcomeOf({ status, steps }),
    };
    await writeHistory({ set, get, entry: next });
    for (const [index, result] of results) {
      if (result === 'undone') {
        patchStep({ set, planId: entryId, index, patch: { status: 'undone', undoId: null } });
      }
    }
    return isAnyUndone && !isAnyKept;
  };
