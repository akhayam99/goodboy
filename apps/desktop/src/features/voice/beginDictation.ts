import type { AppStore } from '../../store/store';
import { dictationFields } from '../../shared/dictation/dictationFields';
import { dictationHoldPort } from './dictationHoldPort';
import type { DictationTarget } from '../../shared/dictation/dictationTypes';

type Params = {
  readonly target: DictationTarget;
  readonly getState: () => AppStore;
};

export const beginDictation = ({ target, getState }: Params): void => {
  const field = dictationFields.get(target.fieldId);
  if (field === undefined) {
    return;
  }
  const value = field.getValue();
  const start = target.element.selectionStart ?? value.length;
  const end = target.element.selectionEnd ?? start;
  dictationHoldPort.current = {
    fieldId: target.fieldId,
    element: target.element,
    before: value.slice(0, start),
    after: value.slice(end),
    applied: null,
  };
  getState().voiceDictateStart({ fieldId: target.fieldId, name: target.name });
};
