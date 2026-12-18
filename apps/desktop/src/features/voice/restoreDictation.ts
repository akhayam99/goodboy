import { dictationFields } from '../../shared/dictation/dictationFields';
import type { DictationHold } from '../../shared/dictation/dictationTypes';

type Params = {
  readonly hold: DictationHold;
};

export const restoreDictation = ({ hold }: Params): void => {
  const field = dictationFields.get(hold.fieldId);
  if (field === undefined || hold.applied === null) {
    return;
  }
  if (field.getValue() !== hold.applied) {
    return;
  }
  const value = `${hold.before}${hold.after}`;
  hold.applied = value;
  field.setValue({ value });
  const caret = hold.before.length;
  requestAnimationFrame(() => {
    if (hold.element.isConnected && document.activeElement === hold.element) {
      hold.element.setSelectionRange(caret, caret);
    }
  });
};
