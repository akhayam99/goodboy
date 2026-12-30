import type { FinishedDictation } from '../../../shared/dictation/finishedDictations';

type CorrectionTrack = {
  readonly finished: FinishedDictation;
  readonly counted: Set<string>;
};

type CorrectionWatch = {
  tracks: ReadonlyArray<CorrectionTrack>;
  text: string;
  stopWaiting: (() => void) | null;
};

export const correctionWatches = new WeakMap<HTMLElement, CorrectionWatch>();
