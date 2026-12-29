type Params = {
  readonly now: number;
};

export const tomorrowAtNine = ({ now }: Params): number => {
  const day = new Date(now);
  day.setDate(day.getDate() + 1);
  day.setHours(9, 0, 0, 0);
  return day.getTime();
};
