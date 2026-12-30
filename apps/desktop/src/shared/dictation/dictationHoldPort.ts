import type { DictationHold } from './dictationTypes';

type DictationHoldPort = {
  current: DictationHold | null;
  awaited: ReadonlyArray<DictationHold>;
  keptCaptureId: string | null;
};

export const dictationHoldPort: DictationHoldPort = {
  current: null,
  awaited: [],
  keptCaptureId: null,
};
