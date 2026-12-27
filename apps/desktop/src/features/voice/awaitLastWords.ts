import type { DictationSettled } from '../../shared/dictation/dictationTypes';
import { useAppStore } from '../../store';
import { cancelDictation } from './cancelDictation';
import { dictationHoldPort } from './dictationHoldPort';

type Params = {
  readonly fieldId: string;
  readonly onSettled: (params: DictationSettled) => void;
};

export type LastWordsWait = {
  readonly giveUp: () => void;
  readonly leave: () => void;
};

export const LAST_WORDS_MS = 5_000;

export const awaitLastWords = ({ fieldId, onSettled }: Params): LastWordsWait | null => {
  const hold = dictationHoldPort.current;
  if (hold === null || useAppStore.getState().voiceDictation?.fieldId !== fieldId) {
    return null;
  }
  const giveUp = (): void => {
    if (hold.settle !== null) {
      cancelDictation({ getState: useAppStore.getState });
    }
  };
  let timer = window.setTimeout(giveUp, LAST_WORDS_MS);
  const unsubscribe = useAppStore.subscribe((state, before) => {
    if (state.voiceDictation !== before.voiceDictation) {
      window.clearTimeout(timer);
      timer = window.setTimeout(giveUp, LAST_WORDS_MS);
    }
  });
  const leave = (): void => {
    window.clearTimeout(timer);
    unsubscribe();
    hold.settle = null;
  };
  hold.settle = ({ outcome }) => {
    leave();
    onSettled({ outcome });
  };
  return { giveUp, leave };
};
