import type { CallEnd } from './callEndOf';
import { END_HINT_CHIP_COPY } from './endHintChipCopy';

type Params = {
  readonly callEnd: CallEnd | null;
  readonly now: number;
};

export const endHintLineOf = ({ callEnd, now }: Params): string | null => {
  if (callEnd === null || callEnd.reason !== 'over' || callEnd.hintAt === undefined) {
    return null;
  }
  if (now < callEnd.hintAt || now >= callEnd.warnAt) {
    return null;
  }
  return END_HINT_CHIP_COPY.line;
};
