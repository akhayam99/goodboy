import type { CallEnd } from './callEndOf';

type Params = {
  readonly callEnd: CallEnd | null;
  readonly now: number;
};

export const isEndingOf = ({ callEnd, now }: Params): boolean =>
  callEnd !== null && callEnd.reason !== 'left' && now >= callEnd.warnAt;
