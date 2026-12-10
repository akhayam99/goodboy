import { create } from 'zustand';
import type { MergeOutcome } from './mergeOutcome';

type MergeUndoState = {
  readonly outcome: MergeOutcome | null;
  readonly dismissedIds: ReadonlyArray<string>;
};

export const useMergeUndoStore = create<MergeUndoState>(() => ({
  outcome: null,
  dismissedIds: [],
}));
