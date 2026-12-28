type Params = {
  readonly left: number | null;
};

export const continueBlockedOf = ({ left }: Params): string | null => {
  if (left === null) {
    return 'Reading the files that still conflict.';
  }
  if (left === 0) {
    return null;
  }
  return `Resolve ${left} ${left === 1 ? 'file' : 'files'} first.`;
};
