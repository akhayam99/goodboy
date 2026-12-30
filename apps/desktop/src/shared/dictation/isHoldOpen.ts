import { dictationFields } from './dictationFields';
import type { DictationHold } from './dictationTypes';
import { takesDictation } from './takesDictation';

type Params = {
  readonly hold: DictationHold;
};

export const isHoldOpen = ({ hold }: Params): boolean => {
  const { element, field, fieldId, place } = hold;
  if (!element.isConnected || field.getPlace() !== place) {
    return false;
  }
  const isRegistered = element.hasAttribute('data-dictation-id');
  return isRegistered ? dictationFields.get(fieldId) === field : takesDictation({ element });
};
