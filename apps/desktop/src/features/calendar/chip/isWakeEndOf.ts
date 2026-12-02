import { CALL_END_LIMITS } from './callEndLimits';

type Params = {
  readonly isFirstGone: boolean;
  readonly isSecondGone: boolean;
  readonly gapMs: number;
};

export const isWakeEndOf = ({ isFirstGone, isSecondGone, gapMs }: Params): boolean =>
  isFirstGone && isSecondGone && gapMs > CALL_END_LIMITS.graceMs;
