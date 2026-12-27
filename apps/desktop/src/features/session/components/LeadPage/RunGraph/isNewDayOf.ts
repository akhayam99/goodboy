type Params = {
  readonly atMs: number;
  readonly beforeMs: number;
};

export const isNewDayOf = ({ atMs, beforeMs }: Params): boolean =>
  new Date(atMs).toDateString() !== new Date(beforeMs).toDateString();
