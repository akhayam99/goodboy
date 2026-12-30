type SetValueParams = {
  readonly value: string;
};

export type TextSpan = {
  readonly start: number;
  readonly end: number;
};

export type DictationField = {
  readonly name: string;
  readonly getValue: () => string;
  readonly setValue: (params: SetValueParams) => void;
  readonly getPlace: () => string;
};

export type DictationTarget = {
  readonly fieldId: string;
  readonly name: string;
  readonly element: HTMLElement;
  readonly field: DictationField;
};

export type DictationSettled = {
  readonly outcome: 'whole' | 'cut' | 'dropped';
};

export type DictationHold = {
  readonly fieldId: string;
  readonly element: HTMLElement;
  readonly field: DictationField;
  readonly place: string;
  readonly afterCaptureId: string | null;
  captureId: string | null;
  before: string;
  selected: string;
  after: string;
  heard: string;
  kept: string;
  applied: string | null;
  replaced: string | null;
  hasTyped: boolean;
  isWriting: boolean;
  isComposing: boolean;
  onComposed: (() => void) | null;
  release: () => void;
  settle: ((params: DictationSettled) => void) | null;
};
