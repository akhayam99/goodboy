type Params = {
  readonly at: number;
};

export const monthStartOf = ({ at }: Params): number => {
  const date = new Date(at);
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
};
