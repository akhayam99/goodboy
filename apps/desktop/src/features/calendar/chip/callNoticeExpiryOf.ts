import type { ChipCall } from './callChipTypes';
import type { CallNoticePhase } from './callNoticeTypes';
import { CHIP_LEAVE_MS } from './chipLeaveOf';

type Params = {
  readonly call: ChipCall;
  readonly phase: CallNoticePhase;
};

export const callNoticeExpiryOf = ({ call, phase }: Params): number =>
  phase === 'countdown' ? Math.min(call.start + CHIP_LEAVE_MS, call.end) : call.end;
