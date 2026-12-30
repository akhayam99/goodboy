import type { DictationField, TextSpan } from './dictationTypes';

export type FinishedDictation = {
  readonly fieldId: string;
  readonly name: string;
  readonly element: WeakRef<HTMLElement>;
  readonly field: DictationField;
  readonly place: string;
  readonly captureId: string | null;
  readonly heard: string;
  readonly language: string;
  readonly written: string;
  readonly span: TextSpan;
  readonly value: string;
  readonly valueBefore: string;
  readonly selectedBefore: TextSpan;
};

type AddParams = {
  readonly finished: FinishedDictation;
};

type FinishedDictations = {
  readonly list: () => ReadonlyArray<FinishedDictation>;
  readonly add: (params: AddParams) => void;
  readonly clear: () => void;
};

const MAX_KEPT = 20;

let kept: ReadonlyArray<FinishedDictation> = [];

export const finishedDictations: FinishedDictations = {
  list: () => kept,
  add: ({ finished }) => {
    kept = [...kept, finished].slice(-MAX_KEPT);
  },
  clear: () => {
    kept = [];
  },
};
