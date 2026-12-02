import { CALL_END_LIMITS } from './callEndLimits';

export type CallEndReason = 'over' | 'long' | 'no-line' | 'next-call';

export type CallEnd = Readonly<{
  reason: CallEndReason;
  warnAt: number;
  stopAt: number;
}>;

type Params = {
  readonly endAt: number | null;
  readonly isAdHoc: boolean;
  readonly isHeld: boolean;
  readonly isNoLineEndOn: boolean;
  readonly nextStart: number | null;
  readonly lastLineAt: number | null;
  readonly since: number;
};

type GraceParams = {
  readonly reason: CallEndReason;
  readonly warnAt: number;
  readonly graceMs: number;
};

const afterGrace = ({ reason, warnAt, graceMs }: GraceParams): CallEnd => ({
  reason,
  warnAt,
  stopAt: warnAt + graceMs,
});

type EventParams = Pick<Params, 'endAt' | 'isAdHoc' | 'isHeld'>;

const eventEndOf = ({ endAt, isAdHoc, isHeld }: EventParams): CallEnd | null => {
  if (endAt === null) {
    return null;
  }
  if (isAdHoc) {
    return afterGrace({ reason: 'long', warnAt: endAt, graceMs: CALL_END_LIMITS.graceMs });
  }
  if (isHeld) {
    return afterGrace({
      reason: 'long',
      warnAt: endAt + CALL_END_LIMITS.longAfterMs,
      graceMs: CALL_END_LIMITS.graceMs,
    });
  }
  const stopAt = endAt + CALL_END_LIMITS.overAfterMs;
  return { reason: 'over', warnAt: stopAt - CALL_END_LIMITS.overWarnMs, stopAt };
};

export const callEndOf = ({
  endAt,
  isAdHoc,
  isHeld,
  isNoLineEndOn,
  nextStart,
  lastLineAt,
  since,
}: Params): CallEnd | null => {
  const candidates: ReadonlyArray<CallEnd | null> = [
    nextStart === null
      ? null
      : afterGrace({
          reason: 'next-call',
          warnAt: nextStart,
          graceMs: CALL_END_LIMITS.nextCallGraceMs,
        }),
    !isNoLineEndOn || lastLineAt === null
      ? null
      : afterGrace({
          reason: 'no-line',
          warnAt: lastLineAt + CALL_END_LIMITS.noLineAfterMs,
          graceMs: CALL_END_LIMITS.graceMs,
        }),
    eventEndOf({ endAt, isAdHoc, isHeld }),
  ];
  return candidates.reduce<CallEnd | null>((earliest, candidate) => {
    if (candidate === null || candidate.stopAt <= since) {
      return earliest;
    }
    return earliest === null || candidate.stopAt < earliest.stopAt ? candidate : earliest;
  }, null);
};
