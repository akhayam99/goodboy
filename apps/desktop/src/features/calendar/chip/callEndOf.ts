import { CALL_END_LIMITS } from './callEndLimits';

export type CallEndReason = 'over' | 'long' | 'no-line' | 'next-call' | 'left';

export type CallEnd = Readonly<{
  reason: CallEndReason;
  hintAt?: number;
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
  readonly leftAt: number | null;
  readonly leaveEndAt: number | null;
  readonly keptUntil: number | null;
};

type GraceParams = {
  readonly reason: CallEndReason;
  readonly warnAt: number;
  readonly graceMs: number;
};

type KeptParams = {
  readonly candidate: CallEnd;
  readonly keptUntil: number | null;
};

const afterGrace = ({ reason, warnAt, graceMs }: GraceParams): CallEnd => ({
  reason,
  warnAt,
  stopAt: warnAt + graceMs,
});

type EventParams = Pick<Params, 'endAt' | 'isAdHoc' | 'isHeld' | 'lastLineAt' | 'since'>;

const eventEndsOf = ({
  endAt,
  isAdHoc,
  isHeld,
  lastLineAt,
  since,
}: EventParams): ReadonlyArray<CallEnd | null> => {
  if (endAt === null) {
    return [];
  }
  const cap = afterGrace({
    reason: 'long',
    warnAt: isAdHoc ? endAt : endAt + CALL_END_LIMITS.longAfterMs,
    graceMs: CALL_END_LIMITS.graceMs,
  });
  if (isAdHoc || isHeld) {
    return [cap];
  }
  const stopAt = endAt + CALL_END_LIMITS.overAfterMs;
  if (stopAt <= since) {
    return [];
  }
  const isStillTalking =
    lastLineAt !== null && lastLineAt > stopAt - CALL_END_LIMITS.stillTalkingMs;
  if (isStillTalking) {
    return [cap];
  }
  const quietAt = lastLineAt === null ? endAt : lastLineAt + CALL_END_LIMITS.stillTalkingMs;
  return [
    {
      reason: 'over',
      hintAt: Math.max(endAt, quietAt),
      warnAt: stopAt - CALL_END_LIMITS.overWarnMs,
      stopAt,
    },
  ];
};

const keptOf = ({ candidate, keptUntil }: KeptParams): CallEnd => {
  if (keptUntil === null) {
    return candidate;
  }
  const { hintAt, ...bare } = candidate;
  const isHintKept = hintAt !== undefined && hintAt >= keptUntil;
  const unmoved = isHintKept ? candidate : bare;
  if (candidate.warnAt >= keptUntil) {
    return unmoved;
  }
  return {
    ...unmoved,
    warnAt: keptUntil,
    stopAt: keptUntil + (candidate.stopAt - candidate.warnAt),
  };
};

type FirstEndParams = {
  readonly candidates: ReadonlyArray<CallEnd | null>;
};

const firstEndOf = ({ candidates }: FirstEndParams): CallEnd | null =>
  candidates.reduce<CallEnd | null>(
    (earliest, candidate) =>
      candidate !== null && (earliest === null || candidate.stopAt < earliest.stopAt)
        ? candidate
        : earliest,
    null,
  );

export const callEndOf = ({
  endAt,
  isAdHoc,
  isHeld,
  isNoLineEndOn,
  nextStart,
  lastLineAt,
  since,
  leftAt,
  leaveEndAt,
  keptUntil,
}: Params): CallEnd | null => {
  const calendarEnds: ReadonlyArray<CallEnd | null> = [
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
    ...eventEndsOf({ endAt, isAdHoc, isHeld, lastLineAt, since }),
  ];
  const upcoming = calendarEnds
    .filter((candidate): candidate is CallEnd => candidate !== null && candidate.stopAt > since)
    .map((candidate) => keptOf({ candidate, keptUntil }));
  const left: CallEnd | null =
    leaveEndAt === null || leftAt === null
      ? null
      : {
          reason: 'left',
          warnAt: leftAt,
          stopAt: leaveEndAt,
        };
  return firstEndOf({ candidates: [...upcoming, left] });
};
