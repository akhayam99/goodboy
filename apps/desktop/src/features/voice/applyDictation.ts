import { dictationCaretPort } from './dictationCaretPort';
import { dictationFields } from '../../shared/dictation/dictationFields';
import type { DictationHold } from '../../shared/dictation/dictationTypes';

type Params = {
  readonly hold: DictationHold;
  readonly text: string;
};

type InsertedParams = Params;

const dictatedChunkOf = ({ hold, text }: InsertedParams): string => {
  if (text === '') {
    return '';
  }
  const lead = hold.before !== '' && !/\s$/u.test(hold.before) ? ' ' : '';
  const isAfterSpaced = hold.after === '' || /^\s/u.test(hold.after) || /\s$/u.test(text);
  return `${lead}${text}${isAfterSpaced ? '' : ' '}`;
};

export const applyDictation = ({ hold, text }: Params): void => {
  const field = dictationFields.get(hold.fieldId);
  if (field === undefined) {
    return;
  }
  const inserted = dictatedChunkOf({ hold, text });
  const value = `${hold.before}${inserted}${hold.after}`;
  if (hold.applied === value) {
    return;
  }
  hold.applied = value;
  field.setValue({ value });
  const caret = hold.before.length + inserted.length;
  dictationCaretPort.pending = { element: hold.element, value, caret };
  requestAnimationFrame(() => {
    if (dictationCaretPort.pending?.value === value) {
      dictationCaretPort.pending = null;
    }
    if (hold.element.isConnected && document.activeElement === hold.element) {
      hold.element.setSelectionRange(caret, caret);
    }
  });
};
