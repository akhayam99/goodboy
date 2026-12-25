type Params = {
  readonly now: number;
};

export type SnoozeTimes = Readonly<{
  inAnHour: number;
  nextMorning: number;
  nextMorningName: 'tomorrow' | 'Monday';
}>;

const HOUR_MS = 3_600_000;
const MORNING_HOUR = 9;
const FRIDAY = 5;
const SATURDAY = 6;

export const snoozeTimesOf = ({ now }: Params): SnoozeTimes => {
  const today = new Date(now);
  const weekday = today.getDay();
  const daysAhead = weekday === FRIDAY ? 3 : weekday === SATURDAY ? 2 : 1;
  return {
    inAnHour: now + HOUR_MS,
    nextMorning: new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + daysAhead,
      MORNING_HOUR,
    ).getTime(),
    nextMorningName: daysAhead === 1 ? 'tomorrow' : 'Monday',
  };
};
