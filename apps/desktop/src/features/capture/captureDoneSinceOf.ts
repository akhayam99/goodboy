type Params = {
  readonly now: number;
};

const DONE_LOOKBACK_DAYS = 7;

export const captureDoneSinceOf = ({ now }: Params): number => {
  const date = new Date(now);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - DONE_LOOKBACK_DAYS,
  ).getTime();
};
