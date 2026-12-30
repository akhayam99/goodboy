import { changedSpanOf } from './changedSpanOf';
import type { DictationHold } from './dictationTypes';
import { holdValueOf } from './holdValueOf';

type Params = {
  readonly hold: DictationHold;
};

type FollowParams = Params & {
  readonly expected: string;
  readonly current: string;
};

const followTyping = ({ hold, expected, current }: FollowParams): void => {
  const { start, tail } = changedSpanOf({ from: expected, to: current });
  const chunkStart = hold.before.length;
  const chunkEnd = expected.length - hold.after.length;
  if (expected.length - tail <= chunkStart) {
    hold.before = current.slice(0, current.length - (expected.length - chunkStart));
    return;
  }
  if (start >= chunkEnd) {
    hold.after = current.slice(chunkEnd);
    return;
  }
  const left = Math.min(hold.after.length, tail);
  hold.before = current.slice(0, current.length - left);
  hold.after = current.slice(current.length - left);
  hold.selected = '';
  hold.kept = hold.heard;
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
  followTyping({ hold, expected, current });
  hold.hasTyped = false;
  hold.replaced = null;
  hold.applied = hold.applied === null ? null : current;
  return true;
};
