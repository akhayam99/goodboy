type Params = {
  readonly count: number;
  readonly index: number;
};

export const findSummaryOf = ({ count, index }: Params): string => {
  if (count === 0) {
    return 'No match';
  }
  if (index < 0) {
    return `${count} matches`;
  }
  return `${index + 1} of ${count}`;
};
