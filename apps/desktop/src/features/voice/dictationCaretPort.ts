type PendingCaret = {
  readonly element: HTMLElement;
  readonly value: string;
  readonly caret: number;
};

type DictationCaretPort = {
  pending: PendingCaret | null;
};

export const dictationCaretPort: DictationCaretPort = { pending: null };
