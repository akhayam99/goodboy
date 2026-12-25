type Params = {
  readonly count: number;
};

export const stopProcessesLabelOf = ({ count }: Params): string =>
  count === 1 ? 'Stop 1 process' : `Stop all ${count} processes`;
