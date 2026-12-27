import { EVENING_HOUR, HOUR_MS, MINUTE_MS, MORNING_HOUR } from './parse/captureParseConstants';

type Params = {
  readonly now: number;
};

export type LaterTime = Readonly<{
  label: string;
  at: number;
}>;

type DayParams = {
  readonly daysAhead: number;
  readonly hour: number;
};

const MONDAY = 1;
const DAYS = 7;

export const laterTimesOf = ({ now }: Params): ReadonlyArray<LaterTime> => {
  const today = new Date(now);
  const atOf = ({ daysAhead, hour }: DayParams): number =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysAhead, hour).getTime();
  const tonight = atOf({ daysAhead: 0, hour: EVENING_HOUR });
  const untilMonday = ((MONDAY - today.getDay() + DAYS - 1) % DAYS) + 1;
  return [
    { label: 'In an hour', at: Math.floor(now / MINUTE_MS) * MINUTE_MS + HOUR_MS },
    ...(tonight - now > HOUR_MS ? [{ label: 'Tonight', at: tonight }] : []),
    { label: 'Tomorrow', at: atOf({ daysAhead: 1, hour: MORNING_HOUR }) },
    ...(untilMonday === 1
      ? []
      : [{ label: 'Monday', at: atOf({ daysAhead: untilMonday, hour: MORNING_HOUR }) }]),
  ];
};
