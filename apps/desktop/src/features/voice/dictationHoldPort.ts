import type { DictationHold } from './dictationTypes';

type DictationHoldPort = {
  current: DictationHold | null;
};

export const dictationHoldPort: DictationHoldPort = { current: null };
