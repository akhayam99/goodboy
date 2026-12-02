import type { ChipCall } from './callChipTypes';
import { callEndOf, type CallEnd } from './callEndOf';
import { CALL_END_LIMITS } from './callEndLimits';
import type { LineClock } from './lineClockOf';
import { nextCallStartOf } from './nextCallStartOf';

type Params = {
  readonly clock: LineClock;
  readonly endAt: number | null;
  readonly isAdHoc: boolean;
  readonly isHeld: boolean;
  readonly upcoming: ReadonlyArray<ChipCall>;
  readonly leftAt: number | null;
  readonly leaveEndAt: number | null;
  readonly keptUntil: number | null;
};

export const callEndOfClock = ({
  clock,
  endAt,
  isAdHoc,
  isHeld,
  upcoming,
  leftAt,
  leaveEndAt,
  keptUntil,
}: Params): CallEnd | null =>
  callEndOf({
    endAt,
    isAdHoc,
    isHeld,
    isNoLineEndOn: CALL_END_LIMITS.isNoLineEndOn,
    nextStart:
      endAt === null
        ? null
        : nextCallStartOf({ calls: upcoming, endAt: isAdHoc ? clock.since : endAt }),
    lastLineAt: clock.isCounting ? clock.lastLineAt : null,
    since: clock.since,
    leftAt,
    leaveEndAt,
    keptUntil,
  });
