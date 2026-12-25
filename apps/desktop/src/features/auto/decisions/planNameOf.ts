type Params = {
  readonly version: number;
};

export const planNameOf = ({ version }: Params): string =>
  version === 1 ? 'the plan' : `plan ${version}`;
