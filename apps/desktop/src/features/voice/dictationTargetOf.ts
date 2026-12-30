import { anyFieldOf } from '../../shared/dictation/anyFieldOf';
import { dictationFields } from '../../shared/dictation/dictationFields';
import type { DictationTarget } from '../../shared/dictation/dictationTypes';
import { textControlOf } from '../../shared/dictation/textControlOf';

type Params = {
  readonly element: Element | null;
};

export const dictationTargetOf = ({ element }: Params): DictationTarget | null => {
  if (!(element instanceof HTMLElement)) {
    return null;
  }
  const fieldId = element.getAttribute('data-dictation-id');
  if (fieldId === null) {
    return anyFieldOf({ element });
  }
  const control = textControlOf({ element });
  const field = dictationFields.get(fieldId);
  if (control === null || control.disabled || control.readOnly || field === undefined) {
    return null;
  }
  return { fieldId, name: field.name, element, field };
};
