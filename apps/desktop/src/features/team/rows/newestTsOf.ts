type Params = {
  readonly times: ReadonlyArray<string | null | undefined>;
};

export const newestTsOf = ({ times }: Params): string | null =>
  times.reduce<string | null>((newest, ts) => {
    if (ts == null || (newest !== null && ts <= newest)) {
      return newest;
    }
    return ts;
  }, null);
