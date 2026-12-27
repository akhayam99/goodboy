export type DictationElement = HTMLInputElement | HTMLTextAreaElement;

type SetValueParams = {
  readonly value: string;
};

export type DictationField = {
  readonly name: string;
  readonly getValue: () => string;
  readonly setValue: (params: SetValueParams) => void;
};

export type DictationTarget = {
  readonly fieldId: string;
  readonly name: string;
  readonly element: DictationElement;
};

export type DictationSettled = {
  readonly outcome: 'whole' | 'cut' | 'dropped';
};

export type DictationHold = {
  readonly fieldId: string;
  readonly element: DictationElement;
  readonly before: string;
  readonly selected: string;
  readonly after: string;
  applied: string | null;
  settle: ((params: DictationSettled) => void) | null;
};
