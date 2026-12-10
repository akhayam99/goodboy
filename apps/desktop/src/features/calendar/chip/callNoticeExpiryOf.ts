import type { ChipCall } from './callChipTypes';
import type { CallNoticePhase } from './callNoticeTypes';

const STARTED_SHOWN_MS = 10 * 60_000;

type Params = {
  readonly call: ChipCall;
  readonly phase: CallNoticePhase;
};

export const callNoticeExpiryOf = ({ call, phase }: Params): number =>
  phase === 'countdown' ? Math.min(call.start + STARTED_SHOWN_MS, call.end) : call.end;
