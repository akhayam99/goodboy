type Params = {
  readonly boundaries: ReadonlyArray<number>;
  readonly at: number;
};

export const requestIndexOf = ({ boundaries, at }: Params): number =>
  boundaries.filter((boundary) => boundary <= at).length;
