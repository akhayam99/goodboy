import { changedSpanOf } from './changedSpanOf';
import type { DictationHold } from './dictationTypes';

type Params = {
  readonly hold: DictationHold;
  readonly expected: string;
  readonly current: string;
  readonly isWrittenAfter?: boolean;
};

export const followChange = ({ hold, expected, current, isWrittenAfter = false }: Params): void => {
  const { start, tail } = changedSpanOf({ from: expected, to: current });
  const chunkStart = hold.before.length;
  const chunkEnd = expected.length - hold.after.length;
  const isBefore = expected.length - tail <= chunkStart;
  const isAfter = start >= chunkEnd;
  if (isBefore && !(isAfter && isWrittenAfter)) {
    hold.before = current.slice(0, current.length - (expected.length - chunkStart));
    return;
  }
  if (isAfter) {
    hold.after = current.slice(chunkEnd);
    return;
  }
  const left = Math.min(hold.after.length, tail);
  hold.before = current.slice(0, current.length - left);
  hold.after = current.slice(current.length - left);
  hold.selected = '';
  hold.kept = hold.heard;
};
