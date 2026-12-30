import { dictationHoldPort } from './dictationHoldPort';
import type { DictationHold } from './dictationTypes';
import { followChange } from './followChange';
import { holdValueOf } from './holdValueOf';
import { rebaseHold } from './rebaseHold';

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

const holdsInOrder = ({ hold }: Pick<Params, 'hold'>): ReadonlyArray<DictationHold> =>
  [...dictationHoldPort.awaited, dictationHoldPort.current].filter(
    (other): other is DictationHold => other !== null && other.element === hold.element,
  );

export const writeHold = ({ hold, value }: Params): void => {
  const holds = holdsInOrder({ hold });
  const others = holds.filter((other) => other !== hold);
  for (const other of others) {
    rebaseHold({ hold: other });
  }
  const old = holdValueOf({ hold });
  hold.replaced = old;
  hold.applied = value;
  hold.isWriting = true;
  hold.field.setValue({ value });
  hold.isWriting = false;
  hold.applied = cleanedValueOf({ hold, value });
  const current = hold.applied;
  for (const other of others) {
    if (holdValueOf({ hold: other }) !== old) {
      other.hasTyped = true;
      continue;
    }
    const isWrittenAfter = holds.indexOf(other) < holds.indexOf(hold);
    followChange({ hold: other, expected: old, current, isWrittenAfter });
    other.replaced = old;
    other.applied = other.applied === null ? null : current;
  }
};
