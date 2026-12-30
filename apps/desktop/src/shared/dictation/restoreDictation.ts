import type { DictationHold } from './dictationTypes';
import { isHoldOpen } from './isHoldOpen';
import { rebaseHold } from './rebaseHold';
import { selectText } from './selectText';
import { writeHold } from './writeHold';

type Params = {
  readonly hold: DictationHold;
};

export const restoreDictation = ({ hold }: Params): void => {
  if (hold.applied === null || !isHoldOpen({ hold }) || !rebaseHold({ hold })) {
    return;
  }
  writeHold({ hold, value: `${hold.before}${hold.selected}${hold.after}` });
  const start = hold.before.length;
  const span = { start, end: start + hold.selected.length };
  requestAnimationFrame(() => selectText({ element: hold.element, span }));
};
