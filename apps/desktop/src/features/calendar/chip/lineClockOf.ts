export type LineClock = Readonly<{
  meetingKey: string;
  since: number;
  count: number;
  isCounting: boolean;
  lastLineAt: number;
}>;

type Params = {
  readonly clock: LineClock | null;
  readonly meetingKey: string;
  readonly segmentCount: number;
  readonly isCounting: boolean;
  readonly wasAsleep: boolean;
  readonly now: number;
};

export const lineClockOf = ({
  clock,
  meetingKey,
  segmentCount,
  isCounting,
  wasAsleep,
  now,
}: Params): LineClock => {
  if (clock === null || clock.meetingKey !== meetingKey) {
    return { meetingKey, since: now, count: segmentCount, isCounting, lastLineAt: now };
  }
  if (clock.count === segmentCount && clock.isCounting === isCounting && !wasAsleep) {
    return clock;
  }
  return { meetingKey, since: clock.since, count: segmentCount, isCounting, lastLineAt: now };
};
