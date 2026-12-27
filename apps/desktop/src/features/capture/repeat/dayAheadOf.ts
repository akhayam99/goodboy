type Params = {
  readonly at: number;
  readonly days: number;
};

export const dayAheadOf = ({ at, days }: Params): Date => {
  const from = new Date(at);
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
};
