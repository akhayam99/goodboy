import type { DictationElement } from '../../shared/dictation/dictationTypes';

type PendingCaret = {
  readonly element: DictationElement;
  readonly value: string;
  readonly caret: number;
};

type DictationCaretPort = {
  pending: PendingCaret | null;
};

export const dictationCaretPort: DictationCaretPort = { pending: null };
