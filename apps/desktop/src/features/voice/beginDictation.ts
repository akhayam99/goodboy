import type { AppStore } from '../../store/store';
import { dictationCaretPort } from './dictationCaretPort';
import { dictationFields } from '../../shared/dictation/dictationFields';
import { dictationHoldPort } from '../../shared/dictation/dictationHoldPort';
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
  const pending = dictationCaretPort.pending;
  const isCaretPending =
    pending !== null && pending.element === target.element && pending.value === value;
  const start = isCaretPending ? pending.caret : (target.element.selectionStart ?? value.length);
  const end = isCaretPending ? pending.caret : (target.element.selectionEnd ?? start);
  dictationHoldPort.current?.settle?.({ outcome: 'dropped' });
  dictationHoldPort.current = {
    fieldId: target.fieldId,
    element: target.element,
    before: value.slice(0, start),
    selected: value.slice(start, end),
    after: value.slice(end),
    applied: null,
    settle: null,
  };
  getState().voiceDictateStart({ fieldId: target.fieldId, name: target.name });
};
