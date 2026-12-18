import { dictationFields } from '../../shared/dictation/dictationFields';
import type { DictationTarget } from '../../shared/dictation/dictationTypes';

type Params = {
  readonly element: Element | null;
};

export const dictationTargetOf = ({ element }: Params): DictationTarget | null => {
  if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
    return null;
  }
  if (element.disabled || element.readOnly) {
    return null;
  }
  const fieldId = element.getAttribute('data-dictation-id');
  if (fieldId === null) {
    return null;
  }
  const field = dictationFields.get(fieldId);
  if (field === undefined) {
    return null;
  }
  return { fieldId, name: field.name, element };
};
