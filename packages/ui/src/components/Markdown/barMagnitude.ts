const BAR_NUMBER_RE = /-?\d+(?:\.\d+)?/;

type Params = {
  readonly value: string;
};

export const barMagnitude = ({ value }: Params): number => {
  const match = value.match(BAR_NUMBER_RE);
  return match === null ? 0 : Math.abs(Number(match[0]));
};
