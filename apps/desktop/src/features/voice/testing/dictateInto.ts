import { act } from '@testing-library/react';
import { useAppStore } from '../../../store';
import { beginDictation } from '../beginDictation';
import { dictationTargetOf } from '../dictationTargetOf';
import { hearDictation } from '../hearDictation';
import { keepDictation } from '../keepDictation';

type Params = {
  readonly element: Element;
};

type HearParams = {
  readonly words: string;
  readonly isFinal?: boolean;
  readonly error?: string;
};

export type DictationTest = {
  readonly hear: (params: HearParams) => void;
};

let nextCapture = 0;

export const dictateInto = ({ element }: Params): DictationTest => {
  const target = dictationTargetOf({ element });
  if (target === null) {
    throw new Error('this field takes no dictation');
  }
  nextCapture += 1;
  const captureId = `capture-last-words-${nextCapture}`;
  act(() => {
    beginDictation({ target, getState: useAppStore.getState });
    keepDictation({ captureId });
  });
  return {
    hear: ({ words, isFinal = false, error }) =>
      act(() =>
        hearDictation({
          getState: useAppStore.getState,
          transcript: {
            captureId,
            committed: words,
            pendingWords: '',
            language: 'en',
            isFinal,
            ...(error === undefined ? {} : { error }),
          },
        }),
      ),
  };
};
