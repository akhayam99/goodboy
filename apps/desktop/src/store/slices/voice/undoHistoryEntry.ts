import { patchStep } from './patchStep';
import type { GetFn, SetFn, UndoHistoryEntryParams } from './types';
import { writeHistory } from './writeHistory';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const undoHistoryEntry =
  ({ set, get }: Deps) =>
  async ({ entryId }: UndoHistoryEntryParams): Promise<boolean> => {
    const entry = get().voiceHistory.find((candidate) => candidate.id === entryId);
    if (entry === undefined || entry.status !== 'done' || entry.undoId === null) {
      return false;
    }
    const isUndone = await get().undoLastOperation({ id: entry.undoId });
    if (!isUndone) {
      if (!get().undoStack.some((operation) => operation.id === entry.undoId)) {
        writeHistory({ set, change: { kind: 'undoGone', entryId } });
      }
      return false;
    }
    writeHistory({ set, change: { kind: 'undone', entryId } });
    patchStep({
      set,
      planId: entry.planId,
      index: entry.stepIndex,
      patch: { status: 'undone', undoId: null },
    });
    return true;
  };
