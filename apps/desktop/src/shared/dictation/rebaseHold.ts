import type { DictationHold } from './dictationTypes';
import { followChange } from './followChange';
import { holdValueOf } from './holdValueOf';

type Params = {
  readonly hold: DictationHold;
};

export const rebaseHold = ({ hold }: Params): boolean => {
  const expected = holdValueOf({ hold });
  const current = hold.field.getValue();
  if (current === expected || current === hold.replaced) {
    return true;
  }
  if (!hold.hasTyped) {
    return false;
  }
  followChange({ hold, expected, current });
  hold.hasTyped = false;
  hold.replaced = null;
  hold.applied = hold.applied === null ? null : current;
  return true;
};
