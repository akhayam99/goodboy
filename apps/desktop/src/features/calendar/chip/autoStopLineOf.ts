import { CALL_END_LIMITS } from './callEndLimits';
import type { CallEnd, CallEndReason } from './callEndOf';

type Params = {
  readonly callEnd: CallEnd | null;
  readonly now: number;
};

type CountdownParams = {
  readonly remainingMs: number;
};

const LINE_OF: Readonly<Record<CallEndReason, string>> = {
  over: 'The call is over.',
  long: 'This call ran long.',
  'no-line': `I haven't heard anything for ${CALL_END_LIMITS.noLineAfterMs / 60_000} minutes.`,
  'next-call': 'Your next call started.',
};

const countdownOf = ({ remainingMs }: CountdownParams): string => {
  const total = Math.max(0, Math.ceil(remainingMs / 1_000));
  const seconds = String(total % 60).padStart(2, '0');
  return `${Math.floor(total / 60)}:${seconds}`;
};

export const autoStopLineOf = ({ callEnd, now }: Params): string | null => {
  if (callEnd === null || now < callEnd.warnAt) {
    return null;
  }
  const countdown = countdownOf({ remainingMs: callEnd.stopAt - now });
  return `${LINE_OF[callEnd.reason]} I'm stopping in ${countdown}.`;
};
