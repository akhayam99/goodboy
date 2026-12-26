type Params = {
  readonly delegationIds: ReadonlyArray<string>;
};

export const pushDecisionIdOf = ({ delegationIds }: Params): string =>
  `push:${[...delegationIds].sort()[0] ?? ''}`;
