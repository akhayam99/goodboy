import { CALL_END_LIMITS } from './callEndLimits';
import type { CallEnd, CallEndReason } from './callEndOf';
import { countdownOf } from './countdownOf';

type Params = {
  readonly callEnd: CallEnd | null;
  readonly now: number;
};

const LINE_OF: Readonly<Record<Exclude<CallEndReason, 'left'>, string>> = {
  over: 'The call is over.',
  long: 'This call ran long.',
  'no-line': `I haven't heard anything for ${CALL_END_LIMITS.noLineAfterMs / 60_000} minutes.`,
  'next-call': 'Your next call started.',
};

export const autoStopLineOf = ({ callEnd, now }: Params): string | null => {
  if (callEnd === null || callEnd.reason === 'left' || now < callEnd.warnAt) {
    return null;
  }
  const countdown = countdownOf({ remainingMs: callEnd.stopAt - now });
  return `${LINE_OF[callEnd.reason]} I'm stopping in ${countdown}.`;
};
