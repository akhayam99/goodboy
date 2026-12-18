import type { DictationHold } from '../../shared/dictation/dictationTypes';

type DictationHoldPort = {
  current: DictationHold | null;
};

export const dictationHoldPort: DictationHoldPort = { current: null };
