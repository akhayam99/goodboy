import { act } from '@testing-library/react';
import { useAppStore } from '../../../store';
import { beginDictation } from '../beginDictation';
import { dictationTargetOf } from '../dictationTargetOf';
import { hearDictation } from '../hearDictation';

type Params = {
  readonly element: Element;
};

type HearParams = {
  readonly words: string;
  readonly isFinal?: boolean;
};

export type Dictated = {
  readonly hear: (params: HearParams) => void;
};

const CAPTURE = 'capture-last-words';

export const dictateInto = ({ element }: Params): Dictated => {
  const target = dictationTargetOf({ element });
  if (target === null) {
    throw new Error('this field takes no dictation');
  }
  act(() => beginDictation({ target, getState: useAppStore.getState }));
  return {
    hear: ({ words, isFinal = false }) =>
      act(() =>
        hearDictation({
          getState: useAppStore.getState,
          transcript: {
            captureId: CAPTURE,
            committed: words,
            pendingWords: '',
            language: 'en',
            isFinal,
          },
        }),
      ),
  };
};
