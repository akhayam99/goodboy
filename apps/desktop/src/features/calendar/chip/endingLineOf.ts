import { CALL_END_LIMITS } from './callEndLimits';
import type { CallEndReason } from './callEndOf';

type Params = {
  readonly reason: Exclude<CallEndReason, 'left'>;
};

const LINE_OF: Readonly<Record<Exclude<CallEndReason, 'left'>, string>> = {
  over: 'The meeting is over',
  long: 'This call ran long',
  'no-line': `Nothing heard for ${CALL_END_LIMITS.noLineAfterMs / 60_000} minutes`,
  'next-call': 'Your next call started',
};

export const endingLineOf = ({ reason }: Params): string => LINE_OF[reason];
