import { dictationHoldPort } from './dictationHoldPort';
import type { DictationHold } from './dictationTypes';
import { holdValueOf } from './holdValueOf';

type Params = {
  readonly hold: DictationHold;
  readonly value: string;
};

const cleanedValueOf = ({ hold, value }: Params): string => {
  const shown = hold.field.getValue();
  const isStale = shown === hold.replaced;
  const isAround = shown.startsWith(hold.before) && shown.endsWith(hold.after);
  const isLongEnough = shown.length >= hold.before.length + hold.after.length;
  return !isStale && isAround && isLongEnough ? shown : value;
};

export const writeHold = ({ hold, value }: Params): void => {
  hold.replaced = holdValueOf({ hold });
  hold.applied = value;
  hold.isWriting = true;
  hold.field.setValue({ value });
  hold.isWriting = false;
  hold.applied = cleanedValueOf({ hold, value });
  const others = [dictationHoldPort.current, ...dictationHoldPort.awaited];
  for (const other of others) {
    if (other !== null && other !== hold && other.element === hold.element) {
      other.hasTyped = true;
    }
  }
};
