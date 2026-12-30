import { useAppStore } from '../../store';
import type { DictationTarget } from './dictationTypes';
import { fieldNameOf } from './fieldNameOf';
import { pageKeyOf } from './pageKeyOf';
import { takesDictation } from './takesDictation';
import { textControlOf } from './textControlOf';
import { writeText } from './writeText';

type Params = {
  readonly element: HTMLElement;
};

const fieldIds = new WeakMap<HTMLElement, string>();
let nextField = 0;

const fieldIdOf = ({ element }: Params): string => {
  const known = fieldIds.get(element);
  if (known !== undefined) {
    return known;
  }
  nextField += 1;
  const fieldId = `any-field-${nextField}`;
  fieldIds.set(element, fieldId);
  return fieldId;
};

export const anyFieldOf = ({ element }: Params): DictationTarget | null => {
  if (!takesDictation({ element })) {
    return null;
  }
  const name = fieldNameOf({ element });
  return {
    fieldId: fieldIdOf({ element }),
    name,
    element,
    field: {
      name,
      getValue: () => textControlOf({ element })?.value ?? element.textContent ?? '',
      setValue: ({ value }) => writeText({ element, value }),
      getPlace: () => pageKeyOf({ state: useAppStore.getState() }),
    },
  };
};
