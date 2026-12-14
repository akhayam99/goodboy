type Params = {
  readonly routing: Readonly<Record<string, unknown>>;
};

export const movesOf = ({ routing }: Params): number => {
  const failovers = routing['failovers'];
  return Array.isArray(failovers) ? failovers.length : 0;
};
