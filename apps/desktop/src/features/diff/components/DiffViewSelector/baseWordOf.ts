type Params = {
  readonly baseBranch: string | null;
};

export const baseWordOf = ({ baseBranch }: Params): string => baseBranch ?? 'its base branch';
