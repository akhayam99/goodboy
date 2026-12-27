import type { DictationTargetName } from '../../shared/dictation/dictationTargets';
import type { DictationSettled } from '../../shared/dictation/dictationTypes';
import { useAppStore } from '../../store';
import { cancelDictation } from './cancelDictation';
import { dictationHoldPort } from './dictationHoldPort';

type Params = {
  readonly name: DictationTargetName;
  readonly onSettled: (params: DictationSettled) => void;
};

export const LAST_WORDS_MS = 5_000;

export const awaitLastWords = ({ name, onSettled }: Params): (() => void) | null => {
  const hold = dictationHoldPort.current;
  if (hold === null || useAppStore.getState().voiceDictation?.name !== name) {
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
  hold.settle = ({ outcome }) => {
    window.clearTimeout(timer);
    unsubscribe();
    hold.settle = null;
    onSettled({ outcome });
  };
  return giveUp;
};
