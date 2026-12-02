import type { MeetingPauseCause } from '@goodboy/types';
import type { CallEnd } from './callEndOf';
import type { TranscribeNote } from './callChipTranscribeTypes';
import { countdownOf } from './countdownOf';
import { LEAVE_CHIP_COPY } from './leaveChipCopy';

type Params = {
  readonly pauseCause: MeetingPauseCause | null;
  readonly callEnd: CallEnd | null;
  readonly keepGoingUntil: number | null;
  readonly note: TranscribeNote | null;
  readonly now: number;
};

export const leaveLineOf = ({
  pauseCause,
  callEnd,
  keepGoingUntil,
  note,
  now,
}: Params): string | null => {
  if (pauseCause === 'left') {
    if (callEnd?.reason === 'left') {
      const countdown = countdownOf({ remainingMs: callEnd.stopAt - now });
      return `${LEAVE_CHIP_COPY.leftEndingLine} ${countdown}.`;
    }
    return LEAVE_CHIP_COPY.leftLine;
  }
  if (note !== null && now < note.until) {
    return LEAVE_CHIP_COPY.rejoinedLine;
  }
  if (keepGoingUntil !== null && now < keepGoingUntil) {
    return LEAVE_CHIP_COPY.keptLine;
  }
  return null;
};
