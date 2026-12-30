import type { DictationTargetName } from './dictationTargets';

export type SendAs<Mode> = {
  readonly mode: Mode;
};

export type LastWords<Mode> = {
  readonly fieldId: string;
  readonly targetKey: string;
  readonly isDictating: boolean;
  readonly isHolding: boolean;
  readonly notice: string | null;
  readonly submit: (params: SendAs<Mode>) => void;
  readonly leave: () => void;
};

export type LastWordsField = Pick<
  LastWords<never>,
  'fieldId' | 'targetKey' | 'isHolding' | 'notice' | 'leave'
>;

export type DictationProps = {
  readonly dictationTarget?: DictationTargetName;
  readonly lastWords?: LastWordsField;
};
