const HOUR_MINUTES = 60;
const WORKDAY_FIRST_HOUR_MINUTE = 8 * HOUR_MINUTES;

type Params = {
  readonly firstStartMinute: number | null;
  readonly nowMinute: number | null;
  readonly fromMinute: number;
};

type HourParams = {
  readonly minute: number;
};

const hourFloorOf = ({ minute }: HourParams): number =>
  Math.floor(minute / HOUR_MINUTES) * HOUR_MINUTES;

export const scrollMinuteOf = ({ firstStartMinute, nowMinute, fromMinute }: Params): number => {
  if (firstStartMinute !== null) {
    return Math.max(fromMinute, hourFloorOf({ minute: firstStartMinute }) - HOUR_MINUTES);
  }
  if (nowMinute !== null) {
    return Math.max(fromMinute, hourFloorOf({ minute: nowMinute }));
  }
  return Math.max(fromMinute, WORKDAY_FIRST_HOUR_MINUTE);
};
