type Params = {
  readonly ts: string;
  readonly now: number;
};

export const teamAgeOf = ({ ts, now }: Params): number => now - Number(ts) * 1000;
